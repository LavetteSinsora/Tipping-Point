import { useCallback, useEffect, useRef, useState } from 'react';
import { useGame } from '../engine';
import { sectorById } from '../content';
import { URGENCY_COLOR, URGENCY_ICON } from './urgency';
import { TraceView } from './TraceView';
import './desk.css';

/**
 * Fullscreen, READ-ONLY dispatch reader. Shown whenever openDispatchIndex !==
 * null (the engine pauses the world while it is open). There are deliberately
 * NO policy-changing buttons here — to act, the player closes and goes to the
 * hand/slots.
 *
 * Navigation: on-screen ‹ › and touch swipe left/right call swipeDispatch.
 * Swipe-down, ✕, or Escape close. Arrow keys ←/→ also swipe.
 */
const SWIPE_THRESHOLD = 48;

export function DispatchReader() {
  const index = useGame((s) => s.openDispatchIndex);
  const stack = useGame((s) => s.dispatchStack);
  const closeDispatch = useGame((s) => s.closeDispatch);
  const swipeDispatch = useGame((s) => s.swipeDispatch);
  const markReadAndAdvance = useGame((s) => s.markReadAndAdvance);
  const unreadLeft = useGame((s) => s.dispatchStack.reduce((n, d) => (d.read ? n : n + 1), 0));

  const [showTrace, setShowTrace] = useState(false);
  const overlayRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  const open = index !== null;
  const dispatch = open && index! >= 0 && index! < stack.length ? stack[index!] : undefined;

  // Reset the trace whenever we move to a different dispatch.
  const uid = dispatch?.uid;
  useEffect(() => {
    setShowTrace(false);
  }, [uid]);

  // Keyboard: Escape closes, ←/→ swipe. Bound only while open.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeDispatch();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        swipeDispatch(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        swipeDispatch(1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, closeDispatch, swipeDispatch]);

  // Move focus to the close button when the reader opens (focus trap entry).
  useEffect(() => {
    if (open) closeBtnRef.current?.focus();
  }, [open]);

  // Reasonable focus trap: keep Tab within the overlay.
  const onKeyDownTrap = useCallback((e: React.KeyboardEvent) => {
    if (e.key !== 'Tab') return;
    const root = overlayRef.current;
    if (!root) return;
    const focusables = root.querySelectorAll<HTMLElement>(
      'button, [href], input, [tabindex]:not([tabindex="-1"])',
    );
    if (focusables.length === 0) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }, []);

  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    touchStart.current = { x: t.clientX, y: t.clientY };
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > SWIPE_THRESHOLD) {
      // swipe left → next, swipe right → previous
      swipeDispatch(dx < 0 ? 1 : -1);
    } else if (dy > SWIPE_THRESHOLD && dy > Math.abs(dx)) {
      // swipe down → close
      closeDispatch();
    }
  };

  if (!open || !dispatch) return null;

  const sector = sectorById(dispatch.sector);
  const sectorName = sector ? sector.name : dispatch.sector;
  const accent = URGENCY_COLOR[dispatch.urgency];
  const hasTrace = !!dispatch.causeChain && dispatch.causeChain.length > 0;

  return (
    <div
      className="reader-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={`Dispatch: ${dispatch.headline}`}
      ref={overlayRef}
      onKeyDown={onKeyDownTrap}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <div className="reader" style={{ borderTopColor: accent }}>
        <div className="reader-top">
          <button
            type="button"
            className="reader-close"
            onClick={closeDispatch}
            ref={closeBtnRef}
            aria-label="Close dispatch"
          >
            ✕
          </button>
          <span className="reader-position" aria-label={`Dispatch ${index! + 1} of ${stack.length}`}>
            {index! + 1} / {stack.length}
          </span>
          <span
            className="reader-urgency"
            style={{ color: accent }}
            aria-label={`Urgency ${dispatch.urgency}`}
          >
            {URGENCY_ICON[dispatch.urgency]}
          </span>
        </div>

        <div className="reader-body-scroll">
          <h1 className="reader-headline">{dispatch.headline}</h1>
          <p className="reader-meta">
            {sectorName} · <span style={{ color: accent }}>{dispatch.urgency}</span>
          </p>
          <p className="reader-body">{dispatch.body}</p>

          {dispatch.causeName && (
            <div className="reader-cause">
              <span className="reader-cause-tag">⟵ caused by {dispatch.causeName}</span>
              {hasTrace && (
                <button
                  type="button"
                  className="reader-trace-toggle"
                  onClick={() => setShowTrace((v) => !v)}
                  aria-expanded={showTrace}
                >
                  {showTrace ? '[trace ▾]' : '[trace ▸]'}
                </button>
              )}
            </div>
          )}

          {showTrace && hasTrace && <TraceView chain={dispatch.causeChain!} />}
        </div>

        <div className="reader-action">
          <button
            type="button"
            className="reader-done"
            onClick={markReadAndAdvance}
            aria-label={
              unreadLeft > 1
                ? `Mark read and go to next unread (${unreadLeft - 1} more)`
                : 'Mark read and close'
            }
          >
            {unreadLeft > 1 ? `✓ Read · next unread (${unreadLeft - 1})` : '✓ Read · done'}
          </button>
        </div>

        <div className="reader-nav">
          <button
            type="button"
            className="reader-arrow"
            onClick={() => swipeDispatch(-1)}
            aria-label="Previous dispatch"
          >
            ‹
          </button>
          <span className="reader-hint" aria-hidden="true">swipe to browse · world paused</span>
          <button
            type="button"
            className="reader-arrow"
            onClick={() => swipeDispatch(1)}
            aria-label="Next dispatch"
          >
            ›
          </button>
        </div>
      </div>
    </div>
  );
}
