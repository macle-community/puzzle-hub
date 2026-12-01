import {
  createInitial2048State,
  isGameOver2048,
  move2048,
  undo2048,
  type Direction2048,
  type State2048,
} from "@/games/g2048/engine";

export type SumBreakDirection = Direction2048;
export type SumBreakState = State2048;

export const createInitialSumBreakState = createInitial2048State;
export const moveSumBreak = move2048;
export const undoSumBreak = undo2048;
export const isGameOverSumBreak = isGameOver2048;

/**
 * Evaluates all 4 cardinal moves and returns the direction yielding
 * the highest immediate merge score.
 */
export function findBestSumBreakDirection(
  state: SumBreakState
): SumBreakDirection | null {
  const dirs: SumBreakDirection[] = ["up", "down", "left", "right"];
  let bestDir: SumBreakDirection | null = null;
  let bestGain = -1;

  for (const dir of dirs) {
    const res = move2048(state, dir, () => 0.5);
    if (!res.moved) continue;
    const gain = res.state.score - state.score;
    if (gain > bestGain) {
      bestGain = gain;
      bestDir = dir;
    }
  }
  return bestDir;
}
