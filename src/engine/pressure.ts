/**
 * Pure pressure & gauge resolution.
 *
 * Design law (spec §2, §4): policies DISPLACE pressure (never delete it).
 * Relieves apply immediately each tick; displaces are scheduled into the
 * pending-displacement queue with `displaceDelayTicks` and land later. All
 * functions here are pure: they take state slices and return new ones.
 */
import type {
  GaugeDef,
  GaugeState,
  PendingDisplacement,
  PolicyCard,
  SectorId,
  SectorState,
  Trend,
} from './types';
import { SECTOR_IDS } from './types';

/** Maximum pressure a sector can hold. Past threshold = crisis; clamp here. */
export const PRESSURE_MAX = 1.6;
export const PRESSURE_MIN = 0;

/** Permanent pressure floors (regime shift) raised on each tipping point. */
export type PressureFloors = Partial<Record<SectorId, number>>;

function clampPressure(p: number, floor = PRESSURE_MIN): number {
  const lo = Math.max(PRESSURE_MIN, floor);
  if (p < lo) return lo;
  if (p > PRESSURE_MAX) return PRESSURE_MAX;
  return p;
}

/** Shallow-clone the sectors record so callers can mutate the copy freely. */
export function cloneSectors(
  sectors: Record<SectorId, SectorState>,
): Record<SectorId, SectorState> {
  const out = {} as Record<SectorId, SectorState>;
  for (const id of SECTOR_IDS) {
    const s = sectors[id];
    if (s) out[id] = { ...s };
  }
  return out;
}

/**
 * Apply per-tick climate baseline rise to every sector, then clamp (respecting
 * permanent floors from tipping points).
 */
export function applyBaseline(
  sectors: Record<SectorId, SectorState>,
  baselineBySector: Partial<Record<SectorId, number>>,
  floors: PressureFloors = {},
): Record<SectorId, SectorState> {
  const out = cloneSectors(sectors);
  for (const id of SECTOR_IDS) {
    const s = out[id];
    if (!s) continue;
    const rise = baselineBySector[id] ?? 0;
    s.pressure = clampPressure(s.pressure + rise, floors[id]);
  }
  return out;
}

/**
 * Apply active policies' immediate per-tick RELIEVES (negative pressure). Does
 * NOT apply displaces — those are scheduled separately. Returns new sectors.
 */
export function applyRelieves(
  sectors: Record<SectorId, SectorState>,
  activeCards: PolicyCard[],
  floors: PressureFloors = {},
): Record<SectorId, SectorState> {
  const out = cloneSectors(sectors);
  for (const card of activeCards) {
    for (const eff of card.relieves) {
      const s = out[eff.sector];
      if (!s) continue;
      // relieves carry negative perTick by convention, but guard either sign.
      const delta = eff.perTick > 0 ? -eff.perTick : eff.perTick;
      s.pressure = clampPressure(s.pressure + delta, floors[eff.sector]);
    }
  }
  return out;
}

/**
 * Apply currently-landed pending displacements (those whose startTick <= tick)
 * as a per-tick positive pressure into their target sectors. The queue itself
 * is not consumed here (displacements apply every tick once landed); tick.ts
 * decides when to retire them. Returns new sectors.
 */
export function applyLandedDisplacements(
  sectors: Record<SectorId, SectorState>,
  pending: PendingDisplacement[],
  currentTick: number,
  floors: PressureFloors = {},
): Record<SectorId, SectorState> {
  const out = cloneSectors(sectors);
  for (const pd of pending) {
    if (pd.startTick > currentTick) continue;
    const s = out[pd.sector];
    if (!s) continue;
    s.pressure = clampPressure(s.pressure + pd.perTick, floors[pd.sector]);
  }
  return out;
}

/** Add a raw per-tick spike into one sector (used by interactions). */
export function applyPressureSpike(
  sectors: Record<SectorId, SectorState>,
  sector: SectorId,
  perTick: number,
  floors: PressureFloors = {},
): Record<SectorId, SectorState> {
  const out = cloneSectors(sectors);
  const s = out[sector];
  if (s) s.pressure = clampPressure(s.pressure + perTick, floors[sector]);
  return out;
}

function trendOf(prev: number, next: number): Trend {
  const eps = 1e-6;
  if (next > prev + eps) return 'rising';
  if (next < prev - eps) return 'falling';
  return 'steady';
}

/**
 * Apply per-tick gauge effects from active policies plus any extra drift, then
 * clamp to each gauge's [min,max] and recompute its trend vs the previous
 * value. Pure: returns a new gauges record.
 *
 * @param extraDrift per-gauge additive nudge (e.g. climate heat rise, interaction drift)
 */
export function applyGaugeEffects(
  gauges: Record<string, GaugeState>,
  gaugeDefs: GaugeDef[],
  activeCards: PolicyCard[],
  extraDrift: Partial<Record<string, number>> = {},
): Record<string, GaugeState> {
  const defById = new Map(gaugeDefs.map((d) => [d.id, d]));
  const out = {} as Record<string, GaugeState>;
  for (const key of Object.keys(gauges)) {
    out[key] = { ...gauges[key] };
  }
  // Accumulate deltas per gauge.
  const deltas: Record<string, number> = {};
  for (const card of activeCards) {
    for (const ge of card.gaugeEffects) {
      deltas[ge.gauge] = (deltas[ge.gauge] ?? 0) + ge.perTick;
    }
  }
  for (const [g, d] of Object.entries(extraDrift)) {
    if (d != null) deltas[g] = (deltas[g] ?? 0) + d;
  }
  for (const key of Object.keys(out)) {
    const gs = out[key];
    const def = defById.get(gs.id);
    const min = def ? def.min : 0;
    const max = def ? def.max : 1;
    const prev = gs.value;
    let next = prev + (deltas[gs.id] ?? 0);
    if (next < min) next = min;
    if (next > max) next = max;
    gs.value = next;
    gs.trend = trendOf(prev, next);
  }
  return out;
}
