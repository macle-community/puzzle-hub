/**
 * @fileoverview Layer 3 composable for tango.
 */

import { shallowRef } from "vue";
import type { GameEvent, IGameEngine, IGamePersistence, IHaptics } from "@/games/contracts";
import type { TangoState } from "./types";
import {
  createTangoLevel,
  cycleTangoCell,
  undoTango,
  applyTangoHint,
  isTangoSolved,
} from "./engine";

class TangoEngineAdapter implements IGameEngine<TangoState> {
  private _state: TangoState;

  constructor() {
    this._state = createTangoLevel(1);
  }

  get state(): TangoState {
    return this._state;
  }

  initialize(saved?: unknown): TangoState {
    if (saved && typeof saved === "object" && "board" in saved) {
      const s = saved as Partial<TangoState>;
      return {
        level: s.level ?? 1,
        size: s.size ?? 6,
        board: s.board ?? [],
        solution: s.solution ?? [],
        fixedKeys: s.fixedKeys ?? [],
        constraints: s.constraints ?? [],
        history: s.history ?? [],
        solved: s.solved ?? false,
      };
    }
    return createTangoLevel(1);
  }

  mutate(action: { type: string; payload?: unknown }): {
    state: TangoState;
    events: GameEvent[];
  } {
    const events: GameEvent[] = [];

    switch (action.type) {
      case "cycle-cell": {
        const { row, col } = (action.payload ?? {}) as { row: number; col: number };
        const next = cycleTangoCell(this._state, row, col);
        if (next !== this._state) {
          this._state = next;
          if (isTangoSolved(this._state)) {
            events.push({ type: "daily-complete" });
          }
        }
        break;
      }
      case "undo": {
        const prev = undoTango(this._state);
        if (prev) {
          this._state = prev;
          events.push({ type: "undo" });
        }
        break;
      }
      case "hint": {
        const res = applyTangoHint(this._state);
        if (res.applied) {
          this._state = res.state;
        }
        break;
      }
      case "restart":
        this._state = createTangoLevel(this._state.level);
        events.push({ type: "restart" });
        break;
      case "next-level":
        this._state = createTangoLevel(this._state.level + 1);
        events.push({ type: "next-level" });
        break;
      default:
        throw new Error(`Unknown tango action: ${action.type}`);
    }

    return { state: this._state, events };
  }

  toPersistable(state: TangoState): unknown {
    return JSON.parse(JSON.stringify(state));
  }

  fromPersistable(data: unknown): TangoState {
    return data as TangoState;
  }
}

export function useTangoGame(deps: {
  persistence: IGamePersistence;
  haptics: IHaptics;
}) {
  const { persistence, haptics } = deps;
  const engine = new TangoEngineAdapter();
  const state = shallowRef<TangoState>(engine.initialize(persistence.load("tango")));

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
    cycleCell: (row: number, col: number) => {
      const { state: next, events } = engine.mutate({
        type: "cycle-cell",
        payload: { row, col },
      });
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
      const { state: next, events } = engine.mutate({ type: "hint" });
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

    nextLevel: () => {
      const { state: next, events } = engine.mutate({ type: "next-level" });
      state.value = next;
      for (const e of events) emit(e);
      return events;
    },

    save: () => {
      persistence.save("tango", engine.state, engine.state.level, engine.state.level);
    },
  };

  return {
    state: state as Readonly<TangoState>,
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
