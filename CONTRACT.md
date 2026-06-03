# TIPPING POINT — Build Contract (read me first)

Vite + React 18 + TypeScript + Zustand. Mobile-first portrait. No backend. No LLM
on the balance path. Deterministic seeded RNG. Content as data.

**The single source of truth for all shapes is [`src/engine/types.ts`](src/engine/types.ts). Do not change it.**
If you believe a type must change, leave a `// CONTRACT-NOTE:` comment instead and
keep the existing shape working.

## Core design laws (from the spec)
- **Hide magnitude, keep causality.** Internal numbers exist, but the UI never
  renders numerals for pressure/gauges. Show direction, sector, urgency colour,
  trend arrows, and named causes only.
- **Reports inform; the hand governs.** A dispatch is read-only — NO action
  buttons. Acting is a separate trip to the hand/slots.
- **Opening a dispatch pauses time.** Closing the last one resumes it.
- **Policies displace pressure, never delete it.** Relieve one sector → push
  pressure into another → it lands later, elsewhere, as a *caused* dispatch
  carrying its cause tag.

## Directory ownership (work only in your folder)
- **Engine agent:** `src/engine/*` (except `types.ts`, which is frozen).
- **Content agent:** `src/content/*.ts` data files (NOT `index.ts`, which is frozen).
- **UI agent:** `src/ui/*` and `src/App.tsx`.

## Fixed import surfaces
- Content barrel `src/content/index.ts` exports: `SECTORS, GAUGE_DEFS, CARDS,
  DISPATCHES, INTERACTIONS, SCENARIOS, DEFAULT_SCENARIO, CONTENT`, plus helpers
  `cardById`, `dispatchDefById`, `sectorById`.
- Engine store `src/engine/store.ts` must export a Zustand hook
  `export const useGame = create<GameStore>(...)` implementing every method in
  `GameActions`. UI imports ONLY from `src/engine` (barrel) and `src/engine/types`.
- Engine barrel `src/engine/index.ts` re-exports `useGame` and any selectors.

## Do NOT run `npm install` or `npm run build`.
Dependencies are installed once by the integrator at the end. Write correct TS by
reading `types.ts`; the integrator runs typecheck/build and fixes integration.

## MVP scope (spec §11)
4 gauges + Capital; 6 sectors; ~20 cards (full Does/Why); ~25 dispatch types;
≥6 interactions; the stack + fullscreen read + swipe + causal tags +
open-=-paused; text trace view; 1 scenario; basic post-mortem.
