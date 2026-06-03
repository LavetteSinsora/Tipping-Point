import { create } from 'zustand';

/**
 * UI-only selection state for the tap-to-place flow. Tapping a hand card sets
 * `selectedCardId` and `selectedHandIndex`; tapping an empty slot consumes it.
 * This is deliberately separate from the engine GameStore — it holds no game
 * state, just transient UI intent.
 */
interface SelectionState {
  selectedCardId: string | null;
  /** Position in the hand of the selected card (hands can hold duplicates). */
  selectedHandIndex: number | null;
  select: (cardId: string, handIndex: number) => void;
  clear: () => void;
}

export const useSelection = create<SelectionState>((set) => ({
  selectedCardId: null,
  selectedHandIndex: null,
  select: (cardId, handIndex) =>
    set((s) =>
      s.selectedHandIndex === handIndex
        ? { selectedCardId: null, selectedHandIndex: null } // toggle off
        : { selectedCardId: cardId, selectedHandIndex: handIndex },
    ),
  clear: () => set({ selectedCardId: null, selectedHandIndex: null }),
}));
