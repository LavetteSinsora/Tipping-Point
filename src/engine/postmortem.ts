/**
 * Post-mortem builder (spec §7.3).
 *
 * Reads `state.log` and produces a structured recap of the run: a verdict +
 * summary, headline stats, WHAT YOU DID (your policy moves), WHAT UNFOLDED (the
 * world's decisive events — tipping points, the consequences you triggered, and
 * the traps/synergies that fired), and a full chronological timeline.
 */
import type { GameEvent, GameState } from './types';

/** Seconds of real time per game tick (mirror of tick.ts TICK_SECONDS). */
const SECONDS_PER_TICK = 0.5;

export interface PostMortemStat {
  label: string;
  value: string;
}

export interface PostMortem {
  title: string;
  won: boolean;
  ended: boolean;
  /** One-to-two sentence narrative verdict. */
  summary: string;
  stats: PostMortemStat[];
  /** Chronological policy moves: "0:14 · Enacted Coal Ban". */
  policies: string[];
  /** The world's decisive events (tippings, caused dispatches, interactions). */
  events: string[];
  /** Full decisive timeline (everything that mattered), chronological. */
  timeline: string[];
}

function clock(tick: number): string {
  const s = Math.max(0, Math.round(tick * SECONDS_PER_TICK));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${mm}:${String(ss).padStart(2, '0')}`;
}

function describe(e: GameEvent): string {
  switch (e.kind) {
    case 'enact':
      return `Enacted "${e.label}"${e.detail ? ` — ${e.detail}` : ''}`;
    case 'remove':
      return `Stood down "${e.label}"`;
    case 'tipping':
      return `Tipping point — ${e.label}${e.detail ? ` (${e.detail})` : ''}`;
    case 'interaction':
      return `${e.label}: ${e.detail ?? ''}`.trim();
    case 'policy':
      return `New policy available — ${e.label}`;
    case 'dispatch':
      return `${e.label}${e.detail ? ` — ${e.detail}` : ''}`;
    case 'loss':
      return `Collapse: ${e.label}`;
    case 'win':
      return `Stabilised: ${e.label}`;
    default:
      return e.label;
  }
}

/** Cap a list, keeping the head and the run-up to the end. */
function trim(lines: string[], max: number): string[] {
  if (lines.length <= max) return lines;
  const head = Math.max(2, Math.floor(max / 3));
  const tail = max - head - 1;
  return [
    ...lines.slice(0, head),
    `… ${lines.length - head - tail} more …`,
    ...lines.slice(lines.length - tail),
  ];
}

export function buildPostMortem(state: GameState): PostMortem {
  const log = state.log;
  const won = state.status === 'won';
  const ended = state.status !== 'playing';

  const enactsRemoves = log.filter((e) => e.kind === 'enact' || e.kind === 'remove');
  const enacts = log.filter((e) => e.kind === 'enact');
  const tippings = log.filter((e) => e.kind === 'tipping');
  const interactions = log.filter((e) => e.kind === 'interaction');
  const dispatches = log.filter((e) => e.kind === 'dispatch');
  // Caused dispatches (consequence/cascade) carry a causeId; ambient ones don't.
  const caused = dispatches.filter((e) => e.causeId);
  const verdict = log.find((e) => e.kind === 'win' || e.kind === 'loss');

  // distinct policies enacted, in first-seen order
  const enactedNames: string[] = [];
  for (const e of enacts) if (!enactedNames.includes(e.label)) enactedNames.push(e.label);

  let title: string;
  let summary: string;

  if (won) {
    title = 'Crisis Averted';
    const lever = enactedNames.length > 0 ? enactedNames.join(', ') : 'steady nerve alone';
    summary =
      `You held the line — Heat fell and stayed down. The turnaround leaned on ${lever}` +
      `, surviving ${tippings.length} tipping point${tippings.length === 1 ? '' : 's'} along the way.`;
  } else if (state.status === 'lost') {
    title = 'Collapse';
    const reason = state.lossReason ?? verdict?.label ?? 'The world tipped past recovery.';
    const trap = interactions[interactions.length - 1];
    const lastEnact = enacts[enacts.length - 1];
    let culprit = '';
    if (trap) culprit = ` The breaking strain: ${trap.label} — ${trap.detail ?? ''}`.trimEnd();
    else if (lastEnact) culprit = ` Your last move, "${lastEnact.label}", could not hold it together.`;
    summary = `${reason}${culprit}`;
  } else {
    title = 'Tenure So Far';
    summary = `Still governing — ${clock(state.tick)} on the clock, era ${state.era}.`;
  }

  const stats: PostMortemStat[] = [
    { label: 'Held for', value: clock(state.tick) },
    { label: 'Policies enacted', value: String(enacts.length) },
    { label: 'Dispatches faced', value: String(dispatches.length + tippings.length) },
    { label: 'Consequences triggered', value: String(caused.length) },
    { label: 'Tipping points', value: String(tippings.length) },
    { label: 'Era reached', value: String(state.era) },
  ];

  const policies = trim(
    enactsRemoves.map((e) => `${clock(e.tick)} · ${describe(e)}`),
    14,
  );

  // "What unfolded": tippings + caused dispatches + interactions, chronological.
  const worldEvents = [...tippings, ...caused, ...interactions].sort((a, b) => a.tick - b.tick);
  const events = trim(
    worldEvents.map((e) => `${clock(e.tick)} · ${describe(e)}`),
    14,
  );

  const decisive = log.filter(
    (e) =>
      e.kind === 'enact' ||
      e.kind === 'remove' ||
      e.kind === 'tipping' ||
      e.kind === 'interaction' ||
      e.kind === 'win' ||
      e.kind === 'loss' ||
      (e.kind === 'dispatch' && !!e.causeId),
  );
  const timeline = trim(
    decisive.map((e) => `${clock(e.tick)} · ${describe(e)}`),
    20,
  );

  return { title, won, ended, summary, stats, policies, events, timeline };
}
