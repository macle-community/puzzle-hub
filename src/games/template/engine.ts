/**
 * @fileoverview Reference implementation: Layer 2 domain engine for a game.
 *
 * This file shows the TARGET pattern. It is pure TypeScript — zero imports
 * from Vue, Pinia, or uni-app. It is fully unit-testable without mocking.
 */

export type Direction = "up" | "down" | "left" | "right";

export interface Cell {
  row: number;
  col: number;
  value: number;
}

export interface GameState {
  grid: number[][];
  score: number;
  level: number;
  gameOver: boolean;
  solved: boolean;
}

export interface GameAction {
  type: "move" | "undo" | "restart" | "next-level";
  payload?: unknown;
}

export interface GameEvent {
  type: "move" | "daily-complete" | "need-coins";
  payload?: unknown;
}

/** Pure engine — no Vue, no Pinia, no uni-app. */
export class ExampleEngine {
  private state: GameState;

  constructor(initial?: Partial<GameState>) {
    this.state = {
      grid: Array.from({ length: 4 }, () => Array(4).fill(0)),
      score: 0,
      level: 1,
      gameOver: false,
      solved: false,
      ...initial,
    };
  }

  get snapshot(): GameState {
    return this.state;
  }

  mutate(action: GameAction): { state: GameState; events: GameEvent[] } {
    const events: GameEvent[] = [];

    switch (action.type) {
      case "move":
        // ... pure logic, return new state
        break;
      case "undo":
        // ...
        break;
      case "restart":
        // ...
        break;
      default:
        throw new Error(`Unknown action: ${action.type}`);
    }

    return { state: this.state, events };
  }

  toPersistable(): unknown {
    return JSON.parse(JSON.stringify(this.state)); // deep clone
  }

  fromPersistable(data: unknown): GameState {
    return data as GameState;
  }
}
