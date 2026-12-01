export const LINK_ROWS = 7;
export const LINK_COLS = 5;

export interface LinkCoord {
  row: number;
  col: number;
}

export interface Link2248State {
  grid: number[][];
  score: number;
  maxTile: number;
}

const SPAWN_POOL = [2, 4, 8, 16, 32];

function randomTile(rng: () => number = Math.random): number {
  return SPAWN_POOL[Math.floor(rng() * SPAWN_POOL.length)];
}

function cloneGrid(grid: number[][]): number[][] {
  return grid.map((r) => [...r]);
}

export function createInitial2248State(
  rng: () => number = Math.random
): Link2248State {
  const grid = Array.from({ length: LINK_ROWS }, () =>
    Array.from({ length: LINK_COLS }, () => randomTile(rng))
  );
  return {
    grid,
    score: 0,
    maxTile: 32,
  };
}

export function isAdjacent8Way(a: LinkCoord, b: LinkCoord): boolean {
  const dr = Math.abs(a.row - b.row);
  const dc = Math.abs(a.col - b.col);
  return (dr > 0 || dc > 0) && dr <= 1 && dc <= 1;
}

/**
 * Validates adding `next` to an existing chain:
 * T1 === T0, and Tk === T(k-1) OR Tk === T(k-1) * 2.
 */
export function canExtendChain(
  grid: number[][],
  chain: LinkCoord[],
  next: LinkCoord
): boolean {
  if (chain.length === 0) return true;
  if (chain.some((p) => p.row === next.row && p.col === next.col)) {
    return false;
  }

  const prev = chain[chain.length - 1];
  if (!isAdjacent8Way(prev, next)) return false;

  const prevVal = grid[prev.row][prev.col];
  const nextVal = grid[next.row][next.col];

  if (chain.length === 1) {
    return nextVal === prevVal;
  }
  return nextVal === prevVal || nextVal === prevVal * 2;
}

/**
 * Rounds/snaps the chain sum up to the nearest power of 2.
 */
export function snapToPowerOf2(sum: number): number {
  let p = 2;
  while (p < sum) {
    p *= 2;
  }
  return p;
}

export function previewChainResult(
  grid: number[][],
  chain: LinkCoord[]
): number {
  if (chain.length < 2) return 0;
  const sum = chain.reduce((acc, pt) => acc + grid[pt.row][pt.col], 0);
  return snapToPowerOf2(sum);
}

function applyGravityAndRefill(
  grid: number[][],
  rng: () => number = Math.random
): number[][] {
  const next = cloneGrid(grid);
  for (let c = 0; c < LINK_COLS; c += 1) {
    const colVals: number[] = [];
    for (let r = LINK_ROWS - 1; r >= 0; r -= 1) {
      if (next[r][c] > 0) colVals.push(next[r][c]);
    }
    let writeRow = LINK_ROWS - 1;
    for (const v of colVals) {
      next[writeRow][c] = v;
      writeRow -= 1;
    }
    while (writeRow >= 0) {
      next[writeRow][c] = randomTile(rng);
      writeRow -= 1;
    }
  }
  return next;
}

export function commitChain2248(
  state: Link2248State,
  chain: LinkCoord[],
  rng: () => number = Math.random
): { state: Link2248State; mergedValue: number } {
  if (chain.length < 2) return { state, mergedValue: 0 };

  const mergedValue = previewChainResult(state.grid, chain);
  const nextGrid = cloneGrid(state.grid);

  for (let i = 0; i < chain.length - 1; i += 1) {
    const pt = chain[i];
    nextGrid[pt.row][pt.col] = 0;
  }
  const finalPt = chain[chain.length - 1];
  nextGrid[finalPt.row][finalPt.col] = mergedValue;

  const settled = applyGravityAndRefill(nextGrid, rng);
  return {
    mergedValue,
    state: {
      grid: settled,
      score: state.score + mergedValue,
      maxTile: Math.max(state.maxTile, mergedValue),
    },
  };
}

export function swapTiles2248(
  state: Link2248State,
  a: LinkCoord,
  b: LinkCoord
): Link2248State {
  const nextGrid = cloneGrid(state.grid);
  const temp = nextGrid[a.row][a.col];
  nextGrid[a.row][a.col] = nextGrid[b.row][b.col];
  nextGrid[b.row][b.col] = temp;
  return { ...state, grid: nextGrid };
}

export function smashTile2248(
  state: Link2248State,
  target: LinkCoord,
  rng: () => number = Math.random
): Link2248State {
  const nextGrid = cloneGrid(state.grid);
  nextGrid[target.row][target.col] = 0;
  return {
    ...state,
    grid: applyGravityAndRefill(nextGrid, rng),
  };
}
