/**
 * Content barrel — the fixed import surface for Engine & UI.
 * The Content agent fills the data files below; these export names are frozen.
 */
import type { ContentBundle, Scenario } from '../engine/types';
import { SECTORS } from './sectors';
import { GAUGE_DEFS } from './gauges';
import { CARDS } from './cards';
import { DISPATCHES } from './dispatches';
import { INTERACTIONS } from './interactions';
import { SCENARIOS } from './scenarios';

export { SECTORS } from './sectors';
export { GAUGE_DEFS } from './gauges';
export { CARDS } from './cards';
export { DISPATCHES } from './dispatches';
export { INTERACTIONS } from './interactions';
export { SCENARIOS } from './scenarios';

export const DEFAULT_SCENARIO: Scenario = SCENARIOS[0];

export const CONTENT: ContentBundle = {
  SECTORS,
  GAUGE_DEFS,
  CARDS,
  DISPATCHES,
  INTERACTIONS,
  SCENARIOS,
  DEFAULT_SCENARIO,
};

/** Lookup helpers used across layers. */
export const cardById = (id: string) => CARDS.find((c) => c.id === id);
export const dispatchDefById = (id: string) => DISPATCHES.find((d) => d.id === id);
export const sectorById = (id: string) => SECTORS.find((s) => s.id === id);
