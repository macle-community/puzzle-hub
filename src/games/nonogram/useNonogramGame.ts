/**
 * @fileoverview Layer 3 composable for nonogram.
 */

import { shallowRef } from "vue";
import type { GameEvent, IGameEngine, IGamePersistence, IHaptics } from "@/games/contracts";
import type { NonogramState } from "./types";
import {
  createNonogramLevel,
  applyNonogramTap,
  reviveNonogram,
  revealLineNonogram,
} from "./engine";

class NonogramEngineAdapter implements IGameEngine<NonogramState> {
  private _state: NonogramState;
  private inputMode: InputMode = "fill";

  constructor() {
    this._state = createNonogramLevel(1);
  }

  get state(): NonogramState {
    return this._state;
  }

  initialize(saved?: unknown): NonogramState {
    if (saved && typeof saved === "object" && "board" in saved) {
      const s = saved as Partial<NonogramState>;
      return {
        level: s.level ?? 1,
        title: s.title ?? "",
        size: s.size ?? 5,
        solution: s.solution ?? [],
        board: s.board ?? [],
        rowClues: s.rowClues ?? [],
        colClues: s.colClues ?? [],
        hearts: s.hearts ?? 3,
        solved: s.solved ?? false,
        gameOver: s.gameOver ?? false,
      };
    }
    return createNonogramLevel(1);
  }

  mutate(action: { type: string; payload?: unknown }): {
    state: NonogramState;
    events: GameEvent[];
  } {
    const events: GameEvent[] = [];

    switch (action.type) {
      case "tap": {
        const { row, col, mode } = (action.payload ?? {}) as {
          row: number;
          col: number;
          mode: InputMode;
        };
        this.inputMode = mode;
        const res = applyNonogramTap(this._state, row, col, mode);
        this._state = res.state;
        if (res.mistake) {
          events.push({ type: "mistake" });
        }
        if (this._state.solved) {
          events.push({ type: "daily-complete" });
        }
        if (this._state.gameOver) {
          events.push({ type: "game-over" });
        }
        break;
      }
      case "reveal": {
        const { axis, index } = (action.payload ?? {}) as {
          axis: "row" | "col";
          index: number;
        };
        this._state = revealLineNonogram(this._state, axis, index);
        if (this._state.solved) {
          events.push({ type: "daily-complete" });
        }
        break;
      }
      case "revive": {
        this._state = reviveNonogram(this._state);
        events.push({ type: "revive" });
        break;
      }
      case "restart":
        this._state = createNonogramLevel(this._state.level);
        events.push({ type: "restart" });
        break;
      case "next-level":
        this._state = createNonogramLevel(this._state.level + 1);
        events.push({ type: "next-level" });
        break;
      default:
        throw new Error(`Unknown nonogram action: ${action.type}`);
    }

    return { state: this._state, events };
  }

  toPersistable(state: NonogramState): unknown {
    return JSON.parse(JSON.stringify(state));
  }

  fromPersistable(data: unknown): NonogramState {
    return data as NonogramState;
  }
}

export function useNonogramGame(deps: {
  persistence: IGamePersistence;
  haptics: IHaptics;
}) {
  const { persistence, haptics } = deps;
  const engine = new NonogramEngineAdapter();
  const state = shallowRef<NonogramState>(engine.initialize(persistence.load("nonogram")));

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
    tap: (row: number, col: number, mode: InputMode) => {
      const { state: next, events } = engine.mutate({
        type: "tap",
        payload: { row, col, mode },
      });
      state.value = next;
      for (const e of events) emit(e);
      return events;
    },

    reveal: (axis: "row" | "col", index: number) => {
      const { state: next, events } = engine.mutate({
        type: "reveal",
        payload: { axis, index },
      });
      state.value = next;
      for (const e of events) emit(e);
      return events;
    },

    revive: () => {
      const { state: next, events } = engine.mutate({ type: "revive" });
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
      persistence.save("nonogram", engine.state, engine.state.level, engine.state.level);
    },
  };

  return {
    state: state as Readonly<NonogramState>,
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
