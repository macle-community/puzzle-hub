import levelsData from "./levels.json";

export type ColorCode = string;
export const TUBE_CAPACITY = 4;

export interface WaterSortState {
  level: number;
  tubes: ColorCode[][];
  history: ColorCode[][][];
  moves: number;
  solved: boolean;
}

const LEVELS = levelsData as ColorCode[][][];

export const COLOR_PALETTE: Record<string, string> = {
  R: "#EF4444",
  B: "#3B82F6",
  G: "#10B981",
  Y: "#F59E0B",
  P: "#8B5CF6",
  O: "#F97316",
};

export function cloneTubes(tubes: ColorCode[][]): ColorCode[][] {
  return tubes.map((t) => [...t]);
}

export function isTubeComplete(tube: ColorCode[]): boolean {
  if (tube.length === 0) return true;
  if (tube.length !== TUBE_CAPACITY) return false;
  return tube.every((c) => c === tube[0]);
}

export function isWaterSortSolved(tubes: ColorCode[][]): boolean {
  return tubes.every(isTubeComplete);
}

/**
 * Generates or loads a pre-validated solvable level (cycling/shuffling deterministically above base levels).
 */
export function createWaterSortLevel(level: number): WaterSortState {
  const baseIdx = (Math.max(1, level) - 1) % LEVELS.length;
  const tubes = cloneTubes(LEVELS[baseIdx]);
  return {
    level: Math.max(1, level),
    tubes,
    history: [],
    moves: 0,
    solved: false,
  };
}

export function canPour(
  tubes: ColorCode[][],
  fromIdx: number,
  toIdx: number
): boolean {
  if (fromIdx === toIdx) return false;
  const src = tubes[fromIdx];
  const dst = tubes[toIdx];
  if (!src || !dst || src.length === 0 || dst.length >= TUBE_CAPACITY) {
    return false;
  }
  if (dst.length === 0) return true;
  return src[src.length - 1] === dst[dst.length - 1];
}

/**
 * Pours contiguous matching top segments from source tube to destination tube.
 */
export interface PourBall {
  /** Index of the source tube the ball came from. */
  from: number;
  /** Index of the destination tube the ball landed in. */
  to: number;
  /** Height index (0 = bottom) the ball settled at inside the destination tube. */
  height: number;
  /** Ball color. */
  color: ColorCode;
}

export function pourWater(
  state: WaterSortState,
  fromIdx: number,
  toIdx: number
): { state: WaterSortState; poured: boolean; balls: PourBall[] } {
  if (!canPour(state.tubes, fromIdx, toIdx)) {
    return { state, poured: false, balls: [] };
  }

  const nextTubes = cloneTubes(state.tubes);
  const src = nextTubes[fromIdx];
  const dst = nextTubes[toIdx];
  const color = src[src.length - 1];

  const balls: PourBall[] = [];

  while (
    src.length > 0 &&
    dst.length < TUBE_CAPACITY &&
    src[src.length - 1] === color
  ) {
    const ball = src.pop() as ColorCode;
    dst.push(ball);
    balls.push({ from: fromIdx, to: toIdx, height: dst.length - 1, color: ball });
  }

  return {
    poured: true,
    state: {
      level: state.level,
      tubes: nextTubes,
      history: [...state.history.slice(-19), cloneTubes(state.tubes)],
      moves: state.moves + 1,
      solved: isWaterSortSolved(nextTubes),
    },
    balls,
  };
}

export function undoWaterSort(state: WaterSortState): WaterSortState | null {
  if (state.history.length === 0) return null;
  const prev = state.history[state.history.length - 1];
  return {
    level: state.level,
    tubes: cloneTubes(prev),
    history: state.history.slice(0, -1),
    moves: Math.max(0, state.moves - 1),
    solved: false,
  };
}

export function addExtraTube(state: WaterSortState): WaterSortState {
  return {
    ...state,
    history: [...state.history.slice(-19), cloneTubes(state.tubes)],
    tubes: [...cloneTubes(state.tubes), []],
  };
}
