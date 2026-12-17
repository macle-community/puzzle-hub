/**
 * @fileoverview Layer 3 composable for wordpath.
 */

import { shallowRef } from "vue";
import type { GameEvent, IGameEngine, IGamePersistence, IHaptics } from "@/games/contracts";
import type { WordPathState, WordCoord } from "./types";
import {
  createWordPathLevel,
  commitWordPath,
  applyWordPathHint,
} from "./engine";

class WordPathEngineAdapter implements IGameEngine<WordPathState> {
  private _state: WordPathState;
  private draftPath: WordCoord[] = [];

  constructor() {
    this._state = createWordPathLevel(1);
  }

  get state(): WordPathState {
    return this._state;
  }

  initialize(saved?: unknown): WordPathState {
    if (saved && typeof saved === "object" && "grid" in saved) {
      const s = saved as Partial<WordPathState>;
      return {
        level: s.level ?? 1,
        size: s.size ?? 5,
        grid: s.grid ?? [],
        targets: s.targets ?? [],
        foundWords: s.foundWords ?? [],
        solved: s.solved ?? false,
      };
    }
    return createWordPathLevel(1);
  }

  mutate(action: { type: string; payload?: unknown }): {
    state: WordPathState;
    events: GameEvent[];
  } {
    const events: GameEvent[] = [];

    switch (action.type) {
      case "commit-draft": {
        const { path } = (action.payload ?? {}) as { path: WordCoord[] };
        const res = commitWordPath(this._state, path);
        this.draftPath = [];
        if (res.matchedWord) {
          this._state = res.state;
          if (this._state.solved) {
            events.push({ type: "daily-complete" });
          }
        }
        break;
      }
      case "extend-draft": {
        const { point } = (action.payload ?? {}) as { point: WordCoord };
        this.draftPath = [...this.draftPath, point];
        break;
      }
      case "set-draft": {
        const { path } = (action.payload ?? {}) as { path: WordCoord[] };
        this.draftPath = path;
        break;
      }
      case "clear-draft": {
        this.draftPath = [];
        break;
      }
      case "hint": {
        const res = applyWordPathHint(this._state);
        if (res.applied) {
          this._state = res.state;
          if (this._state.solved) {
            events.push({ type: "daily-complete" });
          }
        }
        break;
      }
      case "restart":
        this._state = createWordPathLevel(this._state.level);
        this.draftPath = [];
        events.push({ type: "restart" });
        break;
      case "next-level":
        this._state = createWordPathLevel(this._state.level + 1);
        this.draftPath = [];
        events.push({ type: "next-level" });
        break;
      default:
        throw new Error(`Unknown wordpath action: ${action.type}`);
    }

    return { state: this._state, events };
  }

  toPersistable(state: WordPathState): unknown {
    return JSON.parse(JSON.stringify(state));
  }

  fromPersistable(data: unknown): WordPathState {
    return data as WordPathState;
  }

  getDraftPath(): WordCoord[] {
    return this.draftPath;
  }
}

export function useWordPathGame(deps: {
  persistence: IGamePersistence;
  haptics: IHaptics;
}) {
  const { persistence, haptics } = deps;
  const engine = new WordPathEngineAdapter();
  const state = shallowRef<WordPathState>(engine.initialize(persistence.load("wordpath")));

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
    commitDraft: () => {
      const draft = engine.getDraftPath();
      const { state: next, events } = engine.mutate({
        type: "commit-draft",
        payload: { path: draft },
      });
      state.value = next;
      for (const e of events) emit(e);
      return events;
    },

    extendDraft: (point: WordCoord) => {
      const { state: next, events } = engine.mutate({
        type: "extend-draft",
        payload: { point },
      });
      state.value = next;
      for (const e of events) emit(e);
      return events;
    },

    setDraft: (path: WordCoord[]) => {
      const { state: next, events } = engine.mutate({
        type: "set-draft",
        payload: { path },
      });
      state.value = next;
      for (const e of events) emit(e);
      return events;
    },

    clearDraft: () => {
      const { state: next, events } = engine.mutate({ type: "clear-draft" });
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
      persistence.save("wordpath", engine.state, engine.state.level, engine.state.level);
    },
  };

  return {
    state: state as Readonly<WordPathState>,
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
