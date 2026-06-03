/**
 * Authored interaction evaluation (spec §3.3).
 *
 * Interactions are rules keyed on active policies / tags / gauges / sector
 * pressure. We evaluate their (recursive and/or) conditions against current
 * state, return the active set, and expose helpers to apply their effects:
 *   - reduceDisplacement: scale matching pending/active displacement into a sector
 *   - pressureSpike: add per-tick pressure into a sector
 *   - gaugeDrift: nudge a gauge per tick
 * The store/tick logs a GameEvent the first time each interaction activates.
 */
import type {
  GameEvent,
  GaugeState,
  InteractionCondition,
  InteractionDef,
  PendingDisplacement,
  PolicyCard,
  SectorId,
  SectorState,
} from './types';

export interface InteractionContext {
  activeCards: PolicyCard[];
  gauges: Record<string, GaugeState>;
  sectors: Record<SectorId, SectorState>;
}

/** Recursively evaluate an interaction condition against the current state. */
export function evaluateCondition(
  cond: InteractionCondition,
  ctx: InteractionContext,
): boolean {
  switch (cond.kind) {
    case 'activePolicies': {
      const activeIds = new Set(ctx.activeCards.map((c) => c.id));
      const activeTags = new Set(ctx.activeCards.flatMap((c) => c.tags));
      if (cond.all && !cond.all.every((id) => activeIds.has(id))) return false;
      if (cond.none && cond.none.some((id) => activeIds.has(id))) return false;
      if (cond.anyTag && !cond.anyTag.some((t) => activeTags.has(t))) return false;
      return true;
    }
    case 'gaugeAbove': {
      const g = ctx.gauges[cond.gauge];
      return g != null && g.value > cond.value;
    }
    case 'gaugeBelow': {
      const g = ctx.gauges[cond.gauge];
      return g != null && g.value < cond.value;
    }
    case 'sectorAbove': {
      const s = ctx.sectors[cond.sector];
      return s != null && s.pressure > cond.value;
    }
    case 'and':
      return cond.conditions.every((c) => evaluateCondition(c, ctx));
    case 'or':
      return cond.conditions.some((c) => evaluateCondition(c, ctx));
    default:
      return false;
  }
}

/** Return the interactions whose condition currently holds. */
export function activeInteractions(
  interactions: InteractionDef[],
  ctx: InteractionContext,
): InteractionDef[] {
  return interactions.filter((i) => evaluateCondition(i.condition, ctx));
}

/**
 * Apply reduceDisplacement effects to the pending displacement queue: any
 * pending displacement landing into the matching sector is scaled by `factor`.
 * Returns a new queue. Pure.
 */
export function applyReduceDisplacement(
  pending: PendingDisplacement[],
  active: InteractionDef[],
): PendingDisplacement[] {
  const factors = new Map<SectorId, number>();
  for (const i of active) {
    if (i.effect.kind === 'reduceDisplacement') {
      const prev = factors.get(i.effect.sector) ?? 1;
      factors.set(i.effect.sector, prev * i.effect.factor);
    }
  }
  if (factors.size === 0) return pending;
  return pending.map((pd) => {
    const f = factors.get(pd.sector);
    return f == null ? pd : { ...pd, perTick: pd.perTick * f };
  });
}

/** Sum per-tick pressure spikes per sector from active interactions. */
export function pressureSpikes(active: InteractionDef[]): Partial<Record<SectorId, number>> {
  const out: Partial<Record<SectorId, number>> = {};
  for (const i of active) {
    if (i.effect.kind === 'pressureSpike') {
      out[i.effect.sector] = (out[i.effect.sector] ?? 0) + i.effect.perTick;
    }
  }
  return out;
}

/** Sum per-tick gauge drift per gauge from active interactions. */
export function gaugeDrifts(active: InteractionDef[]): Partial<Record<string, number>> {
  const out: Partial<Record<string, number>> = {};
  for (const i of active) {
    if (i.effect.kind === 'gaugeDrift') {
      out[i.effect.gauge] = (out[i.effect.gauge] ?? 0) + i.effect.perTick;
    }
  }
  return out;
}

/**
 * Given the currently-active interactions and the set already seen (logged),
 * produce GameEvents for newly-activated interactions and the updated seen-set.
 * Pure.
 */
export function logNewInteractions(
  active: InteractionDef[],
  seen: Set<string>,
  tick: number,
): { events: GameEvent[]; seen: Set<string> } {
  const events: GameEvent[] = [];
  const nextSeen = new Set(seen);
  for (const i of active) {
    if (!nextSeen.has(i.id)) {
      nextSeen.add(i.id);
      events.push({
        tick,
        kind: 'interaction',
        label: i.name,
        detail: i.explanation,
        causeId: i.id,
      });
    }
  }
  return { events, seen: nextSeen };
}
