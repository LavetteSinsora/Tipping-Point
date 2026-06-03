/**
 * TIPPING POINT — Shared Type Contract
 * ====================================
 * This file is the single source of truth that the Engine, Content, and UI
 * layers all code against. Treat it as a frozen interface: implementations
 * fill in behaviour and data, but the SHAPES here are the contract.
 *
 * Design law (spec §4): HIDE MAGNITUDE, KEEP CAUSALITY.
 *   - Pressure values, gauge values and deltas are internal numbers — they
 *     are NEVER rendered as numerals in the UI. The UI shows direction,
 *     affected sector, urgency colour, trend arrows and named causes only.
 */

// ───────────────────────────────────────────────────────────── Sectors ─────
// Pressure-holding nodes. A sector emits a dispatch when its pressure crosses
// its threshold. (spec §2.1)

export type SectorId =
  | 'energy'
  | 'industry'
  | 'agriculture'
  | 'society'
  | 'ecosystem'
  | 'treasury';

export const SECTOR_IDS: SectorId[] = [
  'energy',
  'industry',
  'agriculture',
  'society',
  'ecosystem',
  'treasury',
];

export interface SectorDef {
  id: SectorId;
  name: string;
  /** One-line description shown in the (secondary) sector landscape view. */
  description: string;
  /** Pressure level (0..~1.5 scale) at which this sector emits a dispatch. */
  threshold: number;
  /** Per-tick climate baseline pressure added to this sector. */
  baselineRise: number;
}

export interface SectorState {
  id: SectorId;
  /** Hidden. 0 = calm. ~threshold = straining. Higher = crisis. */
  pressure: number;
  /** Tick at which this sector last emitted, used for emission cooldown. */
  lastEmittedTick: number;
}

// ───────────────────────────────────────────────────────────── Gauges ──────
// Top-level survival gauges. (spec §2.3)

export type GaugeId = 'heat' | 'economy' | 'stability' | 'capital';

export const GAUGE_IDS: GaugeId[] = ['heat', 'economy', 'stability', 'capital'];

export type Trend = 'rising' | 'falling' | 'steady';

export interface GaugeDef {
  id: GaugeId;
  name: string;
  /** 0..1 normalised internal value. */
  min: number;
  max: number;
  /**
   * Which extreme is a loss?
   *  - 'high'  → losing when value reaches max  (Heat)
   *  - 'low'   → losing when value reaches min  (Economy, Stability)
   *  - 'none'  → resource only, never a loss    (Capital)
   */
  loseAt: 'high' | 'low' | 'none';
}

export interface GaugeState {
  id: GaugeId;
  /** Hidden internal 0..1 value. Never rendered as a number. */
  value: number;
  trend: Trend;
}

// ───────────────────────────────────────────────────────────── Tags ────────
// Drive interactions. (spec §3.1)

export type Tag =
  | 'Fiscal'
  | 'Energy'
  | 'Regulation'
  | 'Welfare'
  | 'Tech'
  | 'Adaptation'
  | 'Industry'
  | 'Agriculture';

// ─────────────────────────────────────────────────────────── Policies ──────
// Cards the player drops into slots. A policy RELIEVES pressure in one sector
// and DISPLACES it into another (the tradeoff is baked in). (spec §2.2, §3)

export interface PressureEffect {
  sector: SectorId;
  /**
   * Per-tick pressure change while the policy is active.
   *  - negative = relieves pressure in `sector`
   *  - positive = adds (displaces) pressure into `sector`
   * Magnitude is HIDDEN from the player.
   */
  perTick: number;
}

export interface GaugeNudge {
  gauge: GaugeId;
  /** Per-tick change to the gauge while the policy is active. */
  perTick: number;
}

export interface PolicyCard {
  id: string;
  name: string;
  tags: Tag[];
  /** Capital cost to enact (placed into a slot). */
  cost: number;
  /** Qualitative, directional line naming the sectors it touches. (§3.1) */
  does: string;
  /** Plain-language mechanism that hints when it bites hardest. (§3.1) */
  why: string;
  /** Sectors this policy relieves (negative perTick) while active. */
  relieves: PressureEffect[];
  /** Sectors this policy pressures (positive perTick) while active. */
  displaces: PressureEffect[];
  /** Ongoing gauge effects while active (e.g. Heat falling, Economy strained). */
  gaugeEffects: GaugeNudge[];
  /**
   * Ticks before this policy's displaced pressure begins landing — creates the
   * "consequence arrives later, elsewhere" beat. (§2.2, §5.2)
   */
  displaceDelayTicks: number;
}

