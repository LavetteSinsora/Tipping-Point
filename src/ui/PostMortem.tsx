import { useGame, buildPostMortem } from '../engine';
import type { GameState } from '../engine/types';
import './desk.css';

/**
 * End-of-run recap (spec §7.3). Shown when the run has ended (won/lost). Reads
 * the structured PostMortem from the engine and lays it out as: verdict +
 * summary, headline stats, "What you did" (your policy moves), "What unfolded"
 * (the world's decisive events), and a collapsible full timeline.
 */
function Section({ title, items, empty }: { title: string; items: string[]; empty: string }) {
  return (
    <section className="pm-section">
      <h2 className="pm-section-title">{title}</h2>
      {items.length === 0 ? (
        <p className="pm-empty">{empty}</p>
      ) : (
        <ol className="pm-list">
          {items.map((line, i) => (
            <li key={i} className="pm-list-item">
              {line}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export function PostMortem() {
  const status = useGame((s) => s.status);
  if (status !== 'lost' && status !== 'won') return null;

  const state = useGame.getState() as GameState;
  const pm = buildPostMortem(state);

  return (
    <div className="postmortem-overlay" role="dialog" aria-modal="true" aria-label="Post-mortem">
      <div className={['postmortem', pm.won ? 'postmortem--won' : 'postmortem--lost'].join(' ')}>
        <p className="pm-verdict">{pm.won ? 'Stabilised' : 'Game over'}</p>
        <h1 className="postmortem-title">{pm.title}</h1>
        <p className="postmortem-summary">{pm.summary}</p>

        <div className="pm-stats">
          {pm.stats.map((s) => (
            <div key={s.label} className="pm-stat">
              <span className="pm-stat-value">{s.value}</span>
              <span className="pm-stat-label">{s.label}</span>
            </div>
          ))}
        </div>

        <Section
          title="What you did"
          items={pm.policies}
          empty="You enacted nothing — government by inaction."
        />
        <Section
          title="What unfolded"
          items={pm.events}
          empty="A quiet tenure — few shocks reached the desk."
        />

        {pm.timeline.length > 0 && (
          <details className="pm-details">
            <summary className="pm-details-summary">Full timeline</summary>
            <ol className="pm-list">
              {pm.timeline.map((line, i) => (
                <li key={i} className="pm-list-item">
                  {line}
                </li>
              ))}
            </ol>
          </details>
        )}

        <button
          type="button"
          className="postmortem-new"
          onClick={() => useGame.getState().newGame()}
        >
          New government
        </button>
      </div>
    </div>
  );
}
