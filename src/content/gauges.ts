/**
 * Gauge definitions — the four top-level survival dials.
 * Heat is lost-at-high (the planet cooks); Economy and Stability are lost-at-low
 * (collapse and unrest); Capital is a spendable resource and never a loss.
 * All values are normalised 0..1 and NEVER rendered as numerals.
 */
import type { GaugeDef } from '../engine/types';

export const GAUGE_DEFS: GaugeDef[] = [
  {
    id: 'heat',
    name: 'Heat',
    min: 0,
    max: 1,
    loseAt: 'high',
  },
  {
    id: 'economy',
    name: 'Economy',
    min: 0,
    max: 1,
    loseAt: 'low',
  },
  {
    id: 'stability',
    name: 'Stability',
    min: 0,
    max: 1,
    loseAt: 'low',
  },
  {
    id: 'capital',
    name: 'Capital',
    min: 0,
    max: 1,
    loseAt: 'none',
  },
];
