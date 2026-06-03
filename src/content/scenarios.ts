/**
 * Scenarios — starting pressures and vulnerabilities. MVP ships ONE.
 *
 * Industrial Superpower: a high-output economy welded to fossil fuels. Industry
 * and Energy start elevated; the treasury is comfortable and the public is
 * (for now) patient. The opening hand offers every archetype a viable first
 * move — but every move displaces pressure somewhere.
 */
import type { Scenario } from '../engine/types';

export const SCENARIOS: Scenario[] = [
  {
    id: 'industrial-superpower',
    name: 'Industrial Superpower',
    description:
      'A high-output economy with deep fossil dependence. The factories hum, the grid runs hot, and the bill for it all is coming due.',
    seed: 1337,
    startingPressure: {
      energy: 0.4,
      industry: 0.42,
      agriculture: 0.2,
      society: 0.22,
      ecosystem: 0.3,
      treasury: 0.18,
    },
    startingGauges: {
      heat: 0.28,
      economy: 0.7,
      stability: 0.65,
      capital: 0.6,
    },
    // A compact opening hand (5). The rest of the deck is dealt in over time as
    // the toolkit grows. This set still supports both teaching synergies:
    // Coal Ban + Grid Modernization/Renewables ("Replacement Ready"), and
    // Transit Expansion before Carbon Tax ("A Way Out").
    startingHand: [
      'coal-ban',
      'renewables-buildout',
      'carbon-tax',
      'transit-expansion',
      'grid-modernization',
    ],
    slotCount: 3,
    emissionIntervalTicks: 24,
  },
];
