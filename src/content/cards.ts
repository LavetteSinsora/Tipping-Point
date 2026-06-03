/**
 * Policy cards — what the player drops into slots to govern the world.
 *
 * Each card RELIEVES pressure in one or two sectors and DISPLACES it into
 * one or two others. The displaced pressure lands LATER (displaceDelayTicks)
 * and elsewhere, surfacing as a tagged consequence dispatch. Magnitudes are
 * hidden; the player only ever reads the qualitative Does/Why lines.
 *
 * Design notes on the displacement map (learnable causality):
 *   Fuel Tax        → strains SOCIETY (transport-dependent households)
 *   Coal Ban        → strains ENERGY  (sudden supply gap)
 *   Carbon Tax      → strains SOCIETY + TREASURY rebate drag
 *   Renewables      → strains TREASURY now, relieves ENERGY + HEAT later
 *   Geoengineering  → strains ECOSYSTEM (the side effects)
 *   Welfare/Transit → relieve SOCIETY
 *   Adaptation      → relieve ECOSYSTEM / AGRICULTURE
 */
import type { PolicyCard } from '../engine/types';

export const CARDS: PolicyCard[] = [
  // ── Spec-mandated three (verbatim does/why) ──────────────────────────────
  {
    id: 'fuel-tax',
    name: 'Fuel Tax',
    tags: ['Fiscal', 'Energy'],
    cost: 0.1,
    does: 'Cuts emissions · strains households · unrest risk in car-dependent regions',
    why: 'Pricier fuel nudges people toward transit and lighter living — but anyone who has to drive just took a pay cut, and places with no transit alternative feel it hardest.',
    relieves: [
      { sector: 'energy', perTick: -0.004 },
      { sector: 'ecosystem', perTick: -0.0015 },
    ],
    displaces: [{ sector: 'society', perTick: 0.0035 }],
    gaugeEffects: [
      { gauge: 'heat', perTick: -0.0008 },
      { gauge: 'capital', perTick: 0.0006 },
    ],
    displaceDelayTicks: 45,
  },
  {
    id: 'renewables-buildout',
    name: 'Renewables Buildout',
    tags: ['Energy', 'Tech'],
    cost: 0.22,
    does: 'Cuts emissions (slowly) · strengthens energy over time · costly up front',
    why: 'Clean capacity takes years to come online, so emissions ease only gradually — and the bill lands now, straining the budget before the payoff arrives.',
    relieves: [
      { sector: 'energy', perTick: -0.005 },
      { sector: 'ecosystem', perTick: -0.001 },
    ],
    displaces: [{ sector: 'treasury', perTick: 0.0035 }],
    gaugeEffects: [
      { gauge: 'heat', perTick: -0.0015 },
      { gauge: 'economy', perTick: 0.0004 },
    ],
    displaceDelayTicks: 35,
  },
  {
    id: 'coal-ban',
    name: 'Coal Ban',
    tags: ['Regulation', 'Energy'],
    cost: 0.12,
    does: 'Sharp emissions drop · energy-shortfall risk · economy & stability exposed',
    why: "Pulling coal offline fast cuts emissions hard — but unless something's already there to replace that power, the lights and factories it fed go down with it.",
    relieves: [
      { sector: 'ecosystem', perTick: -0.003 },
      { sector: 'industry', perTick: -0.002 },
    ],
    displaces: [{ sector: 'energy', perTick: 0.005 }],
    gaugeEffects: [
      { gauge: 'heat', perTick: -0.002 },
      { gauge: 'economy', perTick: -0.0006 },
    ],
    displaceDelayTicks: 30,
  },

  // ── Fiscal / green-keynesian ─────────────────────────────────────────────
  {
    id: 'carbon-tax',
    name: 'Carbon Tax',
    tags: ['Fiscal', 'Regulation'],
    cost: 0.13,
    does: 'Broad emissions drop · raises revenue · prices ripple through to households',
    why: 'Charging for carbon makes the dirty option the expensive one across the whole economy — but the cost passes downstream into prices, and the rebates that soften it lean on the treasury.',
    relieves: [
      { sector: 'industry', perTick: -0.004 },
      { sector: 'ecosystem', perTick: -0.0015 },
    ],
    displaces: [
      { sector: 'society', perTick: 0.0025 },
      { sector: 'treasury', perTick: 0.0018 },
    ],
    gaugeEffects: [
      { gauge: 'heat', perTick: -0.0012 },
      { gauge: 'capital', perTick: 0.0008 },
    ],
    displaceDelayTicks: 50,
  },
  {
    id: 'green-stimulus',
    name: 'Green Stimulus',
    tags: ['Fiscal', 'Tech'],
    cost: 0.2,
    does: 'Strengthens industry & energy · creates jobs · spends down the treasury',
    why: 'Public money poured into clean projects props up output and employment at once — but it is borrowed against the future, and the bill compounds quietly in the treasury.',
    relieves: [
      { sector: 'industry', perTick: -0.004 },
      { sector: 'society', perTick: -0.002 },
    ],
    displaces: [{ sector: 'treasury', perTick: 0.0045 }],
    gaugeEffects: [
      { gauge: 'economy', perTick: 0.0012 },
      { gauge: 'stability', perTick: 0.0006 },
    ],
    displaceDelayTicks: 40,
  },
  {
    id: 'austerity',
    name: 'Austerity Budget',
    tags: ['Fiscal'],
    cost: 0.05,
    does: 'Repairs the treasury · squeezes society · stability exposed',
    why: 'Cutting spending refills the public purse fast — but every line item trimmed was someone’s livelihood, and the resentment builds long after the books balance.',
    relieves: [{ sector: 'treasury', perTick: -0.005 }],
    displaces: [{ sector: 'society', perTick: 0.004 }],
    gaugeEffects: [
      { gauge: 'capital', perTick: 0.0014 },
      { gauge: 'stability', perTick: -0.0008 },
    ],
    displaceDelayTicks: 55,
  },

  // ── Energy / tech / techno-optimist ──────────────────────────────────────
  {
    id: 'nuclear-program',
    name: 'Nuclear Program',
    tags: ['Energy', 'Tech'],
    cost: 0.24,
    does: 'Firms up energy · cuts emissions · slow to build, ecosystem questions linger',
    why: 'Reliable carbon-free power is the prize, but reactors take an age to stand up and the waste and water they demand keep the ecosystem on edge for years.',
    relieves: [
      { sector: 'energy', perTick: -0.006 },
      { sector: 'industry', perTick: -0.0015 },
    ],
    displaces: [{ sector: 'ecosystem', perTick: 0.002 }],
    gaugeEffects: [
      { gauge: 'heat', perTick: -0.0014 },
      { gauge: 'economy', perTick: 0.0006 },
    ],
    displaceDelayTicks: 90,
  },
  {
    id: 'grid-modernization',
    name: 'Grid Modernization',
    tags: ['Energy', 'Tech'],
    cost: 0.15,
    does: 'Strengthens energy · steadies supply · modest treasury draw',
    why: 'Smarter wires waste less and bend with demand, taking strain off the grid — the upgrades cost money now, but the relief is quick and durable.',
    relieves: [{ sector: 'energy', perTick: -0.0045 }],
    displaces: [{ sector: 'treasury', perTick: 0.0018 }],
    gaugeEffects: [
      { gauge: 'heat', perTick: -0.0005 },
      { gauge: 'stability', perTick: 0.0004 },
    ],
    displaceDelayTicks: 30,
  },
  {
    id: 'carbon-capture',
    name: 'Carbon Capture',
    tags: ['Tech', 'Industry'],
    cost: 0.21,
    does: 'Lets industry run cleaner · eases ecosystem · expensive and unproven at scale',
    why: 'Scrubbing emissions at the smokestack buys heavy industry breathing room without shutting it down — but the kit is costly and thirsty, and the treasury and grid both feel the weight.',
    relieves: [
      { sector: 'industry', perTick: -0.005 },
      { sector: 'ecosystem', perTick: -0.0015 },
    ],
    displaces: [
      { sector: 'treasury', perTick: 0.0025 },
      { sector: 'energy', perTick: 0.0015 },
    ],
    gaugeEffects: [{ gauge: 'heat', perTick: -0.001 }],
    displaceDelayTicks: 60,
  },
  {
    id: 'geoengineering',
    name: 'Stratospheric Veil',
    tags: ['Tech'],
    cost: 0.18,
    does: 'Cools the planet fast · gambles the ecosystem · a lever you cannot un-pull',
    why: 'Dimming the sun drops the temperature almost immediately and cheaply — but it tampers with rainfall and the living world in ways nobody can fully predict, and stopping is its own disaster.',
    relieves: [{ sector: 'society', perTick: -0.0015 }],
    displaces: [{ sector: 'ecosystem', perTick: 0.005 }],
    gaugeEffects: [
      { gauge: 'heat', perTick: -0.0018 },
      { gauge: 'stability', perTick: 0.0004 },
    ],
    displaceDelayTicks: 110,
  },

  // ── Regulation / degrowth ────────────────────────────────────────────────
  {
    id: 'emissions-cap',
    name: 'Hard Emissions Cap',
    tags: ['Regulation', 'Industry'],
    cost: 0.11,
    does: 'Forces industry to cut · eases ecosystem · output and the grid feel the bind',
    why: 'A legal ceiling on emissions cuts pollution whether industry likes it or not — but factories throttled back drag on output, and the squeeze shows up as economic strain.',
    relieves: [
      { sector: 'ecosystem', perTick: -0.004 },
      { sector: 'industry', perTick: -0.002 },
    ],
    displaces: [{ sector: 'energy', perTick: 0.003 }],
    gaugeEffects: [
      { gauge: 'heat', perTick: -0.0013 },
      { gauge: 'economy', perTick: -0.0007 },
    ],
    displaceDelayTicks: 45,
  },
  {
    id: 'degrowth-plan',
    name: 'Managed Degrowth',
    tags: ['Regulation', 'Welfare'],
    cost: 0.14,
    does: 'Eases ecosystem & heat sharply · deliberately shrinks the economy',
    why: 'Choosing to consume and produce less takes real pressure off the living world fast — but a smaller economy means smaller paychecks, and the public has to be persuaded the trade is worth it.',
    relieves: [
      { sector: 'ecosystem', perTick: -0.005 },
      { sector: 'industry', perTick: -0.003 },
    ],
    displaces: [{ sector: 'society', perTick: 0.003 }],
    gaugeEffects: [
      { gauge: 'heat', perTick: -0.0016 },
      { gauge: 'economy', perTick: -0.0014 },
    ],
    displaceDelayTicks: 50,
  },
  {
    id: 'plastics-ban',
    name: 'Single-Use Ban',
    tags: ['Regulation', 'Industry'],
    cost: 0.07,
    does: 'Relieves ecosystem · mild industry retooling cost',
    why: 'Banning throwaway goods cleans up the waste stream and lightens the load on coasts and soils — manufacturers grumble about retooling, but the disruption is modest.',
    relieves: [{ sector: 'ecosystem', perTick: -0.0035 }],
    displaces: [{ sector: 'industry', perTick: 0.0018 }],
    gaugeEffects: [{ gauge: 'heat', perTick: -0.0004 }],
    displaceDelayTicks: 40,
  },

  // ── Welfare / transit ────────────────────────────────────────────────────
  {
    id: 'transit-expansion',
    name: 'Transit Expansion',
    tags: ['Welfare', 'Energy'],
    cost: 0.16,
    does: 'Eases society & energy · gives drivers an alternative · costs to build',
    why: 'Trains and buses give car-dependent households a way out from under fuel costs, easing both unrest and the grid — but laying track and rolling stock is slow and not cheap.',
    relieves: [
      { sector: 'society', perTick: -0.004 },
      { sector: 'energy', perTick: -0.002 },
    ],
    displaces: [{ sector: 'treasury', perTick: 0.0025 }],
    gaugeEffects: [
      { gauge: 'heat', perTick: -0.0006 },
      { gauge: 'stability', perTick: 0.0006 },
    ],
    displaceDelayTicks: 35,
  },
  {
    id: 'energy-rebate',
    name: 'Household Energy Rebate',
    tags: ['Welfare', 'Fiscal'],
    cost: 0.09,
    does: 'Calms society fast · drains the treasury · emissions creep back up',
    why: 'Cash back on energy bills buys public goodwill almost overnight — but it makes burning cheap again, so the relief on the streets quietly becomes pressure in the budget and the air.',
    relieves: [{ sector: 'society', perTick: -0.005 }],
    displaces: [
      { sector: 'treasury', perTick: 0.003 },
      { sector: 'ecosystem', perTick: 0.0015 },
    ],
    gaugeEffects: [
      { gauge: 'stability', perTick: 0.001 },
      { gauge: 'heat', perTick: 0.0005 },
    ],
    displaceDelayTicks: 30,
  },
  {
    id: 'jobs-guarantee',
    name: 'Just Transition Fund',
    tags: ['Welfare', 'Fiscal'],
    cost: 0.17,
    does: 'Steadies society through change · cushions displaced workers · treasury cost',
    why: 'Retraining and income for workers left behind by the shift keeps unrest from boiling over when old industries close — the social peace is real, but it is bought on the public ledger.',
    relieves: [
      { sector: 'society', perTick: -0.0045 },
      { sector: 'industry', perTick: -0.0015 },
    ],
    displaces: [{ sector: 'treasury', perTick: 0.003 }],
    gaugeEffects: [{ gauge: 'stability', perTick: 0.0012 }],
    displaceDelayTicks: 40,
  },

  // ── Adaptation ───────────────────────────────────────────────────────────
  {
    id: 'sea-walls',
    name: 'Coastal Defenses',
    tags: ['Adaptation'],
    cost: 0.15,
    does: 'Shields ecosystem & society from the sea · does nothing for emissions · costly',
    why: 'Walls and surge barriers hold the rising water back from coasts and cities, buying time for the people and habitats behind them — but they treat the symptom, not the heat, and concrete is expensive.',
    relieves: [
      { sector: 'ecosystem', perTick: -0.003 },
      { sector: 'society', perTick: -0.002 },
    ],
    displaces: [{ sector: 'treasury', perTick: 0.0028 }],
    gaugeEffects: [{ gauge: 'stability', perTick: 0.0006 }],
    displaceDelayTicks: 45,
  },
  {
    id: 'drought-crops',
    name: 'Resilient Crops',
    tags: ['Adaptation', 'Agriculture'],
    cost: 0.12,
    does: 'Hardens agriculture against heat & drought · steadies food supply',
    why: 'Hardier seed and smarter irrigation keep the harvests coming as the weather turns hostile, taking pressure off farms and pantries — the rollout costs, but food on shelves keeps the peace.',
    relieves: [
      { sector: 'agriculture', perTick: -0.005 },
      { sector: 'society', perTick: -0.0015 },
    ],
    displaces: [{ sector: 'treasury', perTick: 0.002 }],
    gaugeEffects: [{ gauge: 'stability', perTick: 0.0006 }],
    displaceDelayTicks: 40,
  },
  {
    id: 'reforestation',
    name: 'Reforestation Drive',
    tags: ['Adaptation', 'Agriculture'],
    cost: 0.1,
    does: 'Heals ecosystem · gently cools · competes with farmland',
    why: 'New forest pulls carbon down and restores the living buffers, easing the ecosystem over time — but trees take land and years, and farmers feel the pinch where fields become woods.',
    relieves: [{ sector: 'ecosystem', perTick: -0.0045 }],
    displaces: [{ sector: 'agriculture', perTick: 0.0018 }],
    gaugeEffects: [{ gauge: 'heat', perTick: -0.0009 }],
    displaceDelayTicks: 80,
  },
  {
    id: 'water-rationing',
    name: 'Water Rationing',
    tags: ['Regulation', 'Agriculture'],
    cost: 0.06,
    does: 'Relieves agriculture & ecosystem under drought · society chafes at the limits',
    why: 'Capping water use stretches a shrinking supply across farms and rivers when the rains fail — but households and growers resent the rules, and the grumbling lands on society later.',
    relieves: [
      { sector: 'agriculture', perTick: -0.004 },
      { sector: 'ecosystem', perTick: -0.002 },
    ],
    displaces: [{ sector: 'society', perTick: 0.0025 }],
    gaugeEffects: [{ gauge: 'stability', perTick: -0.0004 }],
    displaceDelayTicks: 45,
  },
];
