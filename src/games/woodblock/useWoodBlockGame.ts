/**
 * @fileoverview Layer 3 composable for woodblock.
 */

import { shallowRef } from "vue";
import type { GameEvent, IGameEngine, IGamePersistence, IHaptics } from "@/games/contracts";
import type { WoodBlockState } from "./types";
import {
  createInitialWoodBlockState,
  placeWoodPiece,
  removeWoodPiece,
  addWoodTimeBoost,
  applyWoodHint,
  tickWoodTimer,
  type WoodPieceDef,
} from "./engine";

class WoodBlockEngineAdapter implements IGameEngine<WoodBlockState> {
  private _state: WoodBlockState;

  constructor() {
    this._state = createInitialWoodBlockState(1, 0);
  }

  get state(): WoodBlockState {
    return this._state;
  }

  initialize(saved?: unknown): WoodBlockState {
    if (saved && typeof saved === "object" && "grid" in saved) {
      const s = saved as Partial<WoodBlockState>;
      return {
        level: s.level ?? 1,
        rows: s.rows ?? 5,
        cols: s.cols ?? 5,
        grid: s.grid ?? [],
        pieces: s.pieces ?? [],
        placed: s.placed ?? {},
        timeLimit: s.timeLimit ?? 60,
        timeLeft: s.timeLeft ?? 60,
        score: s.score ?? 0,
        won: s.won ?? false,
        timeUp: s.timeUp ?? false,
      };
    }
    return createInitialWoodBlockState(1, 0);
  }

  mutate(action: { type: string; payload?: unknown }): {
    state: WoodBlockState;
    events: GameEvent[];
  } {
    const events: GameEvent[] = [];

    switch (action.type) {
      case "place": {
        const { pieceId, row, col } = (action.payload ?? {}) as {
          pieceId: string;
          row: number;
          col: number;
        };
        const res = placeWoodPiece(this._state, pieceId, row, col);
        if (res.placed) {
          this._state = res.state;
          if (res.won) {
            events.push({ type: "daily-complete" });
          }
        }
        break;
      }
      case "restart": {
        this._state = createInitialWoodBlockState(this._state.level, this._state.score);
        events.push({ type: "restart" });
        break;
      }
      case "next-level": {
        this._state = createInitialWoodBlockState(this._state.level + 1, this._state.score);
        events.push({ type: "next-level" });
        break;
      }
      default:
        throw new Error(`Unknown woodblock action: ${action.type}`);
    }

    return { state: this._state, events };
  }

  toPersistable(state: WoodBlockState): unknown {
    return JSON.parse(JSON.stringify(state));
  }

  fromPersistable(data: unknown): WoodBlockState {
    return data as WoodBlockState;
  }
}

export function useWoodBlockGame(deps: {
  persistence: IGamePersistence;
  haptics: IHaptics;
}) {
  const { persistence, haptics } = deps;
  const engine = new WoodBlockEngineAdapter();
  const state = shallowRef<WoodBlockState>(engine.initialize(persistence.load("woodblock")));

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
    place: (pieceId: string, row: number, col: number) => {
      const { state: next, events } = engine.mutate({
        type: "place",
        payload: { pieceId, row, col },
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

    nextLevel: () => {
      const { state: next, events } = engine.mutate({ type: "next-level" });
      state.value = next;
      for (const e of events) emit(e);
      return events;
    },

    save: () => {
      persistence.save("woodblock", engine.state, engine.state.score, engine.state.level);
    },
  };

  return {
    state: state as Readonly<WoodBlockState>,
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
