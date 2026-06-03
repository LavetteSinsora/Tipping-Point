/**
 * Sector definitions — the six pressure-holding nodes of the world.
 * Pressure is hidden; a sector emits a dispatch when it crosses its threshold.
 * Thresholds vary slightly; ecosystem/agriculture carry a higher baseline
 * climate creep because the warming world bites them first.
 */
import type { SectorDef } from '../engine/types';

export const SECTORS: SectorDef[] = [
  {
    id: 'energy',
    name: 'Energy',
    description: 'The grid that keeps the lights on and the furnaces lit.',
    threshold: 0.78,
    baselineRise: 0.0009,
  },
  {
    id: 'industry',
    name: 'Industry',
    description: 'Factories, freight and the machinery of production.',
    threshold: 0.8,
    baselineRise: 0.001,
  },
  {
    id: 'agriculture',
    name: 'Agriculture',
    description: 'Fields, herds and the supply lines that feed everyone.',
    threshold: 0.72,
    baselineRise: 0.0014,
  },
  {
    id: 'society',
    name: 'Society',
    description: 'Households, the workforce and public patience.',
    threshold: 0.75,
    baselineRise: 0.0011,
  },
  {
    id: 'ecosystem',
    name: 'Ecosystem',
    description: 'Forests, coasts and the living buffers that absorb our excess.',
    threshold: 0.7,
    baselineRise: 0.0015,
  },
  {
    id: 'treasury',
    name: 'Treasury',
    description: 'The public purse — what every promise is ultimately drawn from.',
    threshold: 0.82,
    baselineRise: 0.0008,
  },
];
