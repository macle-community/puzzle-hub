/**
 * @fileoverview Layer 3 composable for zip.
 */

import { shallowRef } from "vue";
import type { GameEvent, IGameEngine, IGamePersistence, IHaptics } from "@/games/contracts";
import type { ZipState } from "./types";
import {
  createZipLevel,
  stepZipPath,
  undoZipStep,
  applyZipHint,
  checkZipVictory,
} from "./engine";

class ZipEngineAdapter implements IGameEngine<ZipState> {
  private _state: ZipState;

  constructor() {
    this._state = createZipLevel(1);
  }

  get state(): ZipState {
    return this._state;
  }

  initialize(saved?: unknown): ZipState {
    if (saved && typeof saved === "object" && "path" in saved) {
      const s = saved as Partial<ZipState>;
      return {
        level: s.level ?? 1,
        size: s.size ?? 5,
        checkpoints: s.checkpoints ?? [],
        solution: s.solution ?? [],
        path: s.path ?? [],
        solved: s.solved ?? false,
      };
    }
    return createZipLevel(1);
  }

  mutate(action: { type: string; payload?: unknown }): {
    state: ZipState;
    events: GameEvent[];
  } {
    const events: GameEvent[] = [];

    switch (action.type) {
      case "step-path": {
        const { point } = (action.payload ?? {}) as { point: ZipCoord };
        this._state = stepZipPath(this._state, point);
        if (this._state.solved) {
          events.push({ type: "daily-complete" });
        }
        break;
      }
      case "undo-step": {
        const prev = undoZipStep(this._state);
        if (prev) {
          this._state = prev;
          events.push({ type: "undo" });
        }
        break;
      }
      case "hint": {
        this._state = applyZipHint(this._state);
        if (this._state.solved) {
          events.push({ type: "daily-complete" });
        }
        break;
      }
      case "restart":
        this._state = createZipLevel(this._state.level);
        events.push({ type: "restart" });
        break;
      case "next-level":
        this._state = createZipLevel(this._state.level + 1);
        events.push({ type: "next-level" });
        break;
      default:
        throw new Error(`Unknown zip action: ${action.type}`);
    }

    return { state: this._state, events };
  }

  toPersistable(state: ZipState): unknown {
    return JSON.parse(JSON.stringify(state));
  }

  fromPersistable(data: unknown): ZipState {
    return data as ZipState;
  }
}

export function useZipGame(deps: {
  persistence: IGamePersistence;
  haptics: IHaptics;
}) {
  const { persistence, haptics } = deps;
  const engine = new ZipEngineAdapter();
  const state = shallowRef<ZipState>(engine.initialize(persistence.load("zip")));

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
    stepPath: (point: ZipCoord) => {
      const { state: next, events } = engine.mutate({
        type: "step-path",
        payload: { point },
      });
      state.value = next;
      for (const e of events) emit(e);
      return events;
    },

    undoStep: () => {
      const { state: next, events } = engine.mutate({ type: "undo-step" });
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
      persistence.save("zip", engine.state, engine.state.level, engine.state.level);
    },
  };

  return {
    state: state as Readonly<ZipState>,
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
