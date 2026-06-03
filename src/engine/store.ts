/**
 * Zustand store wrapping the pure engine (spec §12).
 *
 * The store owns all side-effectful state transitions; the heavy lifting lives
 * in the pure modules (tick / pressure / events / interactions). UI imports
 * ONLY from the engine barrel + types.
 */
import { create } from 'zustand';
import type {
  ContentBundle,
  GameState,
  GameStore,
  GaugeId,
  GaugeState,
  PendingDisplacement,
  Scenario,
  SectorId,
  SectorState,
} from './types';
import { GAUGE_IDS, SECTOR_IDS } from './types';
import { tick as pureTick, scheduleDisplacements, simulateToEnd, POLICY_DRAW_INTERVAL } from './tick';
import { resetUidCounter } from './events';
import { CONTENT, cardById } from '../content';

/** Deterministic Fisher–Yates shuffle (separate stream from the game RNG). */
function shuffleDeterministic<T>(arr: T[], seed: number): T[] {
  const out = arr.slice();
  let s = (seed ^ 0x9e3779b9) >>> 0;
  const rand = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Per-run jitter on starting sector pressures (seeded) so early strain — and
 *  thus the first events — differs between runs. Clamped to a sane band. */
function jitterPressures(
  base: Partial<Record<SectorId, number>>,
  seed: number,
): Partial<Record<SectorId, number>> {
  let s = (seed ^ 0x85ebca6b) >>> 0;
  const rand = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
  const out: Partial<Record<SectorId, number>> = {};
  for (const id of SECTOR_IDS) {
    const v = base[id] ?? 0.25;
    const jittered = v + (rand() * 2 - 1) * 0.16; // ±0.16 — enough to reshuffle which sector strains first
    out[id] = Math.min(0.62, Math.max(0.08, jittered));
  }
  return out;
}

/** Build the initial GameState from a scenario + content bundle. Pure. */
export function initGame(scenario: Scenario, content: ContentBundle): GameState {
  resetUidCounter();

  // Sectors: start at scenario.startingPressure (default 0).
  const sectors = {} as Record<SectorId, SectorState>;
  for (const id of SECTOR_IDS) {
    sectors[id] = {
      id,
      pressure: scenario.startingPressure[id] ?? 0,
      // Start OFF cooldown (negative) so the first scheduled emission can fire
      // immediately. Bunching is prevented by the emission interval + the
      // top-strained window pick, not by an initial cooldown.
      lastEmittedTick: -1000,
    };
  }

  // Gauges: start at scenario.startingGauges, clamped to def [min,max].
  const defById = new Map(content.GAUGE_DEFS.map((d) => [d.id, d]));
  const gauges = {} as Record<GaugeId, GaugeState>;
  for (const id of GAUGE_IDS) {
    const def = defById.get(id);
    let v = scenario.startingGauges[id] ?? 0;
    if (def) v = Math.min(def.max, Math.max(def.min, v));
    gauges[id] = { id, value: v, trend: 'steady' };
  }

  const slots: (string | null)[] = Array.from(
    { length: Math.max(1, scenario.slotCount) },
    () => null,
  );

  // The deck = every card NOT in the opening hand, shuffled deterministically.
  // These are dealt into the hand over time so the toolkit grows during a run.
  const inHand = new Set(scenario.startingHand);
  const deck = shuffleDeterministic(
    content.CARDS.map((c) => c.id).filter((id) => !inHand.has(id)),
    scenario.seed,
  );

  return {
    scenarioId: scenario.id,
    tick: 0,
    elapsedSeconds: 0,
    status: 'playing',
    paused: false,
    speed: 1,
    sectors,
    gauges,
    hand: [...scenario.startingHand],
    slots,
    deck,
    nextPolicyTick: POLICY_DRAW_INTERVAL,
    dispatchStack: [],
    openDispatchIndex: null,
    pendingDisplacements: [],
    // First dispatch arrives quickly so the desk comes alive in the opening
    // seconds; subsequent cadence follows the scenario's emission interval.
    nextEmissionTick: Math.min(6, scenario.emissionIntervalTicks),
    era: 0,
    rng: { seed: scenario.seed >>> 0 },
    log: [],
  };
}

function scenarioById(id: string | undefined, content: ContentBundle): Scenario {
  if (!id) return content.DEFAULT_SCENARIO;
  return content.SCENARIOS.find((s) => s.id === id) ?? content.DEFAULT_SCENARIO;
}

/**
 * A freshly randomized run: a new seed, a random opening hand from the full
 * pool, and lightly jittered starting pressures. Used for BOTH the first load
 * and every "New government", so the very first visit is random too (no fixed
 * demo seed). Each run is still fully deterministic once seeded.
 */
function freshState(scenarioId?: string): GameState {
  const base = scenarioById(scenarioId, CONTENT);
  const seed = Math.floor(Math.random() * 0xffffffff) >>> 0;
  const handSize = base.startingHand.length || 5;
  const startingHand = shuffleDeterministic(
    CONTENT.CARDS.map((c) => c.id),
    seed,
  ).slice(0, handSize);
  const startingPressure = jitterPressures(base.startingPressure, seed);
  return initGame({ ...base, seed, startingHand, startingPressure }, CONTENT);
}

/** Reduce the capital gauge by a normalised cost (cost is in 0..1 capital). */
function spendCapital(gauges: Record<GaugeId, GaugeState>, cost: number): Record<GaugeId, GaugeState> {
  const out = { ...gauges } as Record<GaugeId, GaugeState>;
  const cap = out.capital;
  if (cap) {
    out.capital = { ...cap, value: Math.max(0, cap.value - cost), trend: 'falling' };
  }
  return out;
}

export const useGame = create<GameStore>((set, get) => ({
  ...freshState(),

  newGame: (scenarioId?: string) => {
    set(freshState(scenarioId));
  },

  advance: (deltaSeconds: number) => {
    const state = get();
    const next = pureTick(state, CONTENT, deltaSeconds);
    if (next !== state) set(next);
  },

  enactPolicy: (cardId: string, slotIndex: number): boolean => {
    const state = get();
    if (state.status !== 'playing') return false;
    if (slotIndex < 0 || slotIndex >= state.slots.length) return false;
    if (!state.hand.includes(cardId)) return false;

    const card = cardById(cardId);
    if (!card) return false;

    // Capital check.
    const capital = state.gauges.capital;
    if (!capital || capital.value < card.cost) return false;

    // Slot must be empty OR hold a different card (replaceable).
    const occupant = state.slots[slotIndex];

    const hand = state.hand.filter((id) => id !== cardId);
    const slots = state.slots.slice();
    // Return any replaced card to the hand.
    if (occupant && occupant !== cardId) hand.push(occupant);
    slots[slotIndex] = cardId;

    const gauges = spendCapital(state.gauges, card.cost);

    // Schedule this policy's displaces into the pending queue.
    const newPending: PendingDisplacement[] = scheduleDisplacements(
      card,
      state.tick,
      state.rng.seed,
    );
    const pendingDisplacements = [...state.pendingDisplacements, ...newPending];

    set({
      hand,
      slots,
      gauges,
      pendingDisplacements,
      log: [
        ...state.log,
        { tick: state.tick, kind: 'enact', label: card.name, detail: card.does, causeId: card.id },
      ],
    });
    return true;
  },

  removePolicy: (slotIndex: number) => {
    const state = get();
    if (slotIndex < 0 || slotIndex >= state.slots.length) return;
    const occupant = state.slots[slotIndex];
    if (!occupant) return;

    const slots = state.slots.slice();
    slots[slotIndex] = null;
    const hand = state.hand.includes(occupant) ? state.hand : [...state.hand, occupant];
    const card = cardById(occupant);

    set({
      slots,
      hand,
      log: [
        ...state.log,
        { tick: state.tick, kind: 'remove', label: card?.name ?? occupant, causeId: occupant },
      ],
    });
  },

  openDispatch: (index: number) => {
    const state = get();
    if (index < 0 || index >= state.dispatchStack.length) return;
    const stack = state.dispatchStack.slice();
    stack[index] = { ...stack[index], read: true };
    set({ dispatchStack: stack, openDispatchIndex: index, paused: true });
  },

  closeDispatch: () => {
    // Read reports STAY on the desk (browsable) — they just never count as
    // unread again. The world won't re-emit a report already on the desk, so a
    // read card is never silently resurrected as unread (see events.ts).
    set({ openDispatchIndex: null, paused: false });
  },

  swipeDispatch: (direction: -1 | 1) => {
    const state = get();
    if (state.openDispatchIndex == null) return;
    const next = state.openDispatchIndex + direction;
    if (next < 0 || next >= state.dispatchStack.length) return;
    const stack = state.dispatchStack.slice();
    stack[next] = { ...stack[next], read: true };
    set({ dispatchStack: stack, openDispatchIndex: next });
  },

  markReadAndAdvance: () => {
    const state = get();
    if (state.openDispatchIndex == null) return;
    const stack = state.dispatchStack.slice();
    const cur = state.openDispatchIndex;
    if (stack[cur]) stack[cur] = { ...stack[cur], read: true };
    // Jump to the next UNREAD report anywhere on the stack.
    const nextIdx = stack.findIndex((d) => !d.read);
    if (nextIdx >= 0) {
      stack[nextIdx] = { ...stack[nextIdx], read: true };
      set({ dispatchStack: stack, openDispatchIndex: nextIdx });
    } else {
      // Inbox cleared (all read) — keep the read reports on the desk for
      // reference, close the reader, resume time.
      set({ dispatchStack: stack, openDispatchIndex: null, paused: false });
    }
  },

  // Choosing a speed also resumes play at that speed. Pause/resume on its own
  // (togglePause) leaves `speed` untouched, so resuming always returns to the
  // speed you had before pausing.
  setSpeed: (speed) => set({ speed, paused: false }),

  skipToEnd: () => {
    const state = get();
    if (state.status !== 'playing') return;
    set(simulateToEnd(state, CONTENT));
  },

  togglePause: () => set((s) => ({ paused: !s.paused })),
}));
