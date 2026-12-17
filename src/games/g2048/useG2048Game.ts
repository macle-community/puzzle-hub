/**
 * @fileoverview Layer 3 composable for g2048.
 *
 * Wraps the pure domain engine (engine.ts) with infrastructure adapters
 * (GameStore persistence, IHaptics). Returns an IViewComposable surface
 * that views consume via createViewGuard.
 *
 * No uni.* API calls here — delegates to injected adapters.
 */

import { shallowRef, type Ref } from "vue";
import type { GameEvent, IGameEngine, IGamePersistence, IHaptics } from "@/games/contracts";
import type { State2048, Direction2048 } from "./types";
import {
  createInitial2048State,
  move2048,
  undo2048,
  hammerTile2048,
  isGameOver2048,
} from "./engine";

/** Adapts the functional engine.ts to the IGameEngine class contract. */
class G2048EngineAdapter implements IGameEngine<State2048> {
  private _state: State2048;

  constructor() {
    this._state = createInitial2048State();
  }

  get state(): State2048 {
    return this._state;
  }

  initialize(saved?: unknown): State2048 {
    if (saved && typeof saved === "object" && "grid" in saved) {
      const s = saved as Partial<State2048>;
      return {
        grid: s.grid ?? createInitial2048State().grid,
        score: s.score ?? 0,
        history: s.history ?? [],
        gameOver: s.gameOver ?? false,
      };
    }
    return createInitial2048State();
  }

  mutate(action: { type: string; payload?: unknown }): {
    state: State2048;
    events: GameEvent[];
  } {
    const events: GameEvent[] = [];

    switch (action.type) {
      case "move": {
        const dir = action.payload as Direction2048;
        const res = move2048(this._state, dir);
        if (res.moved) {
          this._state = res.state;
          if (res.state.gameOver) {
            events.push({ type: "daily-complete" });
          }
          if (isGameOver2048(res.state.grid)) {
            events.push({ type: "game-over" });
          }
        }
        break;
      }
      case "undo": {
        const prev = undo2048(this._state);
        if (prev) {
          this._state = prev;
          events.push({ type: "undo" });
        }
        break;
      }
      case "hammer": {
        const { row, col } = (action.payload ?? {}) as { row: number; col: number };
        const next = hammerTile2048(this._state, row, col);
        if (next) {
          this._state = next;
          events.push({ type: "move" });
          if (isGameOver2048(next.grid)) {
            events.push({ type: "game-over" });
          }
        }
        break;
      }
      case "restart":
        this._state = createInitial2048State();
        events.push({ type: "restart" });
        break;
      default:
        throw new Error(`Unknown g2048 action: ${action.type}`);
    }

    return { state: this._state, events };
  }

  toPersistable(state: State2048): unknown {
    return JSON.parse(JSON.stringify(state));
  }

  fromPersistable(data: unknown): State2048 {
    return data as State2048;
  }
}

/**
 * Composable: wires engine + persistence + haptics adapters.
 * Returns IViewComposable surface.
 */
export function useG2048Game(deps: {
  persistence: IGamePersistence;
  haptics: IHaptics;
}) {
  const { persistence, haptics } = deps;
  const engine = new G2048EngineAdapter();
  const state = shallowRef<State2048>(engine.initialize(persistence.load("g2048")));

  const listeners = new Map<string, Set<(e: any) => void>>();

  const emit = (event: GameEvent) => {
    const set = listeners.get(event.type);
    if (set) {
      for (const handler of set) {
        handler(event.payload);
      }
    }
  };

  const actions = {
    move: (dir: Direction2048) => {
      const { state: next, events } = engine.mutate({ type: "move", payload: dir });
      state.value = next;
      for (const e of events) emit(e);
      return events;
    },

    undo: () => {
      const { state: next, events } = engine.mutate({ type: "undo" });
      state.value = next;
      for (const e of events) emit(e);
      return events;
    },

    hammer: (row: number, col: number) => {
      const { state: next, events } = engine.mutate({
        type: "hammer",
        payload: { row, col },
      });
      state.value = next;
      for (const e of events) emit(e);
      return events;
    },

    restart: () => {
      const { state: next, events } = engine.mutate({ type: "restart" });
      state.value = next;
      for (const e of events) emit(e);
      return events;
    },

    save: () => {
      persistence.save("g2048", engine.state, engine.state.score, 1);
    },
  };

  return {
    state: state as Readonly<State2048>,
    actions,
    events: {
      on: (type: string, handler: (e: any) => void) => {
        if (!listeners.has(type)) listeners.set(type, new Set());
        listeners.get(type)!.add(handler);
      },
      off: (type: string, handler: (e: any) => void) => {
        listeners.get(type)?.delete(handler);
      },
    },
  };
}
