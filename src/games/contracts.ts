/**
 * @fileoverview Domain contracts for Ethio Game Zone.
 *
 * These interfaces define the boundary between layers. All game engines,
 * persistence adapters, and components must implement these contracts.
 *
 * Layer 2 (Domain) — zero dependencies on Vue, Pinia, or uni-app.
 */

/** ---------------------------------------------------------------------------
 *  Game Engine Contract
 * --------------------------------------------------------------------------*/

export type GameId = string;

/** A domain event emitted by the engine during a mutation. */
export interface GameEvent {
  type: "move" | "undo" | "restart" | "next-level" | "daily-complete" | "need-coins";
  payload?: unknown;
}

/** Minimal observable state every game must expose. */
export interface IGameState {
  score: number;
  level?: number;
  solved?: boolean;
  gameOver?: boolean;
}

/** Every game engine must implement this contract. */
export interface IGameEngine<TState extends IGameState> {
  /** Current reactive-compatible state snapshot. */
  readonly state: TState;

  /** Initialize or rehydrate state from persisted data. */
  initialize(saved?: unknown): TState;

  /** Apply a domain action, return new state + emitted events. */
  mutate(action: { type: string; payload?: unknown }): {
    state: TState;
    events: GameEvent[];
  };

  /** Convert state to a persistable plain object. */
  toPersistable(state: TState): unknown;

  /** Rehydrate state from a persistable plain object. */
  fromPersistable(data: unknown): TState;
}

/** ---------------------------------------------------------------------------
 *  Persistence Contract
 * --------------------------------------------------------------------------*/

/** Abstracts game-state persistence so games don't depend on Pinia directly. */
export interface IGamePersistence {
  /** Load persisted state for a game. Returns null if none exists. */
  load<T>(gameId: GameId): T | null;

  /** Save state for a game. Implementations may debounce internally. */
  save<T>(gameId: GameId, state: T, score: number, level?: number): void;

  /** Force-flush any pending writes (call on hide/unmount). */
  flush(): void;

  /** Clear saved state for a game. */
  clear(gameId: GameId): void;
}

/** ---------------------------------------------------------------------------
 *  Wallet Contract
 * --------------------------------------------------------------------------*/

export interface ICoinWallet {
  readonly balance: number;
  spend(amount: number, reason: string): boolean;
  add(amount: number, reason: string): void;
}

/** ---------------------------------------------------------------------------
 *  Haptics Contract
 * --------------------------------------------------------------------------*/

export interface IHaptics {
  vibrate(minMs?: number): void;
}

/** ---------------------------------------------------------------------------
 *  Audio Contract
 * --------------------------------------------------------------------------*/

export interface IAudio {
  play(event: string): void;
}

/** ---------------------------------------------------------------------------
 *  Game Component Plugin Contract
 * --------------------------------------------------------------------------*/

export interface IGameComponentPlugin {
  id: GameId;
  /** Vue component constructor (presentation layer). */
  component: unknown;
  /** Engine factory (domain layer). */
  createEngine: () => IGameEngine<IGameState>;
  /** Persistence adapter (infrastructure layer). */
  createPersistence: () => IGamePersistence;
  /** Haptics adapter. */
  createHaptics: () => IHaptics;
  /** Audio adapter. */
  createAudio?: () => IAudio;
}

/** ---------------------------------------------------------------------------
 *  Composables Return Shape
 * --------------------------------------------------------------------------*/

export interface IGameComposable<TState extends IGameState> {
  readonly state: TState;
  readonly actions: Record<string, (...args: any[]) => void>;
  readonly events: {
    on: (type: string, handler: (e: GameEvent) => void) => void;
    off: (type: string, handler: (e: GameEvent) => void) => void;
  };
}

/** ---------------------------------------------------------------------------
 *  View Layer Contract
 * --------------------------------------------------------------------------*/

/**
 * IViewComposable is the ONLY surface a view layer may consume.
 *
 * Views must NOT:
 * - Import Pinia stores directly
 * - Call uni.* APIs directly
 * - Create local reactive game state (ref/reactive/shallowRef for game data)
 * - Mutate state directly (state is Readonly)
 *
 * Views MAY:
 * - Read state (read-only)
 * - Call actions (bound functions)
 * - Subscribe to events
 */
export interface IViewComposable<TState, TActions extends Record<string, (...args: any[]) => void>> {
  /** Read-only reactive state. Views cannot mutate this directly. */
  readonly state: Readonly<TState>;

  /** Bound action functions. Views dispatch through these only. */
  readonly actions: TActions;

  /** Event subscription. */
  readonly events: {
    on: (type: string, handler: (e: any) => void) => void;
    off: (type: string, handler: (e: any) => void) => void;
  };
}
