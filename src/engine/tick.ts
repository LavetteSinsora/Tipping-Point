/**
 * The deterministic real-time tick loop (spec §13).
 *
 * `tick(state, content, deltaSeconds)` is a PURE function: it converts
 * accumulated real time into integer game ticks and runs each. The store passes
 * deltaSeconds * speed; we early-return UNCHANGED while paused / not playing
 * (the UI calls every animation frame).
 *
 * Per tick order:
 *   baseline → policy relieves → land displacements → interactions →
 *   gauge updates → threshold/emission/consequence/cascade/tipping checks →
 *   trend recompute → win/lose evaluation.
 */
import type {
  ContentBundle,
  GameEvent,
  GameState,
  PendingDisplacement,
  PolicyCard,
  SectorId,
} from './types';
import { SECTOR_IDS } from './types';
import {
  applyBaseline,
  applyGaugeEffects,
  applyLandedDisplacements,
  applyPressureSpike,
  applyRelieves,
  type PressureFloors,
} from './pressure';
import {
  activeInteractions,
  applyReduceDisplacement,
  gaugeDrifts,
  logNewInteractions,
  pressureSpikes,
  type InteractionContext,
} from './interactions';
import {
  buildCascade,
  buildConsequence,
  buildOpportunity,
  buildTipping,
  dedupeStack,
  isOverThreshold,
  newTippingCrossings,
  scaledEmissionInterval,
  selectAmbientDispatch,
  TIPPING_FLOOR_STEP,
} from './events';

/** One game tick per 0.5s of real time at speed 1. */
export const TICK_SECONDS = 0.5;

/** How often (real seconds, before speed) we let a single opportunity surface. */
const OPPORTUNITY_INTERVAL_TICKS = 90;

/**
 * Baseline climate heat rise per tick — the doom clock (spec §2.3: "Heat rises
 * from cumulative emissions"). The world keeps emitting unless abated, so Heat
 * drifts up every tick. Tuned so it EXCEEDS the strongest single heat-reducing
 * policy (Coal Ban, -0.002/tick): no one card can cool the planet, so holding
 * net-zero requires coordinating several policies at once — the rare, hard win.
 */
const CLIMATE_HEAT_RISE = 0.0021;

/**
 * Baseline capital regeneration per tick — ordinary government revenue. Ensures
 * the player always slowly recovers spending power even with no fiscal policy
 * active, so a run never dead-ends with an empty treasury and no moves. Fiscal
 * cards (Fuel/Carbon Tax, Austerity) add to this.
 */
const CAPITAL_REGEN = 0.0016;

/** Max cards the hand holds; new policies stop arriving until you play some. */
const HAND_CAP = 9;
/** Ticks between the advisors tabling a new policy into your hand. */
export const POLICY_DRAW_INTERVAL = 60;

/** Win condition: heat under this with sustained falling trend. */
const WIN_HEAT_CEILING = 0.15;
/** Consecutive ticks of (heat<ceiling && heat falling) required to win. */
const WIN_SUSTAIN_TICKS = 20;

/** Internal accumulator carried across frames (not part of the contract). */
interface TickRuntime {
  _accum?: number;
  _winStreak?: number;
  _seenInteractions?: string[];
  _floors?: PressureFloors;
}

function activeCardsFrom(state: GameState, cards: PolicyCard[]): PolicyCard[] {
  const byId = new Map(cards.map((c) => [c.id, c]));
  const out: PolicyCard[] = [];
  for (const slot of state.slots) {
    if (slot) {
      const c = byId.get(slot);
      if (c) out.push(c);
    }
  }
  return out;
}

/**
 * Schedule a policy's displaces into the pending queue. Called when a policy is
 * enacted (from the store) — exported so the store can reuse the exact logic.
 */
export function scheduleDisplacements(
  card: PolicyCard,
  currentTick: number,
  rngSeed: number,
): PendingDisplacement[] {
  return card.displaces.map((eff, i) => ({
    id: `${card.id}:${eff.sector}:${currentTick}:${i}:${rngSeed}`,
    sector: eff.sector,
    perTick: eff.perTick,
    startTick: currentTick + card.displaceDelayTicks,
    causeId: card.id,
    causeName: card.name,
  }));
}

