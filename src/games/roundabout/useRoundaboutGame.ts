/**
 * @fileoverview Layer 3 composable for roundabout.
 *
 * Wraps the class-based RoundaboutEngine with infrastructure adapters
 * (GameStore persistence, IHaptics, IAudio). Returns an IViewComposable surface
 * that views consume via createViewGuard.
 *
 * No uni.* API calls here — delegates to injected adapters.
 */

import { shallowRef } from "vue";
import type { GameEvent, IGameEngine, IGamePersistence, IHaptics, IAudio } from "@/games/contracts";
import type { Car, Pose, GameState } from "./types";
import {
  RoundaboutEngine,
  LEVELS,
  BOARD,
  type Level,
} from "./engine";

class RoundaboutEngineAdapter implements IGameEngine<{ snapshot: any; state: GameState; level: number; remaining: number; crash: any }> {
  private engine: RoundaboutEngine;
  private onEventCallback: (e: GameEvent) => void;

  constructor() {
    this.onEventCallback = (e: GameEvent) => {
      // Events are handled by the composable via listeners
    };
    this.engine = new RoundaboutEngine(0, this.onEventCallback);
  }

  get state(): any {
    return {
      snapshot: this.snapshot(),
      state: this.engine.state,
      level: this.engine.level,
      remaining: this.engine.remaining,
      crash: this.engine.crashPoint,
    };
  }

  initialize(saved?: unknown): any {
    if (saved && typeof saved === "object" && "level" in saved) {
      const s = saved as { level: number };
      this.engine.load(s.level);
    } else {
      this.engine.load(0);
    }
    return this.state;
  }

  mutate(action: { type: string; payload?: unknown }): {
    state: any;
    events: GameEvent[];
  } {
    const events: GameEvent[] = [];

    switch (action.type) {
      case "send": {
        const sent = this.engine.send();
        if (sent) {
          events.push({ type: "send" });
        }
        break;
      }
      case "start": {
        this.engine.start();
        break;
      }
      case "tick": {
        const { dt } = (action.payload ?? {}) as { dt: number };
        this.engine.tick(dt);
        break;
      }
      case "restart": {
        this.engine.load(this.engine.level);
        break;
      }
      default:
        throw new Error(`Unknown roundabout action: ${action.type}`);
    }

    return { state: this.state, events };
  }

  toPersistable(state: any): unknown {
    return JSON.parse(JSON.stringify({ level: this.engine.level }));
  }

  fromPersistable(data: unknown): any {
    if (data && typeof data === "object" && "level" in data) {
      const s = data as { level: number };
      this.engine.load(s.level);
    } else {
      this.engine.load(0);
    }
    return this.state;
  }

  // Exposed for standalone view
  getEngine(): RoundaboutEngine {
    return this.engine;
  }

  snapshot(): any {
    return {
      level: this.engine.level,
      remaining: this.engine.remaining,
      crash: this.engine.crashPoint,
      cars: this.engine.cars.map(({ id, x, y, angle, color }) => ({ id, x, y, angle, color })),
    };
  }
}

export function useRoundaboutGame(deps: {
  persistence: IGamePersistence;
  haptics: IHaptics;
  audio: IAudio;
}) {
  const { persistence, haptics, audio } = deps;
  const engine = new RoundaboutEngineAdapter();
  const state = shallowRef(engine.initialize(persistence.load("roundabout")));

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
    send: () => {
      const { state: next, events } = engine.mutate({ type: "send" });
      state.value = next;
      for (const e of events) emit(e);
      return events;
    },

    start: () => {
      const { state: next, events } = engine.mutate({ type: "start" });
      state.value = next;
      for (const e of events) emit(e);
      return events;
    },

    tick: (dt: number) => {
      const { state: next, events } = engine.mutate({ type: "tick", payload: { dt } });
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
      persistence.save("roundabout", engine.state, 0, 0);
    },
  };

  return {
    state: state as Readonly<any>,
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
