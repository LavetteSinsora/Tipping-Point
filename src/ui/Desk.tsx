import { useEffect } from 'react';
import { useGame } from '../engine';
import { Gauges } from './Gauges';
import { DispatchStack } from './DispatchStack';
import { Slots } from './Slots';
import { Hand } from './Hand';
import { SpeedControls } from './SpeedControls';
import { DispatchReader } from './DispatchReader';
import { PostMortem } from './PostMortem';
import { useGameLoop } from './useGameLoop';
import { Tutorial } from './Tutorial';
import { useTutorial } from './useTutorial';
import './desk.css';

/**
 * Spacebar = pause / resume. Ignored while a dispatch is open (the world is
 * already paused for reading, and the reader owns the keyboard there) and once
 * the run has ended. Skipped when focus is on an interactive control so Space
 * still activates a focused button normally.
 */
function useSpacebarPause(): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' && e.key !== ' ') return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'BUTTON' || t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) {
        return;
      }
      const s = useGame.getState();
      if (s.openDispatchIndex !== null || s.status !== 'playing') return;
      e.preventDefault();
      s.togglePause();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

/**
 * The Desk — top-level composition of the policymaker's desk (spec §7.1).
 *
 * DOM order, top → bottom: gauges, the central dispatch stack (the calm of the
 * resting desk), the active policy slots, the hand, and the speed controls.
 * DispatchReader and PostMortem are always mounted; each self-hides via the
 * store (the reader unless a dispatch is open, the post-mortem unless the run
 * has ended), so we never wrap them in our own conditionals.
 *
 * All game logic lives in the engine store — the Desk only arranges the pieces
 * and mounts the real-time loop.
 */
export function Desk() {
  useGameLoop();
  useSpacebarPause();

  const paused = useGame((s) => s.paused);
  const reading = useGame((s) => s.openDispatchIndex !== null);
  const status = useGame((s) => s.status);
  const startTutorial = useTutorial((s) => s.start);
  // Explicit pause only (reading shows its own treatment in the reader).
  const showPausedVeil = paused && !reading && status === 'playing';

  // Auto-show the coach overlay on the very first visit.
  useEffect(() => {
    if (!useTutorial.getState().hasSeen) useTutorial.getState().start();
  }, []);

  return (
    <main className={['desk', showPausedVeil ? 'desk--paused' : ''].filter(Boolean).join(' ')}>
      <button
        type="button"
        className="help-btn"
        onClick={startTutorial}
        aria-label="How to play"
        title="How to play"
      >
        ?
      </button>
      <Gauges />
      <div className="desk-center">
        <DispatchStack />
        <Slots />
        <Hand />
      </div>
      <SpeedControls />

      {showPausedVeil && (
        <div className="paused-veil" aria-hidden="true">
          <span className="paused-veil-text">⏸ Paused</span>
          <span className="paused-veil-hint">press Space or tap ▶ to resume</span>
        </div>
      )}

      <DispatchReader />
      <PostMortem />
      <Tutorial />
    </main>
  );
}
