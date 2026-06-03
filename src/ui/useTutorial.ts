import { create } from 'zustand';

/**
 * UI-only state for the first-run coach overlay. Persists a "seen" flag in
 * localStorage so it only auto-shows once; the desk's "?" button replays it.
 */
const SEEN_KEY = 'tp-tutorial-seen-v2';

export const TUTORIAL_STEP_COUNT = 4;

function readSeen(): boolean {
  try {
    return localStorage.getItem(SEEN_KEY) === '1';
  } catch {
    return false;
  }
}
function writeSeen(): void {
  try {
    localStorage.setItem(SEEN_KEY, '1');
  } catch {
    /* private mode / storage disabled — ignore */
  }
}

interface TutorialState {
  open: boolean;
  step: number;
  hasSeen: boolean;
  start: () => void;
  next: () => void;
  prev: () => void;
  close: () => void;
}

export const useTutorial = create<TutorialState>((set, get) => ({
  open: false,
  step: 0,
  hasSeen: readSeen(),
  start: () => set({ open: true, step: 0 }),
  next: () => {
    const { step } = get();
    if (step >= TUTORIAL_STEP_COUNT - 1) {
      writeSeen();
      set({ open: false, hasSeen: true });
    } else {
      set({ step: step + 1 });
    }
  },
  prev: () => set((s) => ({ step: Math.max(0, s.step - 1) })),
  close: () => {
    writeSeen();
    set({ open: false, hasSeen: true });
  },
}));
