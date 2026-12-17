/**
 * @fileoverview Layer 3 composable for watersort.
 *
 * Wraps the pure domain engine (engine.ts) with infrastructure adapters
 * (GameStore persistence, IHaptics). Returns an IViewComposable surface
 * that views consume via createViewGuard.
 *
 * No uni.* API calls here — delegates to injected adapters.
 */

import { shallowRef } from "vue";
import type { GameEvent, IGameEngine, IGamePersistence, IHaptics } from "@/games/contracts";
import type { WaterSortState, ColorCode } from "./types";
import {
  createWaterSortLevel,
  pourWater,
  undoWaterSort,
  addExtraTube,
  isWaterSortSolved,
} from "./engine";

/** Adapts the functional engine.ts to the IGameEngine class contract. */
class WaterSortEngineAdapter implements IGameEngine<WaterSortState> {
  private _state: WaterSortState;

  constructor() {
    this._state = createWaterSortLevel(1);
  }

  get state(): WaterSortState {
    return this._state;
  }

  initialize(saved?: unknown): WaterSortState {
    if (saved && typeof saved === "object" && "tubes" in saved) {
      const s = saved as Partial<WaterSortState>;
      return {
        level: s.level ?? 1,
        tubes: s.tubes ?? createWaterSortLevel(1).tubes,
        history: s.history ?? [],
        moves: s.moves ?? 0,
        solved: s.solved ?? false,
      };
    }
    return createWaterSortLevel(1);
  }

  mutate(action: { type: string; payload?: unknown }): {
    state: WaterSortState;
    events: GameEvent[];
  } {
    const events: GameEvent[] = [];

    switch (action.type) {
      case "pour": {
        const { fromIdx, toIdx } = (action.payload ?? {}) as {
          fromIdx: number;
          toIdx: number;
        };
        const res = pourWater(this._state, fromIdx, toIdx);
        if (res.poured) {
          this._state = res.state;
          if (this._state.solved) {
            events.push({ type: "daily-complete" });
          }
        }
        break;
      }
      case "undo": {
        const prev = undoWaterSort(this._state);
        if (prev) {
          this._state = prev;
          events.push({ type: "undo" });
        }
        break;
      }
      case "extra-tube": {
        this._state = addExtraTube(this._state);
        events.push({ type: "move" });
        break;
      }
      case "restart":
        this._state = createWaterSortLevel(this._state.level);
        events.push({ type: "restart" });
        break;
      case "next-level":
        this._state = createWaterSortLevel(this._state.level + 1);
        events.push({ type: "next-level" });
        break;
      default:
        throw new Error(`Unknown watersort action: ${action.type}`);
    }

    return { state: this._state, events };
  }

  toPersistable(state: WaterSortState): unknown {
    return JSON.parse(JSON.stringify(state));
  }

  fromPersistable(data: unknown): WaterSortState {
    return data as WaterSortState;
  }
}

export function useWaterSortGame(deps: {
  persistence: IGamePersistence;
  haptics: IHaptics;
}) {
  const { persistence, haptics } = deps;
  const engine = new WaterSortEngineAdapter();
  const state = shallowRef<WaterSortState>(engine.initialize(persistence.load("watersort")));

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
    pour: (fromIdx: number, toIdx: number) => {
      const { state: next, events } = engine.mutate({
        type: "pour",
        payload: { fromIdx, toIdx },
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

    extraTube: () => {
      const { state: next, events } = engine.mutate({ type: "extra-tube" });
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
      persistence.save("watersort", engine.state, engine.state.moves, engine.state.level);
    },
  };

  return {
    state: state as Readonly<WaterSortState>,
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
