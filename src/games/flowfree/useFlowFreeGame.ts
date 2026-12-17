/**
 * @fileoverview Layer 3 composable for flowfree.
 */

import { shallowRef } from "vue";
import type { GameEvent, IGameEngine, IGamePersistence, IHaptics } from "@/games/contracts";
import type { FlowFreeState } from "./types";
import {
  createFlowLevel,
  startFlowPath,
  extendFlowPath,
  isPairConnected,
  checkFlowVictory,
  applyFlowHint,
} from "./engine";

class FlowFreeEngineAdapter implements IGameEngine<FlowFreeState> {
  private _state: FlowFreeState;
  private activeColor: string | null = null;

  constructor() {
    this._state = createFlowLevel(1);
  }

  get state(): FlowFreeState {
    return this._state;
  }

  initialize(saved?: unknown): FlowFreeState {
    if (saved && typeof saved === "object" && "endpoints" in saved) {
      const s = saved as Partial<FlowFreeState>;
      return {
        level: s.level ?? 1,
        size: s.size ?? 5,
        endpoints: s.endpoints ?? {},
        paths: s.paths ?? {},
        solutions: s.solutions ?? {},
        lockedColors: s.lockedColors ?? [],
        solved: s.solved ?? false,
      };
    }
    return createFlowLevel(1);
  }

  mutate(action: { type: string; payload?: unknown }): {
    state: FlowFreeState;
    events: GameEvent[];
  } {
    const events: GameEvent[] = [];

    switch (action.type) {
      case "start-path": {
        const { point } = (action.payload ?? {}) as { point: { row: number; col: number } };
        const res = startFlowPath(this._state, point);
        this._state = res.state;
        this.activeColor = res.activeColor;
        break;
      }
      case "extend-path": {
        const { color, point } = (action.payload ?? {}) as {
          color: string;
          point: { row: number; col: number };
        };
        this._state = extendFlowPath(this._state, color, point);
        if (isPairConnected(this._state, color)) {
          this.activeColor = null;
        }
        if (checkFlowVictory(this._state)) {
          events.push({ type: "daily-complete" });
        }
        break;
      }
      case "hint": {
        const res = applyFlowHint(this._state);
        if (res.applied) {
          this._state = res.state;
        }
        break;
      }
      case "restart":
        this._state = createFlowLevel(this._state.level);
        this.activeColor = null;
        events.push({ type: "restart" });
        break;
      case "next-level":
        this._state = createFlowLevel(this._state.level + 1);
        this.activeColor = null;
        events.push({ type: "next-level" });
        break;
      default:
        throw new Error(`Unknown flowfree action: ${action.type}`);
    }

    return { state: this._state, events };
  }

  toPersistable(state: FlowFreeState): unknown {
    return JSON.parse(JSON.stringify(state));
  }

  fromPersistable(data: unknown): FlowFreeState {
    return data as FlowFreeState;
  }
}

export function useFlowFreeGame(deps: {
  persistence: IGamePersistence;
  haptics: IHaptics;
}) {
  const { persistence, haptics } = deps;
  const engine = new FlowFreeEngineAdapter();
  const state = shallowRef<FlowFreeState>(engine.initialize(persistence.load("flowfree")));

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
    startPath: (point: { row: number; col: number }) => {
      const { state: next, events } = engine.mutate({
        type: "start-path",
        payload: { point },
      });
      state.value = next;
      for (const e of events) emit(e);
      return events;
    },

    extendPath: (color: string, point: { row: number; col: number }) => {
      const { state: next, events } = engine.mutate({
        type: "extend-path",
        payload: { color, point },
      });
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
      persistence.save("flowfree", engine.state, engine.state.level, engine.state.level);
    },
  };

  return {
    state: state as Readonly<FlowFreeState>,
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