/** Run a single integer game tick. Pure over the passed state. */
function runOneTick(state: GameState, content: ContentBundle): GameState {
  const rt = state as GameState & TickRuntime;
  const { SECTORS, GAUGE_DEFS, DISPATCHES, INTERACTIONS } = content;
  const cards = content.CARDS;

  const tick = state.tick + 1;
  const floors: PressureFloors = { ...(rt._floors ?? {}) };
  const log: GameEvent[] = state.log.slice();

  const activeCards = activeCardsFrom(state, cards);

  // 1. baseline climate rise
  const baselineBySector: Partial<Record<SectorId, number>> = {};
  for (const def of SECTORS) baselineBySector[def.id] = def.baselineRise;
  let sectors = applyBaseline(state.sectors, baselineBySector, floors);

  // 2. policy relieves (immediate)
  sectors = applyRelieves(sectors, activeCards, floors);

  // 3. land matured displacements (apply per tick while landed)
  sectors = applyLandedDisplacements(sectors, state.pendingDisplacements, tick, floors);

  // 4. interactions — evaluate against post-displacement sectors
  const ctx: InteractionContext = { activeCards, gauges: state.gauges, sectors };
  const active = activeInteractions(INTERACTIONS, ctx);
  // reduceDisplacement scales the pending queue going forward
  let pending = applyReduceDisplacement(state.pendingDisplacements, active);
  // pressureSpike adds per-tick pressure
  const spikes = pressureSpikes(active);
  for (const id of SECTOR_IDS) {
    const sp = spikes[id];
    if (sp) sectors = applyPressureSpike(sectors, id, sp, floors);
  }
  // log first-time activations
  const seenSet = new Set(rt._seenInteractions ?? []);
  const { events: interactionEvents, seen: nextSeen } = logNewInteractions(
    active,
    seenSet,
    tick,
  );
  for (const e of interactionEvents) log.push(e);

  // 5. gauge updates — policy gaugeEffects + interaction gaugeDrift + the
  //    baseline climate heat rise (the doom clock keeps ticking unless abated).
  const drift = gaugeDrifts(active);
  drift.heat = (drift.heat ?? 0) + CLIMATE_HEAT_RISE;
  drift.capital = (drift.capital ?? 0) + CAPITAL_REGEN;
  const gauges = applyGaugeEffects(state.gauges, GAUGE_DEFS, activeCards, drift);

  // 6. threshold / emission / consequence / cascade / tipping
  let rng = state.rng;
  let stack = state.dispatchStack.slice();
  const sectorDefById = new Map(SECTORS.map((d) => [d.id, d]));

  // Track which sectors were already over threshold BEFORE this tick's landings,
  // so a consequence only fires on a fresh crossing.
  const wasOver: Record<string, boolean> = {};
  for (const id of SECTOR_IDS) {
    const prev = state.sectors[id];
    wasOver[id] = prev ? isOverThreshold(prev, sectorDefById.get(id)) : false;
  }

  // 6a. consequence/cascade from displaced pressure crossing a threshold.
  // Displaced pressure BUILDS UP over many ticks (spec §2.2), so we consider
  // EVERY active landed displacement (startTick <= tick) each tick — not just
  // the single landing tick. The fresh-crossing guard below (overNow &&
  // !wasOver) ensures the consequence fires exactly on the tick the
  // accumulated pressure finally pushes its target sector over threshold.
  const considered = pending.filter((pd) => pd.startTick <= tick);

  const consequenceFiredSectors = new Set<SectorId>();
  for (const pd of considered) {
    const sNow = sectors[pd.sector];
    const def = sectorDefById.get(pd.sector);
    const overNow = sNow ? isOverThreshold(sNow, def) : false;
    if (overNow && !wasOver[pd.sector] && !consequenceFiredSectors.has(pd.sector)) {
      const res = buildConsequence(rng, pd.sector, pd, SECTORS, DISPATCHES, stack, tick);
      rng = res.rng;
      if (res.dispatch) {
        stack.unshift(res.dispatch);
        consequenceFiredSectors.add(pd.sector);
        if (sNow) sNow.lastEmittedTick = tick;
        log.push({
          tick,
          kind: 'dispatch',
          label: res.dispatch.headline,
          detail: res.dispatch.causeName,
          sector: pd.sector,
          causeId: pd.causeId,
        });
        // 6b. cascade: any OTHER sector freshly over threshold this tick.
        for (const id of SECTOR_IDS) {
          if (id === pd.sector) continue;
          if (consequenceFiredSectors.has(id)) continue;
          const oNow = sectors[id];
          const oDef = sectorDefById.get(id);
          const oOver = oNow ? isOverThreshold(oNow, oDef) : false;
          if (oOver && !wasOver[id]) {
            const cres = buildCascade(
              rng,
              id,
              pd,
              pd.sector,
              SECTORS,
              DISPATCHES,
              stack,
              tick,
            );
            rng = cres.rng;
            if (cres.dispatch) {
              stack.unshift(cres.dispatch);
              consequenceFiredSectors.add(id);
              if (oNow) oNow.lastEmittedTick = tick;
              log.push({
                tick,
                kind: 'dispatch',
                label: cres.dispatch.headline,
                detail: `cascade from ${pd.sector}`,
                sector: id,
                causeId: pd.causeId,
              });
            }
          }
        }
      }
    }
  }

  // 6c. retire pending displacements whose cause policy is no longer active and
  // that have fully landed long ago — keep the queue bounded. We keep active
  // ones (cause still in slots) applying; retire those whose policy was removed.
  const activeIds = new Set(activeCards.map((c) => c.id));
  pending = pending.filter((pd) => activeIds.has(pd.causeId) || pd.startTick > tick);

  // 6d. ambient emission on schedule.
  let nextEmissionTick = state.nextEmissionTick;
  if (tick >= nextEmissionTick) {
    const res = selectAmbientDispatch(
      rng,
      sectors,
      SECTORS,
      DISPATCHES,
      activeCards,
      stack,
      tick,
    );
    rng = res.rng;
    if (res.dispatch) {
      stack.unshift(res.dispatch);
      const s = res.sectorId ? sectors[res.sectorId] : undefined;
      if (s) s.lastEmittedTick = tick;
      log.push({
        tick,
        kind: 'dispatch',
        label: res.dispatch.headline,
        sector: res.dispatch.sector,
      });
    }
    const heat = gauges['heat']?.value ?? 0;
    const interval = scaledEmissionInterval(
      content.DEFAULT_SCENARIO.emissionIntervalTicks,
      state.era,
      heat,
    );
    nextEmissionTick = tick + interval;
  }

  // 6e. tipping points — Heat crossing authored fractions bumps era + floors.
  let era = state.era;
  const heatNow = gauges['heat']?.value ?? 0;
  const crossings = newTippingCrossings(heatNow, era);
  for (const frac of crossings) {
    era += 1;
    // permanent regime shift: raise floors slightly for all sectors
    for (const id of SECTOR_IDS) {
      floors[id] = (floors[id] ?? 0) + TIPPING_FLOOR_STEP;
    }
    const tres = buildTipping(rng, frac, DISPATCHES, tick);
    rng = tres.rng;
    if (tres.dispatch) {
      stack.unshift(tres.dispatch);
      log.push({
        tick,
        kind: 'tipping',
        label: tres.dispatch.headline,
        detail: `Heat past ${Math.round(frac * 100)}%`,
      });
    } else {
      log.push({
        tick,
        kind: 'tipping',
        label: `Tipping point: heat past ${Math.round(frac * 100)}%`,
        detail: 'Permanent regime shift',
      });
    }
  }

  // 6f. occasional opportunity dispatch.
  if (tick % OPPORTUNITY_INTERVAL_TICKS === 0) {
    const ores = buildOpportunity(rng, sectors, SECTORS, DISPATCHES, stack, tick);
    rng = ores.rng;
    if (ores.dispatch) {
      stack.unshift(ores.dispatch);
      log.push({ tick, kind: 'dispatch', label: ores.dispatch.headline, sector: ores.dispatch.sector });
    }
  }

  // 6g. periodic policy delivery — advisors table new options over time, so the
  // toolkit GROWS during a run. Surfaced as a low-urgency dispatch so the player
  // notices the new card in their hand.
  let hand = state.hand;
  let deck = state.deck;
  let nextPolicyTick = state.nextPolicyTick;
  if (tick >= nextPolicyTick) {
    if (deck.length > 0 && hand.length < HAND_CAP) {
      const drawnId = deck[0];
      deck = deck.slice(1);
      hand = [...hand, drawnId];
      const drawnCard = cards.find((c) => c.id === drawnId);
      if (drawnCard) {
        stack.unshift({
          uid: `policy-${drawnId}@${tick}`,
          defId: `policy-${drawnId}`,
          type: 'opportunity',
          sector: 'treasury',
          headline: `NEW POLICY ON THE TABLE: ${drawnCard.name.toUpperCase()}`,
          body: `Your advisors table a new option — ${drawnCard.name}. ${drawnCard.does} It is now in your hand.`,
          urgency: 'low',
          createdTick: tick,
          read: false,
        });
        log.push({ tick, kind: 'policy', label: drawnCard.name });
      }
    }
    nextPolicyTick = tick + POLICY_DRAW_INTERVAL;
  }

  // de-dup the stack so the same defId never piles up unread.
  stack = dedupeStack(stack);

  // 7. trend recompute is folded into applyGaugeEffects (done above).

  // 8. win/lose evaluation.
  let status = state.status;
  let lossReason = state.lossReason;
  let winStreak = rt._winStreak ?? 0;

  const heatDef = GAUGE_DEFS.find((g) => g.id === 'heat');
  const economy = gauges['economy'];
  const stability = gauges['stability'];
  const heatGauge = gauges['heat'];
  const ecoDef = GAUGE_DEFS.find((g) => g.id === 'economy');
  const stabDef = GAUGE_DEFS.find((g) => g.id === 'stability');

  // LOSE: heat at max, or economy/stability at min.
  if (heatDef && heatGauge && heatGauge.value >= heatDef.max) {
    status = 'lost';
    lossReason = 'Runaway heating: global temperature reached the breaking point.';
  } else if (ecoDef && economy && economy.value <= ecoDef.min) {
    status = 'lost';
    lossReason = 'Economic collapse: the economy bottomed out.';
  } else if (stabDef && stability && stability.value <= stabDef.min) {
    status = 'lost';
    lossReason = 'Societal collapse: stability fell to zero.';
  }

  if (status === 'playing') {
    // WIN: heat low and sustainedly falling.
    if (heatGauge && heatGauge.value < WIN_HEAT_CEILING && heatGauge.trend === 'falling') {
      winStreak += 1;
    } else {
      winStreak = 0;
    }
    if (winStreak >= WIN_SUSTAIN_TICKS) {
      status = 'won';
    }
  }

  if (status !== state.status) {
    log.push({
      tick,
      kind: status === 'won' ? 'win' : 'loss',
      label: status === 'won' ? 'Net zero held — the crisis stabilised.' : (lossReason ?? 'Game over'),
    });
  }

  const next: GameState & TickRuntime = {
    ...state,
    tick,
    sectors,
    gauges,
    hand,
    deck,
    nextPolicyTick,
    dispatchStack: stack,
    pendingDisplacements: pending,
    nextEmissionTick,
    era,
    rng,
    log,
    status,
    _floors: floors,
    _seenInteractions: Array.from(nextSeen),
    _winStreak: winStreak,
  };
  if (lossReason !== undefined) next.lossReason = lossReason;
  return next;
}

