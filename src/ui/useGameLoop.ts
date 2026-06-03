import { useEffect } from 'react';
import { useGame } from '../engine';
import { useTutorial } from './useTutorial';

/**
 * Real-time loop. Runs requestAnimationFrame, computes deltaSeconds between
 * frames and calls the store's tick(delta) unconditionally — the engine's tick
 * early-returns when paused or ended, so we never branch on game state here.
 *
 * We read tick via useGame.getState() inside the rAF callback (not as a
 * subscribed selector) so the loop itself never re-renders the component that
 * mounts it.
 */
export function useGameLoop(): void {
  useEffect(() => {
    let rafId = 0;
    let lastTs: number | null = null;

    const frame = (ts: number) => {
      if (lastTs === null) {
        lastTs = ts;
      }
      const deltaSeconds = (ts - lastTs) / 1000;
      lastTs = ts;
      // Clamp pathological deltas (tab was backgrounded, debugger paused, etc.)
      const delta = deltaSeconds > 0.25 ? 0.25 : deltaSeconds;
      // Freeze time while the tutorial overlay is open (onboarding pause).
      if (delta > 0 && !useTutorial.getState().open) {
        // Scale real time by the current speed multiplier — the engine's tick
        // expects deltaSeconds already scaled by speed. (Pause is handled inside
        // advance(), which early-returns while paused / ended.)
        const { speed, advance } = useGame.getState();
        advance(delta * speed);
      }
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
    };
  }, []);
}
