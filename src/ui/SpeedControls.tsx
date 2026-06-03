import { useGame } from '../engine';
import type { Speed } from '../engine/types';
import './desk.css';

/**
 * ⏸ ▶ ▶▶ controls. Whenever a dispatch is open the world is paused for reading,
 * so the controls are disabled and show the "paused · reading" note. The chosen
 * speed stays highlighted even while explicitly paused, so it's clear which
 * speed play will resume at (resume = togglePause, which leaves speed intact).
 */
const SPEEDS: { value: Speed; glyph: string; label: string }[] = [
  { value: 1, glyph: '▶', label: 'Normal speed' },
  { value: 2, glyph: '▶▶', label: 'Fast speed' },
];

export function SpeedControls() {
  const paused = useGame((s) => s.paused);
  const speed = useGame((s) => s.speed);
  const readingOpen = useGame((s) => s.openDispatchIndex !== null);
  const togglePause = useGame((s) => s.togglePause);
  const setSpeed = useGame((s) => s.setSpeed);
  const skipToEnd = useGame((s) => s.skipToEnd);

  const effectivePaused = paused || readingOpen;

  return (
    <footer className="speed" aria-label="Time controls">
      <button
        type="button"
        className={['speed-btn', 'speed-pause', effectivePaused ? 'is-active' : ''].filter(Boolean).join(' ')}
        onClick={togglePause}
        disabled={readingOpen}
        aria-pressed={effectivePaused}
        aria-label={effectivePaused ? 'Paused' : 'Pause'}
      >
        ⏸
      </button>
      {SPEEDS.map((s) => (
        <button
          type="button"
          key={s.value}
          className={['speed-btn', !readingOpen && speed === s.value ? 'is-active' : ''].filter(Boolean).join(' ')}
          onClick={() => setSpeed(s.value)}
          disabled={readingOpen}
          aria-pressed={speed === s.value}
          aria-label={s.label}
        >
          {s.glyph}
        </button>
      ))}
      <button
        type="button"
        className="speed-btn speed-skip"
        onClick={skipToEnd}
        disabled={readingOpen}
        title="Let it play out — fast-forward to the outcome with no further action"
        aria-label="Skip to outcome — let it play out with no further action"
      >
        ⏭
      </button>
      <span
        className={[
          'time-status',
          readingOpen ? 'time-status--reading' : effectivePaused ? 'time-status--paused' : 'time-status--live',
        ].join(' ')}
        aria-live="polite"
      >
        <span className="time-dot" aria-hidden="true" />
        {readingOpen ? 'Reading' : paused ? 'Paused' : `Live ×${speed}`}
      </span>
    </footer>
  );
}