// ─────────────────────────────────────────────────────────── Dispatches ────
// Symptoms a pressured world emits. READ-ONLY: a dispatch never contains an
// action. (spec §5)

export type DispatchType =
  | 'ambient' // sector crossed a pressure threshold
  | 'consequence' // displaced-pressure payoff of a prior policy (carries cause)
  | 'cascade' // a consequence that pushed another sector over threshold
  | 'opportunity' // a window where a policy is unusually cheap/effective
  | 'tipping'; // Heat crossed a threshold → permanent regime shift

export type Urgency = 'low' | 'medium' | 'high';

/**
 * Authored dispatch template. The engine selects from these gated by the
 * player's actual vulnerabilities (pressured sectors, active policies). (§5.3)
 */
export interface DispatchDef {
  id: string;
  type: DispatchType;
  sector: SectorId;
  headline: string;
  /** 2–3 line dry-newswire body. May contain {cause} which the engine fills. */
  body: string;
  urgency: Urgency;
  /** For 'consequence'/'cascade' templates: which policy id(s) can cause this. */
  causedByPolicy?: string[];
  /** Optional tag gating for selection. */
  tags?: Tag[];
  /**
   * For 'opportunity': the policy id this window favours (UI may hint the hand).
   */
  favorsPolicy?: string;
}

/** A link in the trace-back chain shown in the trace view. (§7.2) */
export interface CauseLink {
  label: string;
  detail: string;
}

/** A live dispatch sitting on the stack. */
export interface DispatchInstance {
  uid: string;
  defId: string;
  type: DispatchType;
  sector: SectorId;
  headline: string;
  body: string;
  urgency: Urgency;
  /** Policy/interaction id responsible, if caused. */
  causeId?: string;
  /** Human-readable cause label, e.g. "Fuel Tax". Drives the "⟵ caused by" tag. */
  causeName?: string;
  /** Ordered trace: dispatch → cause → displaced pressure → landing sector. */
  causeChain?: CauseLink[];
  createdTick: number;
  read: boolean;
}

// ──────────────────────────────────────────────────────── Interactions ─────
// Authored rules keyed on policies / tags / gauges. (spec §3.3)

export type InteractionKind = 'synergy' | 'trap' | 'cascade';

export type InteractionCondition =
  | { kind: 'activePolicies'; all?: string[]; none?: string[]; anyTag?: Tag[] }
  | { kind: 'gaugeBelow'; gauge: GaugeId; value: number }
  | { kind: 'gaugeAbove'; gauge: GaugeId; value: number }
  | { kind: 'sectorAbove'; sector: SectorId; value: number }
  | { kind: 'and'; conditions: InteractionCondition[] }
  | { kind: 'or'; conditions: InteractionCondition[] };

export type InteractionEffect =
  // Synergy: reduce the displacement a policy pushes into a sector.
  | { kind: 'reduceDisplacement'; sector: SectorId; factor: number }
  // Trap: spike pressure in a sector (per tick while condition holds).
  | { kind: 'pressureSpike'; sector: SectorId; perTick: number }
  // Cascade: multiply a gauge's natural decay/drift rate.
  | { kind: 'gaugeDrift'; gauge: GaugeId; perTick: number };

export interface InteractionDef {
  id: string;
  kind: InteractionKind;
  name: string;
  /** Explanation string used in causal tags and the post-mortem. (§3.3) */
  explanation: string;
  condition: InteractionCondition;
  effect: InteractionEffect;
}

// ──────────────────────────────────────────────────────────── Scenario ─────
// Starting pressures and vulnerabilities. (spec §9, MVP = 1 scenario)

export interface Scenario {
  id: string;
  name: string;
  description: string;
  /** Deterministic seed for this scenario's RNG. */
  seed: number;
  startingPressure: Partial<Record<SectorId, number>>;
  startingGauges: Record<GaugeId, number>;
  /** Card ids the player begins holding. */
  startingHand: string[];
  /** Number of policy slots (start ~3). */
  slotCount: number;
  /**
   * Base interval (in ticks) between dispatch emissions at era 0. Lower = the
   * stack regrows faster. This is the master difficulty dial. (§5.3, §13.1)
   */
  emissionIntervalTicks: number;
}

