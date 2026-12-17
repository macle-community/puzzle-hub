/**
 * @fileoverview Layer 3 composable for sumbreak.
 *
 * Wraps the pure domain engine (engine.ts) with infrastructure adapters.
 * Returns an IViewComposable surface.
 */

import { shallowRef } from "vue";
import type { GameEvent, IGameEngine, IGamePersistence, IHaptics } from "@/games/contracts";
import type { SumBreakState, SumBreakDirection } from "./types";
import {
  createInitialSumBreakState,
  moveSumBreak,
  undoSumBreak,
  findBestSumBreakDirection,
  isGameOverSumBreak,
} from "./engine";

class SumBreakEngineAdapter implements IGameEngine<SumBreakState> {
  private _state: SumBreakState;

  constructor() {
    this._state = createInitialSumBreakState();
  }

  get state(): SumBreakState {
    return this._state;
  }

  initialize(saved?: unknown): SumBreakState {
    if (saved && typeof saved === "object" && "grid" in saved) {
      const s = saved as Partial<SumBreakState>;
      return {
        grid: s.grid ?? createInitialSumBreakState().grid,
        score: s.score ?? 0,
        history: s.history ?? [],
        gameOver: s.gameOver ?? false,
      };
    }
    return createInitialSumBreakState();
  }

  mutate(action: { type: string; payload?: unknown }): {
    state: SumBreakState;
    events: GameEvent[];
  } {
    const events: GameEvent[] = [];

    switch (action.type) {
      case "move": {
        const dir = action.payload as SumBreakDirection;
        const res = moveSumBreak(this._state, dir);
        if (res.moved) {
          this._state = res.state;
          if (isGameOverSumBreak(this._state.grid)) {
            events.push({ type: "game-over" });
          }
        }
        break;
      }
      case "undo": {
        const prev = undoSumBreak(this._state);
        if (prev) {
          this._state = prev;
          events.push({ type: "undo" });
        }
        break;
      }
      case "hint": {
        const dir = findBestSumBreakDirection(this._state);
        if (dir) {
          events.push({ type: "hint", payload: dir });
        }
        break;
      }
      case "restart":
        this._state = createInitialSumBreakState();
        events.push({ type: "restart" });
        break;
      default:
        throw new Error(`Unknown sumbreak action: ${action.type}`);
    }

    return { state: this._state, events };
  }

  toPersistable(state: SumBreakState): unknown {
    return JSON.parse(JSON.stringify(state));
  }

  fromPersistable(data: unknown): SumBreakState {
    return data as SumBreakState;
  }
}

export function useSumBreakGame(deps: {
  persistence: IGamePersistence;
  haptics: IHaptics;
}) {
  const { persistence, haptics } = deps;
  const engine = new SumBreakEngineAdapter();
  const state = shallowRef<SumBreakState>(engine.initialize(persistence.load("sumbreak")));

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
    move: (dir: SumBreakDirection) => {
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

    hint: () => {
      const { events } = engine.mutate({ type: "hint" });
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
      persistence.save("sumbreak", engine.state, engine.state.score, 1);
    },
  };

  return {
    state: state as Readonly<SumBreakState>,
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
