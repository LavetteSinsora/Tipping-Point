/**
 * Engine barrel — the fixed import surface for the UI layer.
 * UI imports ONLY from here and from `./types`.
 */
export { useGame, initGame } from './store';
export { tick, TICK_SECONDS, scheduleDisplacements } from './tick';
export { buildPostMortem } from './postmortem';
export type { PostMortem } from './postmortem';

// Pure resolution modules (exposed for tests / advanced UI selectors).
export * as rng from './rng';
export * as pressure from './pressure';
export * as events from './events';
export * as interactions from './interactions';
