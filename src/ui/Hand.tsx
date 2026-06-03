import { useState } from 'react';
import { useGame } from '../engine';
import { cardById } from '../content';
import type { PolicyCard, Tag } from '../engine/types';
import { useSelection } from './useSelection';
import './desk.css';

/**
 * Capital and PolicyCard.cost are both on the normalised 0..1 scale — the store
 * spends `capital.value -= cost`. We render the cost as pips for a no-numbers
 * feel (each pip ≈ COST_PER_PIP of capital) and gate affordability on the SAME
 * comparison the engine uses (cost <= current capital). No card is free.
 */
const COST_PER_PIP = 0.05;

function CostPips({ cost }: { cost: number }) {
  const pips = Math.max(1, Math.round(cost / COST_PER_PIP));
  return (
    <span className="cost" aria-label={`Costs ${pips} capital`}>
      {Array.from({ length: pips }).map((_, i) => (
        <span key={i} className="cost-pip" aria-hidden="true">◉</span>
      ))}
    </span>
  );
}

function HandCard({
  card,
  handIndex,
  affordable,
}: {
  card: PolicyCard;
  handIndex: number;
  affordable: boolean;
}) {
  const select = useSelection((s) => s.select);
  const selectedHandIndex = useSelection((s) => s.selectedHandIndex);
  const [whyOpen, setWhyOpen] = useState(false);
  const selected = selectedHandIndex === handIndex;

  return (
    <article
      className={[
        'hand-card',
        selected ? 'hand-card--selected' : '',
        affordable ? '' : 'hand-card--unaffordable',
      ]
        .filter(Boolean)
        .join(' ')}
      draggable={affordable}
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', card.id);
        e.dataTransfer.effectAllowed = 'move';
      }}
    >
      <button
        type="button"
        className="hand-card-select"
        disabled={!affordable}
        aria-pressed={selected}
        onClick={() => select(card.id, handIndex)}
        aria-label={`${card.name}${selected ? ' (selected)' : ''}${affordable ? '' : ' — not enough capital'}`}
      >
        <span className="hand-card-head">
          <span className="hand-card-name">{card.name}</span>
          <CostPips cost={card.cost} />
        </span>
        <span className="hand-card-tags">
          {card.tags.map((t: Tag) => (
            <span key={t} className="tag">{t}</span>
          ))}
        </span>
        <span className="hand-card-does">{card.does}</span>
      </button>

      <button
        type="button"
        className="hand-card-why-toggle"
        aria-expanded={whyOpen}
        onClick={() => setWhyOpen((v) => !v)}
      >
        {whyOpen ? 'Why ▾' : 'Why ▸'}
      </button>
      {whyOpen && <p className="hand-card-why">{card.why}</p>}
    </article>
  );
}

export function Hand() {
  const hand = useGame((s) => s.hand);
  const capital = useGame((s) => s.gauges.capital?.value ?? 0);

  return (
    <section className="hand" aria-label="Policy hand">
      {hand.length === 0 && <p className="hand-empty">No policies in hand.</p>}
      {hand.map((cardId, i) => {
        const card = cardById(cardId);
        if (!card) return null;
        const affordable = card.cost <= capital + 1e-6;
        return (
          <HandCard key={`${cardId}-${i}`} card={card} handIndex={i} affordable={affordable} />
        );
      })}
    </section>
  );
}