// ──────────────────────────────────────────────────────── Game log/state ───

/** Structured log entry feeding the post-mortem causal replay. (§7.3) */
export interface GameEvent {
  tick: number;
  kind: 'enact' | 'remove' | 'dispatch' | 'tipping' | 'interaction' | 'loss' | 'win' | 'policy';
  label: string;
  detail?: string;
  sector?: SectorId;
  causeId?: string;
}

export type GameStatus = 'playing' | 'won' | 'lost';

/** Speed multipliers applied to the real-time tick loop. */
export type Speed = 1 | 2;

/** Deterministic RNG state (seeded). (spec §12) */
export interface RNGState {
  seed: number;
}

/** Scheduled future pressure landing — the displacement delay queue. (§2.2) */
export interface PendingDisplacement {
  id: string;
  sector: SectorId;
  perTick: number;
  /** Tick at which this displacement begins applying. */
  startTick: number;
  /** Originating policy/interaction, for causal tagging. */
  causeId: string;
  causeName: string;
}

/**
 * The complete, serialisable game state. Pure resolution functions operate on
 * this; the Zustand store wraps it with actions. (spec §12)
 */
export interface GameState {
  scenarioId: string;
  tick: number;
  /** Wall-clock seconds survived (primary score). */
  elapsedSeconds: number;
  status: GameStatus;
  lossReason?: string;

  /** Time is paused whenever a dispatch is open (implicit pause, §6). */
  paused: boolean;
  speed: Speed;

  sectors: Record<SectorId, SectorState>;
  gauges: Record<GaugeId, GaugeState>;

  hand: string[]; // card ids held
  slots: (string | null)[]; // card ids placed in slots (length = slotCount)
  /** Undealt policy cards, dealt into the hand over time (the growing toolkit). */
  deck: string[];
  /** Tick at which the next policy is delivered into the hand. */
  nextPolicyTick: number;

  dispatchStack: DispatchInstance[];
  /** Index into dispatchStack of the currently open dispatch, or null. */
  openDispatchIndex: number | null;

  pendingDisplacements: PendingDisplacement[];
  nextEmissionTick: number;
  /** Number of tipping points crossed (era). Scales emission rate. (§5.3) */
  era: number;

  rng: RNGState;
  log: GameEvent[];
}

// ─────────────────────────────────────────────────────── Store interface ───
// The UI layer depends ONLY on this interface (plus the types above). The
// Engine layer implements it via Zustand in src/engine/store.ts.

export interface GameActions {
  /** Start / restart a run for the given scenario id. */
  newGame: (scenarioId?: string) => void;
  /**
   * Advance the simulation (called by the real-time loop with elapsed seconds).
   * Named `advance` rather than `tick` to avoid colliding with the
   * GameState.tick counter field when the two are intersected into GameStore.
   */
  advance: (deltaSeconds: number) => void;
  /** Place a card from hand into a slot (spends capital). Returns success. */
  enactPolicy: (cardId: string, slotIndex: number) => boolean;
  /** Remove the policy in a slot (returns it to hand). */
  removePolicy: (slotIndex: number) => void;
  /** Open a dispatch (pauses time). */
  openDispatch: (index: number) => void;
  /** Close the open dispatch (resumes time if none open). */
  closeDispatch: () => void;
  /** Cycle the open dispatch left/right through the stack. */
  swipeDispatch: (direction: -1 | 1) => void;
  /**
   * Mark the open dispatch read and jump to the next UNREAD one; if none are
   * left, close the reader and resume time. The inbox-triage flow.
   */
  markReadAndAdvance: () => void;
  setSpeed: (speed: Speed) => void;
  togglePause: () => void;
  /**
   * Fast-forward to the run's outcome assuming no further actions (existing
   * policies keep running) — "let it play out". Ends the run.
   */
  skipToEnd: () => void;
}

export type GameStore = GameState & GameActions;

// ──────────────────────────────────────── Content barrel contract (shape) ──
// The Content layer MUST export these from src/content/index.ts with these
// exact names and types so Engine & UI can rely on them.

export interface ContentBundle {
  SECTORS: SectorDef[];
  GAUGE_DEFS: GaugeDef[];
  CARDS: PolicyCard[];
  DISPATCHES: DispatchDef[];
  INTERACTIONS: InteractionDef[];
  SCENARIOS: Scenario[];
  DEFAULT_SCENARIO: Scenario;
}
