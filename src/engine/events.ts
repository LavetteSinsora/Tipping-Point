/**
 * The dispatch system (spec §5).
 *
 * A pressured world emits READ-ONLY dispatches onto the stack. This module is a
 * collection of PURE helpers; tick.ts orchestrates them. Selection is gated by
 * the player's actual vulnerabilities (pressured sectors, active policies) and
 * uses ONLY the seeded RNG.
 *
 *   - ambient:     a sector crossed its pressure threshold (cooldown-gated)
 *   - consequence: a landed displacement pushed a sector over threshold (carries cause)
 *   - cascade:     a consequence pushed ANOTHER sector over threshold
 *   - opportunity: a window favouring a policy when a sector is highly pressured
 *   - tipping:     Heat crossed an authored fraction → permanent regime shift
 */
import type {
  CauseLink,
  DispatchDef,
  DispatchInstance,
  GaugeState,
  PendingDisplacement,
  PolicyCard,
  RNGState,
  SectorDef,
  SectorId,
  SectorState,
} from './types';
import { SECTOR_IDS } from './types';
import { nextInt, pick } from './rng';

// ───────────────────────────────────────────────────────── tuning constants ─

/** Heat fractions that trigger a tipping point / era bump (regime shift). */
export const TIPPING_FRACTIONS = [0.4, 0.6, 0.8];
/** Permanent pressure floor added to all sectors per tipping point crossed. */
export const TIPPING_FLOOR_STEP = 0.05;
/** Ticks a sector must wait after emitting before it can emit ambient again. */
export const EMISSION_COOLDOWN_TICKS = 24;
/**
 * Fraction of threshold at which a sector is "straining" enough to emit an
 * ambient symptom. Ambient dispatches report where strain is BUILDING (spec
 * §5.1), so they fire below the crisis threshold — the threshold itself is
 * reserved for consequence/cascade/opportunity beats. Keeps the stream alive
 * from the opening minute instead of going dead until a full crossing.
 */
export const STRAIN_EMIT_RATIO = 0.4;
/** Sector pressure above this (relative to threshold) makes it "highly pressured". */
export const OPPORTUNITY_PRESSURE = 0.85;

// ───────────────────────────────────────────────────────────────── helpers ─

let uidCounter = 0;
/**
 * Deterministic uid: derived from tick + a monotonically increasing counter +
 * the defId, so two dispatches in the same tick never collide and replays line
 * up. Not random (uids never affect the balance path).
 */
function makeUid(defId: string, tick: number): string {
  uidCounter += 1;
  return `${defId}@${tick}#${uidCounter}`;
}

/** Reset the uid counter (used by newGame so fresh runs start clean). */
export function resetUidCounter(): void {
  uidCounter = 0;
}

/**
 * True if any instance of this defId is ALREADY on the desk (read or unread).
 * The world never re-emits a report that's already sitting there, so a report
 * you've read is never resurrected as a fresh unread card.
 */
function isOnStack(stack: DispatchInstance[], defId: string): boolean {
  return stack.some((d) => d.defId === defId);
}

function fillCause(body: string, causeName: string | undefined): string {
  if (!causeName) return body.replace(/\{cause\}/g, 'an earlier policy');
  return body.replace(/\{cause\}/g, causeName);
}

function sectorName(sectorDefs: SectorDef[], id: SectorId): string {
  return sectorDefs.find((s) => s.id === id)?.name ?? id;
}

/** Build a fresh DispatchInstance from a def. */
function instantiate(
  def: DispatchDef,
  tick: number,
  extra: Partial<DispatchInstance> = {},
): DispatchInstance {
  return {
    uid: makeUid(def.id, tick),
    defId: def.id,
    type: def.type,
    sector: def.sector,
    headline: def.headline,
    body: fillCause(def.body, extra.causeName),
    urgency: def.urgency,
    createdTick: tick,
    read: false,
    ...extra,
  };
}

// ─────────────────────────────────────────────────── threshold / emission ──

/** A sector is over threshold when its pressure meets/exceeds the sector def's. */
export function isOverThreshold(
  sector: SectorState,
  def: SectorDef | undefined,
): boolean {
  if (!def) return false;
  return sector.pressure >= def.threshold;
}

/**
 * Sectors currently over threshold AND off cooldown — eligible to emit an
 * ambient dispatch. Returns them sorted most-pressured first.
 */
export function emittableSectors(
  sectors: Record<SectorId, SectorState>,
  sectorDefs: SectorDef[],
  currentTick: number,
): SectorState[] {
  const defById = new Map(sectorDefs.map((d) => [d.id, d]));
  const strainOf = (s: SectorState): number => {
    const def = defById.get(s.id);
    return def && def.threshold > 0 ? s.pressure / def.threshold : 0;
  };
  return SECTOR_IDS.map((id) => sectors[id])
    .filter((s): s is SectorState => !!s)
    .filter((s) => {
      if (strainOf(s) < STRAIN_EMIT_RATIO) return false;
      return currentTick - s.lastEmittedTick >= EMISSION_COOLDOWN_TICKS;
    })
    // most-strained (relative to its own threshold) first
    .sort((a, b) => strainOf(b) - strainOf(a));
}

