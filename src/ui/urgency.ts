import type { Urgency } from '../engine/types';

/** Urgency → colour. Shared across the stack, badges and the reader. */
export const URGENCY_COLOR: Record<Urgency, string> = {
  low: '#4fb477',
  medium: '#e8c547',
  high: '#e2503f',
};

/** Urgency → glyph. A small, non-numeric severity icon. */
export const URGENCY_ICON: Record<Urgency, string> = {
  low: '•',
  medium: '◆',
  high: '⚠',
};

const URGENCY_RANK: Record<Urgency, number> = { low: 0, medium: 1, high: 2 };

/** Pick the highest urgency among a list (for the stack's single badge). */
export function worstUrgency(urgencies: Urgency[]): Urgency {
  let worst: Urgency = 'low';
  for (const u of urgencies) {
    if (URGENCY_RANK[u] > URGENCY_RANK[worst]) worst = u;
  }
  return worst;
}
