/**
 * @fileoverview Layer 3 composable for link2248.
 *
 * Wraps the pure domain engine (engine.ts) with infrastructure adapters
 * (GameStore persistence, IHaptics). Returns an IViewComposable surface
 * that views consume via createViewGuard.
 *
 * No uni.* API calls here — delegates to injected adapters.
 */

import { shallowRef } from "vue";
import type { GameEvent, IGameEngine, IGamePersistence, IHaptics } from "@/games/contracts";
import type { Link2248State, LinkCoord } from "./types";
import {
  createInitial2248State,
  commitChain2248,
  swapTiles2248,
  smashTile2248,
} from "./engine";

class Link2248EngineAdapter implements IGameEngine<Link2248State> {
  private _state: Link2248State;

  constructor() {
    this._state = createInitial2248State();
  }

  get state(): Link2248State {
    return this._state;
  }

  initialize(saved?: unknown): Link2248State {
    if (saved && typeof saved === "object" && "grid" in saved) {
      const s = saved as Partial<Link2248State>;
      return {
        grid: s.grid ?? createInitial2248State().grid,
        score: s.score ?? 0,
        maxTile: s.maxTile ?? 32,
      };
    }
    return createInitial2248State();
  }

  mutate(action: { type: string; payload?: unknown }): {
    state: Link2248State;
    events: GameEvent[];
  } {
    const events: GameEvent[] = [];

    switch (action.type) {
      case "commit-chain": {
        const { chain } = (action.payload ?? {}) as { chain: LinkCoord[] };
        const res = commitChain2248(this._state, chain);
        if (res.mergedValue > 0) {
          this._state = res.state;
          events.push({ type: "move" });
        }
        break;
      }
      case "swap": {
        const { a, b } = (action.payload ?? {}) as { a: LinkCoord; b: LinkCoord };
        this._state = swapTiles2248(this._state, a, b);
        break;
      }
      case "smash": {
        const { target } = (action.payload ?? {}) as { target: LinkCoord };
        this._state = smashTile2248(this._state, target);
        break;
      }
      case "restart":
        this._state = createInitial2248State();
        events.push({ type: "restart" });
        break;
      default:
        throw new Error(`Unknown link2248 action: ${action.type}`);
    }

    return { state: this._state, events };
  }

  toPersistable(state: Link2248State): unknown {
    return JSON.parse(JSON.stringify(state));
  }

  fromPersistable(data: unknown): Link2248State {
    return data as Link2248State;
  }
}

export function useLink2248Game(deps: {
  persistence: IGamePersistence;
  haptics: IHaptics;
}) {
  const { persistence, haptics } = deps;
  const engine = new Link2248EngineAdapter();
  const state = shallowRef<Link2248State>(engine.initialize(persistence.load("link2248")));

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
    commitChain: (chain: LinkCoord[]) => {
      const { state: next, events } = engine.mutate({
        type: "commit-chain",
        payload: { chain },
      });
      state.value = next;
      for (const e of events) emit(e);
      return events;
    },

    swap: (a: LinkCoord, b: LinkCoord) => {
      const { state: next, events } = engine.mutate({ type: "swap", payload: { a, b } });
      state.value = next;
      for (const e of events) emit(e);
      return events;
    },

    smash: (target: LinkCoord) => {
      const { state: next, events } = engine.mutate({ type: "smash", payload: { target } });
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
      persistence.save("link2248", engine.state, engine.state.score, 1);
    },
  };

  return {
    state: state as Readonly<Link2248State>,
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
