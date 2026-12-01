export type Direction2048 = "up" | "down" | "left" | "right";

export interface Snapshot2048 {
  grid: number[][];
  score: number;
}

export interface State2048 {
  grid: number[][];
  score: number;
  history: Snapshot2048[];
  gameOver: boolean;
}

const GRID_SIZE = 4;
const MAX_HISTORY = 10;

function cloneGrid(grid: number[][]): number[][] {
  return grid.map((row) => [...row]);
}

function createEmptyGrid(): number[][] {
  return Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(0));
}

function spawnRandomTile(grid: number[][], rng: () => number = Math.random): void {
  const empty: Array<[number, number]> = [];
  for (let r = 0; r < GRID_SIZE; r += 1) {
    for (let c = 0; c < GRID_SIZE; c += 1) {
      if (grid[r][c] === 0) empty.push([r, c]);
    }
  }
  if (empty.length === 0) return;
  const [r, c] = empty[Math.floor(rng() * empty.length)];
  grid[r][c] = rng() < 0.9 ? 2 : 4;
}

/**
 * Slides and merges a single 1D line toward index 0.
 */
function slideLineLeft(line: number[]): { result: number[]; gained: number } {
  const nonZero = line.filter((v) => v !== 0);
  const merged: number[] = [];
  let gained = 0;

  for (let i = 0; i < nonZero.length; i += 1) {
    if (i + 1 < nonZero.length && nonZero[i] === nonZero[i + 1]) {
      const sum = nonZero[i] * 2;
      merged.push(sum);
      gained += sum;
      i += 1;
    } else {
      merged.push(nonZero[i]);
    }
  }

  while (merged.length < GRID_SIZE) {
    merged.push(0);
  }
  return { result: merged, gained };
}

function rotateClockwise(grid: number[][]): number[][] {
  const next = createEmptyGrid();
  for (let r = 0; r < GRID_SIZE; r += 1) {
    for (let c = 0; c < GRID_SIZE; c += 1) {
      next[c][GRID_SIZE - 1 - r] = grid[r][c];
    }
  }
  return next;
}

function gridsEqual(a: number[][], b: number[][]): boolean {
  for (let r = 0; r < GRID_SIZE; r += 1) {
    for (let c = 0; c < GRID_SIZE; c += 1) {
      if (a[r][c] !== b[r][c]) return false;
    }
  }
  return true;
}

/**
 * Returns true when all 16 cells are non-zero and no adjacent cells match.
 */
export function isGameOver2048(grid: number[][]): boolean {
  for (let r = 0; r < GRID_SIZE; r += 1) {
    for (let c = 0; c < GRID_SIZE; c += 1) {
      const val = grid[r][c];
      if (val === 0) return false;
      if (r + 1 < GRID_SIZE && grid[r + 1][c] === val) return false;
      if (c + 1 < GRID_SIZE && grid[r][c + 1] === val) return false;
    }
  }
  return true;
}

export function createInitial2048State(rng: () => number = Math.random): State2048 {
  const grid = createEmptyGrid();
  spawnRandomTile(grid, rng);
  spawnRandomTile(grid, rng);
  return {
    grid,
    score: 0,
    history: [],
    gameOver: false,
  };
}

const ROTATIONS_TO_LEFT: Record<Direction2048, number> = {
  left: 0,
  down: 1,
  right: 2,
  up: 3,
};

/**
 * Executes a cardinal move, pushing a 10-step undo snapshot if the board changed.
 */
export function move2048(
  state: State2048,
  direction: Direction2048,
  rng: () => number = Math.random
): { state: State2048; moved: boolean } {
  if (state.gameOver) return { state, moved: false };

  const rotations = ROTATIONS_TO_LEFT[direction];
  let working = cloneGrid(state.grid);
  for (let i = 0; i < rotations; i += 1) {
    working = rotateClockwise(working);
  }

  let gained = 0;
  const slid = working.map((row) => {
    const res = slideLineLeft(row);
    gained += res.gained;
    return res.result;
  });

  let restored = slid;
  for (let i = 0; i < (4 - rotations) % 4; i += 1) {
    restored = rotateClockwise(restored);
  }

  if (gridsEqual(state.grid, restored)) {
    return { state, moved: false };
  }

  spawnRandomTile(restored, rng);
  const nextHistory = [
    ...state.history.slice(-(MAX_HISTORY - 1)),
    { grid: cloneGrid(state.grid), score: state.score },
  ];

  return {
    moved: true,
    state: {
      grid: restored,
      score: state.score + gained,
      history: nextHistory,
      gameOver: isGameOver2048(restored),
    },
  };
}

export function undo2048(state: State2048): State2048 | null {
  if (state.history.length === 0) return null;
  const last = state.history[state.history.length - 1];
  return {
    grid: cloneGrid(last.grid),
    score: last.score,
    history: state.history.slice(0, -1),
    gameOver: false,
  };
}

export function hammerTile2048(
  state: State2048,
  row: number,
  col: number
): State2048 | null {
  if (state.grid[row]?.[col] === 0) return null;
  const nextGrid = cloneGrid(state.grid);
  nextGrid[row][col] = 0;
  return {
    grid: nextGrid,
    score: state.score,
    history: [
      ...state.history.slice(-(MAX_HISTORY - 1)),
      { grid: cloneGrid(state.grid), score: state.score },
    ],
    gameOver: isGameOver2048(nextGrid),
  };
}
