/**
 * Engine determinism + causality tests.
 *
 * These use a SELF-CONTAINED content bundle (not the content stubs) so the
 * tests are independent of the content agent's progress and assert pure-engine
 * behaviour: same seed + same actions → identical state, and a displaced policy
 * eventually emits a consequence dispatch carrying a causeName.
 */
import { describe, it, expect } from 'vitest';
import type {
  ContentBundle,
  DispatchDef,
  GameState,
  GaugeDef,
  PolicyCard,
  Scenario,
  SectorDef,
} from './types';
import { initGame } from './store';
import { tick, scheduleDisplacements } from './tick';

const SECTORS: SectorDef[] = [
  { id: 'energy', name: 'Energy', description: '', threshold: 0.6, baselineRise: 0.002 },
  { id: 'industry', name: 'Industry', description: '', threshold: 0.6, baselineRise: 0.002 },
  { id: 'agriculture', name: 'Agriculture', description: '', threshold: 0.6, baselineRise: 0.002 },
  { id: 'society', name: 'Society', description: '', threshold: 0.6, baselineRise: 0.002 },
  { id: 'ecosystem', name: 'Ecosystem', description: '', threshold: 0.6, baselineRise: 0.003 },
  { id: 'treasury', name: 'Treasury', description: '', threshold: 0.6, baselineRise: 0.001 },
];

const GAUGE_DEFS: GaugeDef[] = [
  { id: 'heat', name: 'Heat', min: 0, max: 1, loseAt: 'high' },
  { id: 'economy', name: 'Economy', min: 0, max: 1, loseAt: 'low' },
  { id: 'stability', name: 'Stability', min: 0, max: 1, loseAt: 'low' },
  { id: 'capital', name: 'Capital', min: 0, max: 1, loseAt: 'none' },
];

const CARDS: PolicyCard[] = [
  {
    id: 'coal-ban',
    name: 'Coal Ban',
    tags: ['Energy', 'Regulation'],
    cost: 0.1,
    does: 'Relieves Ecosystem, pressures Society.',
    why: 'Bites when there is no replacement.',
    relieves: [{ sector: 'ecosystem', perTick: -0.01 }],
    displaces: [{ sector: 'society', perTick: 0.05 }],
    gaugeEffects: [{ gauge: 'heat', perTick: -0.002 }],
    displaceDelayTicks: 3,
  },
];

const DISPATCHES: DispatchDef[] = [
  {
    id: 'amb-society',
    type: 'ambient',
    sector: 'society',
    headline: 'Society strained',
    body: 'Tensions rise across the public.',
    urgency: 'medium',
  },
  {
    id: 'con-society',
    type: 'consequence',
    sector: 'society',
    headline: 'Unrest from energy poverty',
    body: 'Caused by {cause}, households cannot heat their homes.',
    urgency: 'high',
    causedByPolicy: ['coal-ban'],
  },
];

const SCENARIOS: Scenario[] = [
  {
    id: 'test',
    name: 'Test',
    description: '',
    seed: 42,
    startingPressure: { society: 0.5 },
    startingGauges: { heat: 0.3, economy: 0.7, stability: 0.7, capital: 0.6 },
    startingHand: ['coal-ban'],
    slotCount: 3,
    emissionIntervalTicks: 40,
  },
];

const CONTENT: ContentBundle = {
  SECTORS,
  GAUGE_DEFS,
  CARDS,
  DISPATCHES,
  INTERACTIONS: [],
  SCENARIOS,
  DEFAULT_SCENARIO: SCENARIOS[0],
};

function runTicks(initial: GameState, n: number): GameState {
  let s = initial;
  for (let i = 0; i < n; i += 1) {
    // 0.5s real time = exactly one tick at speed 1.
    s = tick(s, CONTENT, 0.5);
  }
  return s;
}

/** Strip the non-contract runtime accumulators before structural comparison. */
function stripRuntime(s: GameState): unknown {
  const { ...rest } = s as unknown as Record<string, unknown>;
  delete rest._accum;
  delete rest._winStreak;
  delete rest._seenInteractions;
  delete rest._floors;
  return rest;
}

describe('engine determinism', () => {
  it('same seed + same actions → identical state after N ticks', () => {
    const a = runTicks(initGame(SCENARIOS[0], CONTENT), 120);
    const b = runTicks(initGame(SCENARIOS[0], CONTENT), 120);
    expect(stripRuntime(a)).toEqual(stripRuntime(b));
    expect(a.tick).toBe(120);
  });

  it('advances exactly one tick per TICK_SECONDS and accumulates remainder', () => {
    let s = initGame(SCENARIOS[0], CONTENT);
    s = tick(s, CONTENT, 0.3); // less than one tick
    expect(s.tick).toBe(0);
    s = tick(s, CONTENT, 0.3); // total 0.6 → one tick
    expect(s.tick).toBe(1);
  });

  it('does nothing while paused or finished', () => {
    const base = initGame(SCENARIOS[0], CONTENT);
    const paused = tick({ ...base, paused: true }, CONTENT, 10);
    expect(paused.tick).toBe(0);
    const won = tick({ ...base, status: 'won' }, CONTENT, 10);
    expect(won.tick).toBe(0);
  });
});

describe('causality', () => {
  it('a displaced policy eventually produces a consequence dispatch with a causeName', () => {
    // Simulate enacting the coal-ban at tick 0 by injecting its scheduled
    // displacements, exactly as the store does.
    let s = initGame(SCENARIOS[0], CONTENT);
    s = {
      ...s,
      slots: ['coal-ban', null, null],
      hand: [],
      pendingDisplacements: scheduleDisplacements(CARDS[0], s.tick, s.rng.seed),
    };

    s = runTicks(s, 60);

    const consequence = s.dispatchStack.find((d) => d.type === 'consequence');
    expect(consequence).toBeDefined();
    expect(consequence?.causeName).toBe('Coal Ban');
    expect(consequence?.causeId).toBe('coal-ban');
    expect(consequence?.causeChain && consequence.causeChain.length).toBeGreaterThan(0);
    // Body {cause} token is filled with the cause name.
    expect(consequence?.body).toContain('Coal Ban');
  });
});
