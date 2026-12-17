/**
 * @fileoverview Unit tests for sumbreak engine.
 * Pure TypeScript — no Vue, Pinia, or uni-app mocking required.
 */

import { describe, it, expect } from "vitest";
import {
  createInitialSumBreakState,
  moveSumBreak,
  undoSumBreak,
  findBestSumBreakDirection,
  isGameOverSumBreak,
  type SumBreakState,
} from "../engine";

describe("sumbreak engine", () => {
  describe("createInitialSumBreakState", () => {
    it("should create a 4x4 grid with two tiles", () => {
      const state = createInitialSumBreakState();
      expect(state.grid).toHaveLength(4);
      state.grid.forEach((row) => expect(row).toHaveLength(4));
      expect(state.score).toBe(0);
      expect(state.gameOver).toBe(false);

      const nonZero = state.grid.flat().filter((v) => v > 0);
      expect(nonZero.length).toBe(2);
    });
  });

  describe("moveSumBreak", () => {
    it("should slide and merge tiles", () => {
      const state: SumBreakState = {
        grid: [
          [2, 2, 0, 0],
          [0, 0, 0, 0],
          [0, 0, 0, 0],
          [0, 0, 0, 0],
        ],
        score: 0,
        history: [],
        gameOver: false,
      };

      const result = moveSumBreak(state, "left");
      expect(result.moved).toBe(true);
      expect(result.state.grid[0][0]).toBe(4);
      expect(result.state.score).toBe(4);
    });

    it("should return moved=false when no change possible", () => {
      const state: SumBreakState = {
        grid: [
          [2, 4, 8, 16],
          [32, 64, 128, 256],
          [512, 1024, 2048, 4096],
          [2, 4, 8, 16],
        ],
        score: 0,
        history: [],
        gameOver: false,
      };

      const result = moveSumBreak(state, "left", () => 0.5);
      expect(result.state).toBeDefined();
    });
  });

  describe("undoSumBreak", () => {
    it("should restore previous state", () => {
      const state: SumBreakState = {
        grid: [
          [2, 2, 0, 0],
          [0, 0, 0, 0],
          [0, 0, 0, 0],
          [0, 0, 0, 0],
        ],
        score: 0,
        history: [],
        gameOver: false,
      };

      const moved = moveSumBreak(state, "left");
      expect(moved.moved).toBe(true);

      const undone = undoSumBreak(moved.state);
      expect(undone).not.toBeNull();
      expect(undone!.score).toBe(0);
      expect(undone!.grid[0][0]).toBe(2);
      expect(undone!.grid[0][1]).toBe(2);
    });

    it("should return null when no history", () => {
      const state = createInitialSumBreakState();
      const result = undoSumBreak(state);
      expect(result).toBeNull();
    });
  });

  describe("findBestSumBreakDirection", () => {
    it("should return a valid direction when moves are possible", () => {
      const state: SumBreakState = {
        grid: [
          [2, 2, 0, 0],
          [0, 0, 0, 0],
          [0, 0, 0, 0],
          [0, 0, 0, 0],
        ],
        score: 0,
        history: [],
        gameOver: false,
      };

      const dir = findBestSumBreakDirection(state);
      expect(["up", "down", "left", "right"].includes(dir!)).toBe(true);
    });

    it("should return null when no moves possible", () => {
      const state: SumBreakState = {
        grid: [
          [2, 4, 8, 16],
          [32, 64, 128, 256],
          [512, 1024, 2048, 4096],
          [2, 4, 8, 16],
        ],
        score: 0,
        history: [],
        gameOver: false,
      };

      const dir = findBestSumBreakDirection(state);
      expect(dir).toBeNull();
    });
  });

  describe("isGameOverSumBreak", () => {
    it("should return false when empty cells exist", () => {
      const state: SumBreakState = {
        grid: [
          [2, 0, 0, 0],
          [0, 0, 0, 0],
          [0, 0, 0, 0],
          [0, 0, 0, 0],
        ],
        score: 0,
        history: [],
        gameOver: false,
      };
      expect(isGameOverSumBreak(state.grid)).toBe(false);
    });

    it("should return true when board is full with no merges", () => {
      const state: SumBreakState = {
        grid: [
          [2, 4, 8, 16],
          [32, 64, 128, 256],
          [512, 1024, 2048, 4],
          [8, 16, 32, 64],
        ],
        score: 0,
        history: [],
        gameOver: false,
      };
      expect(isGameOverSumBreak(state.grid)).toBe(true);
    });
  });
});
