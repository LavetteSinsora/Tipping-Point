import { useState } from 'react';
import { useGame } from '../engine';
import { cardById } from '../content';
import type { Tag } from '../engine/types';
import { useSelection } from './useSelection';
import './desk.css';

/**
 * The active policy slots (one per state.slots entry). An empty slot shows "+"
 * and is the drop/tap target for enacting a selected hand card. A filled slot
 * shows the card name + tags; tapping it removes the policy (returns to hand).
 *
 * Supports both the primary TAP-TO-PLACE flow (a card is selected in the hand,
 * tapping an empty slot enacts it) and HTML5 drag-and-drop as a bonus.
 */
export function Slots() {
  const slots = useGame((s) => s.slots);
  const enactPolicy = useGame((s) => s.enactPolicy);
  const removePolicy = useGame((s) => s.removePolicy);

  const selectedCardId = useSelection((s) => s.selectedCardId);
  const clear = useSelection((s) => s.clear);

  const [dragOver, setDragOver] = useState<number | null>(null);
  const [shakeSlot, setShakeSlot] = useState<number | null>(null);

  const tryEnact = (cardId: string, slotIndex: number) => {
    const ok = enactPolicy(cardId, slotIndex);
    if (ok) {
      clear();
    } else {
      setShakeSlot(slotIndex);
      window.setTimeout(() => setShakeSlot(null), 420);
    }
  };

  const onSlotTap = (slotIndex: number, filledCardId: string | null) => {
    if (filledCardId) {
      removePolicy(slotIndex);
      return;
    }
    if (selectedCardId) {
      tryEnact(selectedCardId, slotIndex);
    }
  };

  return (
    <section className="slots" aria-label="Active policy slots">
      {slots.map((cardId, i) => {
        const card = cardId ? cardById(cardId) : undefined;
        const filled = !!cardId;
        const isTarget = !filled && selectedCardId !== null;
        return (
          <button
            type="button"
            key={i}
            className={[
              'slot',
              filled ? 'slot--filled' : 'slot--empty',
              isTarget ? 'slot--target' : '',
              dragOver === i ? 'slot--dragover' : '',
              shakeSlot === i ? 'slot--shake' : '',
            ]
              .filter(Boolean)
              .join(' ')}
            onClick={() => onSlotTap(i, cardId)}
            onDragOver={(e) => {
              if (!filled) {
                e.preventDefault();
                setDragOver(i);
              }
            }}
            onDragLeave={() => setDragOver((d) => (d === i ? null : d))}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(null);
              const dropped = e.dataTransfer.getData('text/plain');
              if (dropped && !filled) tryEnact(dropped, i);
            }}
            aria-label={
              filled
                ? `Slot ${i + 1}: ${card?.name ?? cardId} — tap to remove`
                : isTarget
                  ? `Slot ${i + 1}: empty — tap to place selected policy`
                  : `Slot ${i + 1}: empty`
            }
          >
            {filled ? (
              <span className="slot-content">
                <span className="slot-name">{card?.name ?? cardId}</span>
                <span className="slot-tags">
                  {(card?.tags ?? []).map((t: Tag) => (
                    <span key={t} className="tag">{t}</span>
                  ))}
                </span>
                <span className="slot-remove-hint" aria-hidden="true">tap to remove</span>
              </span>
            ) : (
              <span className="slot-plus" aria-hidden="true">+</span>
            )}
          </button>
        );
      })}
    </section>
  );
}
