import { useTutorial, TUTORIAL_STEP_COUNT } from './useTutorial';
import './desk.css';

/**
 * First-run coach overlay (spec onboarding). Four skippable steps, each anchored
 * near the area of the desk it describes. Pure presentation — reads/writes only
 * the UI-only useTutorial store; no engine state is touched.
 */
interface Step {
  title: string;
  body: string;
  anchor: 'top' | 'center' | 'bottom';
  arrow: string;
}

const STEPS: Step[] = [
  {
    anchor: 'top',
    arrow: '↑',
    title: 'Your gauges',
    body: 'Heat is the doom clock — keep it down. Don’t let Economy or Stability bottom out.',
  },
  {
    anchor: 'center',
    arrow: '•',
    title: 'Read the news',
    body: 'Tap the stack to read incoming dispatches. Opening one pauses time.',
  },
  {
    anchor: 'bottom',
    arrow: '↓',
    title: 'Act with your hand',
    body: 'To govern, tap a policy, then tap a slot.',
  },
  {
    anchor: 'bottom',
    arrow: '↓',
    title: 'Every fix has a cost',
    body: 'Each policy eases one sector and strains another — it comes back later as a crisis, tagged with its cause.',
  },
];

export function Tutorial() {
  const open = useTutorial((s) => s.open);
  const step = useTutorial((s) => s.step);
  const next = useTutorial((s) => s.next);
  const prev = useTutorial((s) => s.prev);
  const close = useTutorial((s) => s.close);

  if (!open) return null;
  const s = STEPS[Math.min(step, STEPS.length - 1)];
  const last = step >= TUTORIAL_STEP_COUNT - 1;

  return (
    <div className="tutorial-overlay" role="dialog" aria-modal="true" aria-label="How to play">
      <div className={`tutorial-card tutorial-card--${s.anchor}`}>
        <span className="tutorial-eyebrow">
          How to play · {step + 1} / {TUTORIAL_STEP_COUNT}
        </span>
        <h2 className="tutorial-title">
          <span className="tutorial-arrow" aria-hidden="true">{s.arrow}</span> {s.title}
        </h2>
        <p className="tutorial-body">{s.body}</p>

        <div className="tutorial-dots" aria-hidden="true">
          {Array.from({ length: TUTORIAL_STEP_COUNT }).map((_, i) => (
            <span key={i} className={['tutorial-dot', i === step ? 'is-active' : ''].join(' ')} />
          ))}
        </div>

        <div className="tutorial-buttons">
          <button type="button" className="tutorial-skip" onClick={close}>
            Skip
          </button>
          <span className="tutorial-spacer" />
          {step > 0 && (
            <button type="button" className="tutorial-btn" onClick={prev}>
              Back
            </button>
          )}
          <button type="button" className="tutorial-btn tutorial-btn--primary" onClick={next}>
            {last ? 'Got it' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  );
}
