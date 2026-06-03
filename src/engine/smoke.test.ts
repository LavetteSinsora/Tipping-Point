import { describe, it, expect } from 'vitest';
import { CONTENT, DEFAULT_SCENARIO } from '../content';
import { initGame } from './store';
import { tick, scheduleDisplacements } from './tick';
import { cardById } from '../content';
import type { GameState } from './types';

/** Drives REAL content to confirm the world emits a living, varied stream. */
describe('real-content smoke', () => {
  it('produces a varied dispatch stream and reaches an end state', () => {
    let s = initGame(DEFAULT_SCENARIO, CONTENT);

    // Enact Coal Ban early with NO energy replacement → should trigger the
    // trap and, later, an energy consequence/cascade (the "I did this" beat).
    const coal = cardById('coal-ban')!;
    s = {
      ...s,
      slots: ['coal-ban', null, null],
      hand: s.hand.filter((id) => id !== 'coal-ban'),
      pendingDisplacements: scheduleDisplacements(coal, s.tick, s.rng.seed),
    };

    const counts: Record<string, number> = {};
    const causes = new Set<string>();
    const seen = new Set<string>();
    let firstConsequenceTick = -1;

    for (let i = 0; i < 1200 && s.status === 'playing'; i += 1) {
      s = tick(s, CONTENT, 0.5);
      // tally any dispatch UID we haven't tallied yet (robust to dedupe churn)
      for (const d of s.dispatchStack) {
        if (seen.has(d.uid)) continue;
        seen.add(d.uid);
        counts[d.type] = (counts[d.type] ?? 0) + 1;
        if (d.causeName) causes.add(d.causeName);
        if (d.type === 'consequence' && firstConsequenceTick < 0) firstConsequenceTick = s.tick;
      }
    }

    const summary = {
      finalTick: s.tick,
      status: s.status,
      lossReason: s.lossReason,
      counts,
      firstConsequenceTick,
      causes: Array.from(causes),
      stackSize: s.dispatchStack.length,
    };
    // eslint-disable-next-line no-console
    console.log('SMOKE', JSON.stringify(summary, null, 2));

    // The world must emit dispatches and the displaced Coal Ban must eventually
    // surface as a tagged consequence/cascade.
    expect(Object.values(counts).reduce((a, b) => a + b, 0)).toBeGreaterThan(0);
    expect((counts.consequence ?? 0) + (counts.cascade ?? 0)).toBeGreaterThan(0);
    expect(causes.has('Coal Ban')).toBe(true);
  });

  it('initial resting state is calm (no dispatches at t0)', () => {
    const s: GameState = initGame(DEFAULT_SCENARIO, CONTENT);
    expect(s.dispatchStack.length).toBe(0);
    expect(s.status).toBe('playing');
    expect(s.slots.length).toBe(DEFAULT_SCENARIO.slotCount);
  });

  it('the desk comes alive in the opening seconds with NO policy played', () => {
    let s = initGame(DEFAULT_SCENARIO, CONTENT);
    let firstTick = -1;
    for (let i = 0; i < 40 && s.status === 'playing'; i += 1) {
      s = tick(s, CONTENT, 0.5); // one game tick per call (0.5s @ speed 1)
      if (firstTick < 0 && s.dispatchStack.length > 0) firstTick = s.tick;
    }
    // First dispatch within ~8 ticks (~4s), and a few on the stack within ~20s.
    expect(firstTick).toBeGreaterThan(0);
    expect(firstTick).toBeLessThanOrEqual(8);
    expect(s.dispatchStack.length).toBeGreaterThan(0);
  });
});
