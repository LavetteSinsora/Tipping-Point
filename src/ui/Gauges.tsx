import { useGame } from '../engine';
import { GAUGE_DEFS } from '../content';
import type { GaugeDef, GaugeId, GaugeState, Trend } from '../engine/types';
import './desk.css';

const TREND_GLYPH: Record<Trend, string> = {
  rising: '▲',
  falling: '▼',
  steady: '–',
};

/**
 * Map a gauge's hidden 0..1 value to an urgency colour.
 * - Heat (loseAt 'high'): cool → hot as value rises.
 * - Economy / Stability (loseAt 'low'): green → amber → red as value falls.
 * - Capital (loseAt 'none'): neutral resource hue, brighter when full.
 */
function gaugeColor(def: GaugeDef, value: number): string {
  const v = Math.max(0, Math.min(1, value));
  if (def.loseAt === 'high') {
    // cool (calm) → hot (danger)
    if (v < 0.4) return '#3fa7d6';
    if (v < 0.65) return '#e8c547';
    if (v < 0.85) return '#e8853f';
    return '#e2503f';
  }
  if (def.loseAt === 'low') {
    // low value is dangerous
    if (v > 0.6) return '#4fb477';
    if (v > 0.4) return '#e8c547';
    if (v > 0.2) return '#e8853f';
    return '#e2503f';
  }
  // resource (capital)
  return v > 0.15 ? '#8a7fd6' : '#6a6480';
}

function Dial({ def, gauge }: { def: GaugeDef; gauge: GaugeState }) {
  const value = Math.max(0, Math.min(1, gauge.value));
  const color = gaugeColor(def, value);
  // SVG ring: circumference fill by value. No numerals anywhere.
  const R = 16;
  const C = 2 * Math.PI * R;
  const dash = `${value * C} ${C}`;
  return (
    <div className="gauge" aria-label={`${def.name} ${gauge.trend}`}>
      <svg className="gauge-dial" viewBox="0 0 40 40" role="img" aria-hidden="true">
        <circle cx="20" cy="20" r={R} className="gauge-track" />
        <circle
          cx="20"
          cy="20"
          r={R}
          className="gauge-fill"
          stroke={color}
          strokeDasharray={dash}
          transform="rotate(-90 20 20)"
        />
        <text x="20" y="24" className="gauge-trend" fill={color}>
          {TREND_GLYPH[gauge.trend]}
        </text>
      </svg>
      <span className="gauge-name">{def.name}</span>
    </div>
  );
}

export function Gauges() {
  const gauges = useGame((s) => s.gauges);
  return (
    <header className="gauges" aria-label="Survival gauges">
      {GAUGE_DEFS.map((def: GaugeDef) => {
        const id: GaugeId = def.id;
        const gauge = gauges[id];
        if (!gauge) return null;
        return <Dial key={id} def={def} gauge={gauge} />;
      })}
    </header>
  );
}
