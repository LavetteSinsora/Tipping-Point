import { useGame } from '../engine';
import type { Urgency } from '../engine/types';
import { URGENCY_COLOR, URGENCY_ICON, worstUrgency } from './urgency';
import './desk.css';

/**
 * The resting stack. Deliberately sparse: a single card-back showing only the
 * count of unread / total and ONE urgency badge for the worst card on the
 * stack. Tapping opens the top (index 0) dispatch — which pauses the world.
 */
export function DispatchStack() {
  const stack = useGame((s) => s.dispatchStack);
  const openDispatch = useGame((s) => s.openDispatch);

  if (stack.length === 0) {
    return (
      <section className="stack stack--empty" aria-label="Dispatch stack">
        <p className="stack-quiet">All quiet at the desk</p>
      </section>
    );
  }

  const unread = stack.reduce((n, d) => (d.read ? n : n + 1), 0);
  const worst: Urgency = worstUrgency(stack.map((d) => d.urgency));
  const badge = URGENCY_COLOR[worst];

  // Open the newest UNREAD report (the stack is newest-first), so tapping
  // always advances to something new rather than re-opening the top card. Once
  // everything is read, fall back to the newest.
  const firstUnread = stack.findIndex((d) => !d.read);
  const openIndex = firstUnread >= 0 ? firstUnread : 0;

  return (
    <section className="stack" aria-label="Dispatch stack">
      <button
        type="button"
        className="stack-card"
        onClick={() => openDispatch(openIndex)}
        aria-label={`Open dispatches — ${unread} unread of ${stack.length}, worst urgency ${worst}`}
      >
        {/* layered card-backs for a tactile pile, capped at 3 */}
        <span className="stack-back stack-back-3" aria-hidden="true" />
        <span className="stack-back stack-back-2" aria-hidden="true" />
        <span className="stack-back stack-back-1" aria-hidden="true">
          <span
            className="stack-badge"
            style={{ background: badge }}
            aria-hidden="true"
          >
            {URGENCY_ICON[worst]}
          </span>
          <span className="stack-count">
            <span className="stack-count-unread">{unread}</span>
            <span className="stack-count-total">/ {stack.length}</span>
          </span>
          <span className="stack-label">dispatches</span>
        </span>
      </button>
    </section>
  );
}
