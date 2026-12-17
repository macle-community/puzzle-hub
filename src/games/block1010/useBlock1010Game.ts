/**
 * @fileoverview Layer 3 composable for block1010.
 */

import { shallowRef } from "vue";
import type { GameEvent, IGameEngine, IGamePersistence, IHaptics } from "@/games/contracts";
import type { Block1010State } from "./types";
import {
  createInitial1010State,
  placePiece1010,
  refreshHand1010,
  bomb3x3_1010,
  canAnyPieceFit,
} from "./engine";

class Block1010EngineAdapter implements IGameEngine<Block1010State> {
  private _state: Block1010State;

  constructor() {
    this._state = createInitial1010State();
  }

  get state(): Block1010State {
    return this._state;
  }

  initialize(saved?: unknown): Block1010State {
    if (saved && typeof saved === "object" && "grid" in saved) {
      const s = saved as Partial<Block1010State>;
      return {
        grid: s.grid ?? createInitial1010State().grid,
        hand: s.hand ?? createInitial1010State().hand,
        score: s.score ?? 0,
        gameOver: s.gameOver ?? false,
      };
    }
    return createInitial1010State();
  }

  mutate(action: { type: string; payload?: unknown }): {
    state: Block1010State;
    events: GameEvent[];
  } {
    const events: GameEvent[] = [];

    switch (action.type) {
      case "place": {
        const { handIdx, baseRow, baseCol } = (action.payload ?? {}) as {
          handIdx: number;
          baseRow: number;
          baseCol: number;
        };
        const res = placePiece1010(this._state, handIdx, baseRow, baseCol);
        if (res.placed) {
          this._state = res.state;
          if (this._state.gameOver) {
            events.push({ type: "game-over" });
          }
        }
        break;
      }
      case "refresh": {
        this._state = refreshHand1010(this._state);
        events.push({ type: "move" });
        break;
      }
      case "bomb": {
        const { centerRow, centerCol } = (action.payload ?? {}) as {
          centerRow: number;
          centerCol: number;
        };
        this._state = bomb3x3_1010(this._state, centerRow, centerCol);
        if (this._state.gameOver) {
          events.push({ type: "game-over" });
        }
        break;
      }
      case "restart":
        this._state = createInitial1010State();
        events.push({ type: "restart" });
        break;
      default:
        throw new Error(`Unknown block1010 action: ${action.type}`);
    }

    return { state: this._state, events };
  }

  toPersistable(state: Block1010State): unknown {
    return JSON.parse(JSON.stringify(state));
  }

  fromPersistable(data: unknown): Block1010State {
    return data as Block1010State;
  }
}

export function useBlock1010Game(deps: {
  persistence: IGamePersistence;
  haptics: IHaptics;
}) {
  const { persistence, haptics } = deps;
  const engine = new Block1010EngineAdapter();
  const state = shallowRef<Block1010State>(engine.initialize(persistence.load("block1010")));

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
    place: (handIdx: number, baseRow: number, baseCol: number) => {
      const { state: next, events } = engine.mutate({
        type: "place",
        payload: { handIdx, baseRow, baseCol },
      });
      state.value = next;
      for (const e of events) emit(e);
      return events;
    },

    refresh: () => {
      const { state: next, events } = engine.mutate({ type: "refresh" });
      state.value = next;
      for (const e of events) emit(e);
      return events;
    },

    bomb: (centerRow: number, centerCol: number) => {
      const { state: next, events } = engine.mutate({
        type: "bomb",
        payload: { centerRow, centerCol },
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
      persistence.save("block1010", engine.state, engine.state.score, 1);
    },
  };

  return {
    state: state as Readonly<Block1010State>,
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
