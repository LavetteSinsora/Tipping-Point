/**
 * Interactions — authored rules keyed on active policies, tags and gauges.
 * Each carries an `explanation` surfaced in causal tags and the post-mortem,
 * so the player can learn WHY two choices combined the way they did.
 *
 *   synergy → softens a displacement (good combos)
 *   trap    → spikes pressure (a choice that needed a prerequisite)
 *   cascade → accelerates a gauge's drift (a spiral feeding itself)
 */
import type { InteractionDef } from '../engine/types';

export const INTERACTIONS: InteractionDef[] = [
  // ── SYNERGY: price carbon AFTER you've built the alternative ─────────────
  {
    id: 'syn-priced-with-alternative',
    kind: 'synergy',
    name: 'A Way Out',
    explanation:
      'Pricing fuel or carbon hurts far less once people have transit or rebates to fall back on — the alternative absorbs the blow that would otherwise land on households.',
    condition: {
      kind: 'and',
      conditions: [
        { kind: 'activePolicies', anyTag: ['Fiscal'] },
        { kind: 'activePolicies', all: ['transit-expansion'] },
      ],
    },
    effect: { kind: 'reduceDisplacement', sector: 'society', factor: 0.45 },
  },

  // ── SYNERGY: build clean capacity before/with retiring dirty capacity ────
  {
    id: 'syn-replace-before-retire',
    kind: 'synergy',
    name: 'Replacement Ready',
    explanation:
      'Retiring coal stings far less when new clean capacity is already coming online to fill the gap — the grid never feels the hole.',
    condition: {
      kind: 'and',
      conditions: [
        { kind: 'activePolicies', all: ['coal-ban'] },
        { kind: 'activePolicies', anyTag: ['Tech'] },
      ],
    },
    effect: { kind: 'reduceDisplacement', sector: 'energy', factor: 0.4 },
  },

  // ── TRAP: ban coal with nothing to replace it ───────────────────────────
  {
    id: 'trap-ban-without-replacement',
    kind: 'trap',
    name: 'Lights Out',
    explanation:
      'Banning coal with no clean or firm capacity ready to take its place tears a hole in the grid — supply simply vanishes and energy pressure spikes.',
    condition: {
      kind: 'and',
      conditions: [
        { kind: 'activePolicies', all: ['coal-ban'] },
        {
          kind: 'activePolicies',
          none: ['renewables-buildout', 'nuclear-program', 'grid-modernization'],
        },
      ],
    },
    effect: { kind: 'pressureSpike', sector: 'energy', perTick: 0.004 },
  },

  // ── TRAP: rebates undercut the carbon price you're charging ──────────────
  {
    id: 'trap-rebate-undercuts-price',
    kind: 'trap',
    name: 'Paying Both Ways',
    explanation:
      'Handing back energy money while charging for carbon cancels the signal and drains the treasury twice over — the budget bleeds from both ends.',
    condition: {
      kind: 'activePolicies',
      all: ['carbon-tax', 'energy-rebate'],
    },
    effect: { kind: 'pressureSpike', sector: 'treasury', perTick: 0.003 },
  },

  // ── CASCADE: a weak economy drags stability down with it ─────────────────
  {
    id: 'cas-recession-unrest',
    kind: 'cascade',
    name: 'Recession Unrest',
    explanation:
      'When the economy sinks low enough, hardship turns to anger — joblessness and shortages erode public stability faster the longer they last.',
    condition: { kind: 'gaugeBelow', gauge: 'economy', value: 0.35 },
    effect: { kind: 'gaugeDrift', gauge: 'stability', perTick: -0.0012 },
  },

  // ── CASCADE: extreme heat compounds itself through failing systems ───────
  {
    id: 'cas-heat-feedback',
    kind: 'cascade',
    name: 'Runaway Warming',
    explanation:
      'Past a certain warmth the planet stops cooperating — thawing ground and dying forests release more carbon, and the heat climbs faster on its own.',
    condition: { kind: 'gaugeAbove', gauge: 'heat', value: 0.7 },
    effect: { kind: 'gaugeDrift', gauge: 'heat', perTick: 0.001 },
  },

  // ── CASCADE: an overstrained ecosystem starves agriculture ───────────────
  {
    id: 'cas-ecosystem-to-agriculture',
    kind: 'cascade',
    name: 'Failing Buffers',
    explanation:
      'A collapsing ecosystem can no longer pollinate, water and shelter the farms — once it breaks down, agricultural pressure climbs no matter what the fields try.',
    condition: { kind: 'sectorAbove', sector: 'ecosystem', value: 0.85 },
    effect: { kind: 'pressureSpike', sector: 'agriculture', perTick: 0.0025 },
  },
];
