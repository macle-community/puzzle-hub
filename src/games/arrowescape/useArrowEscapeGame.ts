/**
 * @fileoverview Layer 3 composable for arrowescape.
 *
 * Wraps the pure domain engine (engine.ts) with infrastructure adapters
 * (GameStore persistence, IHaptics). Returns an IViewComposable surface
 * that views consume via createViewGuard.
 *
 * No uni.* API calls here — delegates to injected adapters.
 */

import { shallowRef } from "vue";
import type { GameEvent, IGameEngine, IGamePersistence, IHaptics } from "@/games/contracts";
import type { Arrow, Puzzle } from "./types";
import {
  blockedAt,
  generate,
  removeArrow,
  reset,
  sizeForLevel,
  tipAt,
} from "./engine";

interface Look {
  offset: number;
  busy: boolean;
  gone: boolean;
  bad: boolean;
  hint: boolean;
}

class ArrowEscapeEngineAdapter implements IGameEngine<Puzzle> {
  private puzzle: Puzzle;
  private looks: Look[];
  private hearts: number;
  private hints: number;
  private gameId: number;

  constructor() {
    const { w, h } = sizeForLevel(62);
    this.puzzle = generate(w, h);
    this.looks = this.puzzle.arrows.map(() => ({
      offset: 0,
      busy: false,
      gone: false,
      bad: false,
      hint: false,
    }));
    this.hearts = 3;
    this.hints = 3;
    this.gameId = 0;
  }

  get state(): Puzzle {
    return this.puzzle;
  }

  initialize(saved?: unknown): Puzzle {
    if (saved && typeof saved === "object" && "level" in saved) {
      const s = saved as { level: number };
      const { w, h } = sizeForLevel(s.level);
      this.puzzle = generate(w, h);
      this.looks = this.puzzle.arrows.map(() => ({
        offset: 0,
        busy: false,
        gone: false,
        bad: false,
        hint: false,
      }));
      this.hearts = 3;
      this.hints = 3;
      this.gameId++;
      return this.puzzle;
    }
    return this.puzzle;
  }

  mutate(action: { type: string; payload?: unknown }): {
    state: Puzzle;
    events: GameEvent[];
  } {
    const events: GameEvent[] = [];

    switch (action.type) {
      case "tap-arrow": {
        const { id } = (action.payload ?? {}) as { id: number };
        const look = this.looks[id];
        const arrow = this.puzzle.arrows[id];
        if (!look || !arrow || look.busy || this.hearts <= 0) break;

        look.busy = true;
        look.hint = false;
        const stop = blockedAt(this.puzzle, arrow);

        if (stop < 0) {
          removeArrow(this.puzzle, arrow);
          look.bad = false;
          look.gone = true;
          events.push({ type: "exit" });
        } else {
          this.hearts--;
          look.bad = true;
          events.push({ type: "crash" });
        }
        break;
      }
      case "restart": {
        reset(this.puzzle);
        this.looks = this.puzzle.arrows.map(() => ({
          offset: 0,
          busy: false,
          gone: false,
          bad: false,
          hint: false,
        }));
        this.hearts = 3;
        this.hints = 3;
        this.gameId++;
        events.push({ type: "restart" });
        break;
      }
      case "load-level": {
        const { level } = (action.payload ?? {}) as { level: number };
        const { w, h } = sizeForLevel(level);
        this.puzzle = generate(w, h);
        this.looks = this.puzzle.arrows.map(() => ({
          offset: 0,
          busy: false,
          gone: false,
          bad: false,
          hint: false,
        }));
        this.hearts = 3;
        this.hints = 3;
        this.gameId++;
        break;
      }
      case "show-hint": {
        const a = this.puzzle.arrows.find(
          (item) => item.alive && blockedAt(this.puzzle, item) < 0
        );
        if (a && this.hints > 0) {
          this.hints--;
          const look = this.looks[a.id];
          if (look) look.hint = true;
        }
        break;
      }
      default:
        throw new Error(`Unknown arrowescape action: ${action.type}`);
    }

    return { state: this.puzzle, events };
  }

  toPersistable(state: Puzzle): unknown {
    return JSON.parse(JSON.stringify(state));
  }

  fromPersistable(data: unknown): Puzzle {
    return data as Puzzle;
  }

  // Exposed for the standalone view to access animation state
  getLooks(): Look[] {
    return this.looks;
  }

  getHearts(): number {
    return this.hearts;
  }

  getHints(): number {
    return this.hints;
  }

  setLooks(looks: Look[]): void {
    this.looks = looks;
  }

  setHearts(hearts: number): void {
    this.hearts = hearts;
  }

  setHints(hints: number): void {
    this.hints = hints;
  }
}

export function useArrowEscapeGame(deps: {
  persistence: IGamePersistence;
  haptics: IHaptics;
}) {
  const { persistence, haptics } = deps;
  const engine = new ArrowEscapeEngineAdapter();
  const state = shallowRef<Puzzle>(engine.initialize(persistence.load("arrowescape")));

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
    tapArrow: (id: number) => {
      const { state: next, events } = engine.mutate({
        type: "tap-arrow",
        payload: { id },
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

    loadLevel: (level: number) => {
      const { state: next, events } = engine.mutate({
        type: "load-level",
        payload: { level },
      });
      state.value = next;
      for (const e of events) emit(e);
      return events;
    },

    showHint: () => {
      const { state: next, events } = engine.mutate({ type: "show-hint" });
      state.value = next;
      for (const e of events) emit(e);
      return events;
    },

    save: () => {
      persistence.save("arrowescape", engine.state, 0, 0);
    },
  };

  return {
    state: state as Readonly<Puzzle>,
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
