import type { CauseLink } from '../engine/types';
import './desk.css';

/**
 * Vertical trace: dispatch → cause → displaced pressure → landing sector.
 * Text-based. Renders the open dispatch's causeChain as a chain of links with
 * connectors. The world stays paused while this is shown (the reader keeps it
 * open inline).
 */
export function TraceView({ chain }: { chain: CauseLink[] }) {
  if (!chain || chain.length === 0) {
    return (
      <div className="trace trace--empty">
        <p>No traceable cause — this surfaced from the world itself.</p>
      </div>
    );
  }
  return (
    <ol className="trace" aria-label="Cause trace">
      <li className="trace-caption" aria-hidden="true">The chain that led here:</li>
      {chain.map((link: CauseLink, i) => (
        <li key={i} className="trace-link">
          {i > 0 && <span className="trace-connector" aria-hidden="true">↓</span>}
          <div className="trace-node">
            <span className="trace-label">{link.label}</span>
            <span className="trace-detail">{link.detail}</span>
          </div>
        </li>
      ))}
    </ol>
  );
}