/**
 * Advance the simulation. `deltaSeconds` is already scaled by speed by the
 * caller. Accumulates real time and runs whole ticks; carries the remainder.
 * Early-returns UNCHANGED while paused or not playing.
 */
export function tick(
  state: GameState,
  content: ContentBundle,
  deltaSeconds: number,
): GameState {
  if (state.paused || state.status !== 'playing') return state;
  if (!(deltaSeconds > 0)) return state;

  const rt = state as GameState & TickRuntime;
  let accum = (rt._accum ?? 0) + deltaSeconds;
  let cur: GameState = state;
  let ran = 0;
  // Cap ticks-per-call to avoid spiral-of-death on a long frame stall.
  const MAX_TICKS = 240;
  while (accum >= TICK_SECONDS && ran < MAX_TICKS) {
    accum -= TICK_SECONDS;
    cur = runOneTick(cur, content);
    ran += 1;
    if (cur.status !== 'playing') break;
  }
  const out: GameState & TickRuntime = {
    ...cur,
    elapsedSeconds: state.elapsedSeconds + deltaSeconds,
    _accum: accum,
  };
  return out;
}

/**
 * Fast-forward the deterministic simulation to its conclusion, assuming NO
 * further player actions (already-enacted policies keep running). Powers the
 * "skip to outcome" control — it just runs the same ticks the player would have
 * waited through. Forces past pause/open-dispatch and runs whole ticks until
 * the run ends or a safety cap is reached. Pure.
 */
export function simulateToEnd(
  state: GameState,
  content: ContentBundle,
  maxTicks = 100000,
): GameState {
  if (state.status !== 'playing') return state;
  let cur: GameState = { ...state, paused: false, openDispatchIndex: null };
  let ran = 0;
  while (cur.status === 'playing' && ran < maxTicks) {
    cur = runOneTick(cur, content);
    ran += 1;
  }
  const out: GameState & TickRuntime = {
    ...cur,
    elapsedSeconds: state.elapsedSeconds + ran * TICK_SECONDS,
  };
  return out;
}