/**
 * The emission interval scaled DOWN as era/heat rise: the stack regrows faster
 * later (the difficulty curve). Floor at a few ticks so it never hits zero.
 */
export function scaledEmissionInterval(
  baseInterval: number,
  era: number,
  heat: number,
): number {
  // Each era and each 0.1 of heat shaves the interval; multiplicative decay.
  const eraFactor = Math.pow(0.82, era);
  const heatFactor = 1 - Math.min(0.5, Math.max(0, heat) * 0.5);
  const scaled = baseInterval * eraFactor * heatFactor;
  return Math.max(6, Math.round(scaled));
}

/**
 * Choose an ambient dispatch gated by vulnerabilities. Prefer the most-pressured
 * sectors; among defs for the chosen sector prefer those whose `causedByPolicy`
 * matches an active policy, else any ambient/unconstrained def for that sector.
 * Uses ONLY the seeded RNG. Returns the chosen instance (or null) and next rng.
 */
export function selectAmbientDispatch(
  rng: RNGState,
  sectors: Record<SectorId, SectorState>,
  sectorDefs: SectorDef[],
  dispatchDefs: DispatchDef[],
  activeCards: PolicyCard[],
  stack: DispatchInstance[],
  tick: number,
): { dispatch: DispatchInstance | null; sectorId: SectorId | null; rng: RNGState } {
  const candidates = emittableSectors(sectors, sectorDefs, tick);
  if (candidates.length === 0) return { dispatch: null, sectorId: null, rng };

  // Pick among the strained sectors with only a mild bias toward the most
  // strained — a wider window keeps the opening dispatches varied run-to-run
  // instead of always surfacing the same top sector first.
  const window = Math.min(candidates.length, 4);
  const { value: idx, rng: r1 } = nextInt(rng, window);
  const target = candidates[idx];

  const activeIds = new Set(activeCards.map((c) => c.id));
  const forSector = dispatchDefs.filter(
    (d) => d.type === 'ambient' && d.sector === target.id,
  );
  if (forSector.length === 0) {
    return { dispatch: null, sectorId: target.id, rng: r1 };
  }
  // Prefer defs whose causedByPolicy matches an active policy.
  const matching = forSector.filter((d) =>
    d.causedByPolicy?.some((p) => activeIds.has(p)),
  );
  // Never re-emit a report already on the desk (read or unread).
  const pool = (matching.length > 0 ? matching : forSector).filter(
    (d) => !isOnStack(stack, d.id),
  );

  const { value: def, rng: r2 } = pick(r1, pool);
  if (!def) return { dispatch: null, sectorId: target.id, rng: r2 };
  return {
    dispatch: instantiate(def, tick),
    sectorId: target.id,
    rng: r2,
  };
}

// ───────────────────────────────────────────────────── consequence / cascade ─

/**
 * Build a consequence dispatch for a sector pushed over threshold by a landed
 * displacement. Chooses a def whose causedByPolicy includes the originating
 * policy if available; sets causeId/causeName and a full causeChain. Pure.
 */
export function buildConsequence(
  rng: RNGState,
  sectorId: SectorId,
  origin: PendingDisplacement,
  sectorDefs: SectorDef[],
  dispatchDefs: DispatchDef[],
  stack: DispatchInstance[],
  tick: number,
): { dispatch: DispatchInstance | null; rng: RNGState } {
  const forSector = dispatchDefs.filter(
    (d) => d.type === 'consequence' && d.sector === sectorId,
  );
  if (forSector.length === 0) return { dispatch: null, rng };

  const matching = forSector.filter((d) => d.causedByPolicy?.includes(origin.causeId));
  const base = matching.length > 0 ? matching : forSector;
  // Don't duplicate a report already on the desk.
  const pool = base.filter((d) => !isOnStack(stack, d.id));

  const { value: def, rng: r1 } = pick(rng, pool);
  if (!def) return { dispatch: null, rng: r1 };

  const sName = sectorName(sectorDefs, sectorId);
  // Read top → bottom as a cause-and-effect story (each ↓ = "which led to").
  const causeChain: CauseLink[] = [
    { label: '1 · You enacted', detail: origin.causeName },
    {
      label: '2 · Its hidden trade-off',
      detail: `it eased its target, but pushed pressure onto ${sName}`,
    },
    {
      label: '3 · That pressure built up',
      detail: `over time, ${sName} was pushed past its breaking point`,
    },
    { label: '4 · So this landed on your desk', detail: def.headline },
  ];
  return {
    dispatch: instantiate(def, tick, {
      causeId: origin.causeId,
      causeName: origin.causeName,
      causeChain,
    }),
    rng: r1,
  };
}

/**
 * Build a cascade dispatch for a sector pushed over threshold as a knock-on of
 * a consequence. Carries forward the originating cause. Pure.
 */
