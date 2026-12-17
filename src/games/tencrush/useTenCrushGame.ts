/**
 * @fileoverview Layer 3 composable for tencrush.
 */

import { shallowRef } from "vue";
import type { GameEvent, IGameEngine, IGamePersistence, IHaptics } from "@/games/contracts";
import type { TenCrushState, TenCoord } from "./types";
import {
  createTenCrushStage,
  matchPairTenCrush,
  appendRemainingTenCrush,
  findHintPairTenCrush,
} from "./engine";

class TenCrushEngineAdapter implements IGameEngine<TenCrushState> {
  private _state: TenCrushState;

  constructor() {
    this._state = createTenCrushStage(1);
  }

  get state(): TenCrushState {
    return this._state;
  }

  initialize(saved?: unknown): TenCrushState {
    if (saved && typeof saved === "object" && "grid" in saved) {
      const s = saved as Partial<TenCrushState>;
      return {
        grid: s.grid ?? createTenCrushStage(1).grid,
        score: s.score ?? 0,
        freeAppendsLeft: s.freeAppendsLeft ?? 5,
        stage: s.stage ?? 1,
        cleared: s.cleared ?? false,
      };
    }
    return createTenCrushStage(1);
  }

  mutate(action: { type: string; payload?: unknown }): {
    state: TenCrushState;
    events: GameEvent[];
  } {
    const events: GameEvent[] = [];

    switch (action.type) {
      case "match": {
        const { a, b } = (action.payload ?? {}) as { a: TenCoord; b: TenCoord };
        const res = matchPairTenCrush(this._state, a, b);
        if (res.matched) {
          this._state = res.state;
          if (this._state.cleared) {
            events.push({ type: "daily-complete" });
          }
        }
        break;
      }
      case "append": {
        const useFree = (action.payload ?? true) as boolean;
        const res = appendRemainingTenCrush(this._state, useFree);
        if (res.appended) {
          this._state = res.state;
        }
        break;
      }
      case "hint": {
        const pair = findHintPairTenCrush(this._state.grid);
        if (pair) {
          events.push({ type: "hint", payload: pair });
        }
        break;
      }
      case "restart":
        this._state = createTenCrushStage(this._state.stage);
        events.push({ type: "restart" });
        break;
      case "next-stage":
        this._state = createTenCrushStage(this._state.stage + 1);
        this._state.score = this._state.score;
        events.push({ type: "next-level" });
        break;
      default:
        throw new Error(`Unknown tencrush action: ${action.type}`);
    }

    return { state: this._state, events };
  }

  toPersistable(state: TenCrushState): unknown {
    return JSON.parse(JSON.stringify(state));
  }

  fromPersistable(data: unknown): TenCrushState {
    return data as TenCrushState;
  }
}

export function useTenCrushGame(deps: {
  persistence: IGamePersistence;
  haptics: IHaptics;
}) {
  const { persistence, haptics } = deps;
  const engine = new TenCrushEngineAdapter();
  const state = shallowRef<TenCrushState>(engine.initialize(persistence.load("tencrush")));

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
    match: (a: TenCoord, b: TenCoord) => {
      const { state: next, events } = engine.mutate({ type: "match", payload: { a, b } });
      state.value = next;
      for (const e of events) emit(e);
      return events;
    },

    append: (useFree = true) => {
      const { state: next, events } = engine.mutate({ type: "append", payload: useFree });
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

    nextStage: () => {
      const { state: next, events } = engine.mutate({ type: "next-stage" });
      state.value = next;
      for (const e of events) emit(e);
      return events;
    },

    save: () => {
      persistence.save("tencrush", engine.state, engine.state.score, engine.state.stage);
    },
  };

  return {
    state: state as Readonly<TenCrushState>,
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
