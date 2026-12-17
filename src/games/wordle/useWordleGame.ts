/**
 * @fileoverview Layer 3 composable for wordle.
 */

import { shallowRef } from "vue";
import type { GameEvent, IGameEngine, IGamePersistence, IHaptics } from "@/games/contracts";
import type { WordleState } from "./types";
import {
  createWordleGame,
  appendWordleChar,
  backspaceWordle,
  submitWordleGuess,
  revealWordleHintLetter,
  evaluateWordleGuess,
} from "./engine";

class WordleEngineAdapter implements IGameEngine<WordleState> {
  private _state: WordleState;

  constructor() {
    this._state = createWordleGame("en", 1);
  }

  get state(): WordleState {
    return this._state;
  }

  initialize(saved?: unknown): WordleState {
    if (saved && typeof saved === "object" && "target" in saved) {
      const s = saved as Partial<WordleState>;
      return {
        lang: s.lang ?? "en",
        level: s.level ?? 1,
        target: s.target ?? "",
        wordLength: s.wordLength ?? 5,
        maxGuesses: s.maxGuesses ?? 6,
        guesses: s.guesses ?? [],
        currentGuess: s.currentGuess ?? "",
        won: s.won ?? false,
        gameOver: s.gameOver ?? false,
      };
    }
    return createWordleGame("en", 1);
  }

  mutate(action: { type: string; payload?: unknown }): {
    state: WordleState;
    events: GameEvent[];
  } {
    const events: GameEvent[] = [];

    switch (action.type) {
      case "append-char": {
        const char = (action.payload ?? "") as string;
        this._state = appendWordleChar(this._state, char);
        break;
      }
      case "backspace": {
        this._state = backspaceWordle(this._state);
        break;
      }
      case "submit": {
        const res = submitWordleGuess(this._state);
        this._state = res.state;
        if (res.submitted) {
          if (this._state.won) {
            events.push({ type: "daily-complete" });
          }
          if (this._state.gameOver) {
            events.push({ type: "game-over" });
          }
        }
        break;
      }
      case "hint": {
        const hint = revealWordleHintLetter(this._state);
        if (hint) {
          events.push({ type: "hint", payload: hint });
        }
        break;
      }
      case "restart":
        this._state = createWordleGame(this._state.lang, this._state.level);
        events.push({ type: "restart" });
        break;
      case "next-level":
        const nextLvl = this._state.won ? this._state.level + 1 : this._state.level;
        this._state = createWordleGame(this._state.lang, nextLvl);
        events.push({ type: "next-level" });
        break;
      case "switch-lang": {
        const lang = (action.payload ?? "en") as "en" | "am";
        this._state = createWordleGame(lang, 1);
        events.push({ type: "switch-lang" });
        break;
      }
      default:
        throw new Error(`Unknown wordle action: ${action.type}`);
    }

    return { state: this._state, events };
  }

  toPersistable(state: WordleState): unknown {
    return JSON.parse(JSON.stringify(state));
  }

  fromPersistable(data: unknown): WordleState {
    return data as WordleState;
  }
}

export function useWordleGame(deps: {
  persistence: IGamePersistence;
  haptics: IHaptics;
}) {
  const { persistence, haptics } = deps;
  const engine = new WordleEngineAdapter();
  const state = shallowRef<WordleState>(engine.initialize(persistence.load("wordle")));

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
    appendChar: (char: string) => {
      const { state: next, events } = engine.mutate({ type: "append-char", payload: char });
      state.value = next;
      for (const e of events) emit(e);
      return events;
    },

    backspace: () => {
      const { state: next, events } = engine.mutate({ type: "backspace" });
      state.value = next;
      for (const e of events) emit(e);
      return events;
    },

    submit: () => {
      const { state: next, events } = engine.mutate({ type: "submit" });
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

    switchLang: (lang: "en" | "am") => {
      const { state: next, events } = engine.mutate({ type: "switch-lang", payload: lang });
      state.value = next;
      for (const e of events) emit(e);
      return events;
    },

    save: () => {
      persistence.save("wordle", engine.state, engine.state.level, engine.state.level);
    },
  };

  return {
    state: state as Readonly<WordleState>,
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