export function buildCascade(
  rng: RNGState,
  sectorId: SectorId,
  origin: PendingDisplacement,
  fromSector: SectorId,
  sectorDefs: SectorDef[],
  dispatchDefs: DispatchDef[],
  stack: DispatchInstance[],
  tick: number,
): { dispatch: DispatchInstance | null; rng: RNGState } {
  const forSector = dispatchDefs.filter(
    (d) => d.type === 'cascade' && d.sector === sectorId,
  );
  // Fall back to consequence templates for the sector if no cascade authored.
  const fallback = dispatchDefs.filter(
    (d) => d.type === 'consequence' && d.sector === sectorId,
  );
  const base = forSector.length > 0 ? forSector : fallback;
  if (base.length === 0) return { dispatch: null, rng };

  const pool = base.filter((d) => !isOnStack(stack, d.id));
  const { value: def, rng: r1 } = pick(rng, pool);
  if (!def) return { dispatch: null, rng: r1 };

  const sName = sectorName(sectorDefs, sectorId);
  const fromName = sectorName(sectorDefs, fromSector);
  // Read top → bottom as a cause-and-effect story (each ↓ = "which led to").
  const causeChain: CauseLink[] = [
    { label: '1 · You enacted', detail: origin.causeName },
    {
      label: '2 · Its hidden trade-off',
      detail: `it overloaded ${fromName}`,
    },
    {
      label: '3 · The strain spilled over',
      detail: `${fromName}'s overload spread into ${sName}, pushing it past its limit too`,
    },
    { label: '4 · So this landed on your desk', detail: def.headline },
  ];
  return {
    dispatch: instantiate(def, tick, {
      causeId: origin.causeId,
      causeName: origin.causeName,
      causeChain,
    }),
    rng: r1,
  };
}

// ───────────────────────────────────────────────────────── tipping / opportunity ─

/**
 * Decide which tipping fractions Heat has newly crossed since the last era.
 * Returns the fractions crossed at or below the current heat that are beyond
 * the already-reached era count.
 */
export function newTippingCrossings(heat: number, era: number): number[] {
  const crossed: number[] = [];
  for (let i = era; i < TIPPING_FRACTIONS.length; i += 1) {
    if (heat >= TIPPING_FRACTIONS[i]) crossed.push(TIPPING_FRACTIONS[i]);
    else break;
  }
  return crossed;
}

/** Build a tipping dispatch (regime shift) for an Ecosystem-ish framing. */
export function buildTipping(
  rng: RNGState,
  fraction: number,
  dispatchDefs: DispatchDef[],
  tick: number,
): { dispatch: DispatchInstance | null; rng: RNGState } {
  const pool = dispatchDefs.filter((d) => d.type === 'tipping');
  if (pool.length === 0) return { dispatch: null, rng };
  const { value: def, rng: r1 } = pick(rng, pool);
  if (!def) return { dispatch: null, rng: r1 };
  return {
    dispatch: instantiate(def, tick, {
      causeName: `Heat past ${Math.round(fraction * 100)}%`,
    }),
    rng: r1,
  };
}

/**
 * Maybe build an opportunity dispatch: when a sector is highly pressured and an
 * opportunity def favours a relevant policy. Pure.
 */
export function buildOpportunity(
  rng: RNGState,
  sectors: Record<SectorId, SectorState>,
  sectorDefs: SectorDef[],
  dispatchDefs: DispatchDef[],
  stack: DispatchInstance[],
  tick: number,
): { dispatch: DispatchInstance | null; rng: RNGState } {
  const pool = dispatchDefs.filter((d) => d.type === 'opportunity');
  if (pool.length === 0) return { dispatch: null, rng };
  const defById = new Map(sectorDefs.map((d) => [d.id, d]));

  // Opportunities favour a sector that is highly pressured.
  const stressed = pool.filter((d) => {
    const s = sectors[d.sector];
    const def = defById.get(d.sector);
    if (!s || !def) return false;
    return s.pressure >= def.threshold * OPPORTUNITY_PRESSURE;
  });
  const base = stressed.length > 0 ? stressed : pool;
  const finalPool = base.filter((d) => !isOnStack(stack, d.id));

  const { value: def, rng: r1 } = pick(rng, finalPool);
  if (!def) return { dispatch: null, rng: r1 };
  return { dispatch: instantiate(def, tick), rng: r1 };
}

/**
 * De-duplicate the stack so the same event (defId) never appears twice — no
 * repeated cards. The stack is newest-first, so we keep the FIRST occurrence of
 * each defId (the most recent) and drop any older copy. A recurring event thus
 * refreshes in place (newest copy, back on top) instead of piling up.
 */
export function dedupeStack(stack: DispatchInstance[]): DispatchInstance[] {
  const seen = new Set<string>();
  const kept: DispatchInstance[] = [];
  for (const d of stack) {
    if (seen.has(d.defId)) continue;
    seen.add(d.defId);
    kept.push(d);
  }
  return kept;
}

export type { GaugeState };
