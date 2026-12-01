export const TEN_COLS = 9;

export interface TenCoord {
  row: number;
  col: number;
}

export interface TenCrushState {
  grid: Array<Array<number | null>>;
  score: number;
  freeAppendsLeft: number;
  stage: number;
  cleared: boolean;
}

function cloneGrid(grid: Array<Array<number | null>>): Array<Array<number | null>> {
  return grid.map((r) => [...r]);
}

export function createTenCrushStage(
  stage = 1,
  rng: () => number = Math.random
): TenCrushState {
  const rows = 4;
  const grid: Array<Array<number | null>> = [];
  for (let r = 0; r < rows; r += 1) {
    const row: Array<number | null> = [];
    for (let c = 0; c < TEN_COLS; c += 1) {
      row.push(Math.floor(rng() * 9) + 1);
    }
    grid.push(row);
  }
  return {
    grid,
    score: 0,
    freeAppendsLeft: 5,
    stage,
    cleared: false,
  };
}

function valuesMatch(a: number, b: number): boolean {
  return a === b || a + b === 10;
}

/**
 * Checks if two coordinates have zero active numbers between them along
 * horizontal, vertical, diagonal, or row-wrap reading order.
 */
export function canMatchTenCrush(
  grid: Array<Array<number | null>>,
  a: TenCoord,
  b: TenCoord
): boolean {
  if (a.row === b.row && a.col === b.col) return false;
  const valA = grid[a.row]?.[a.col];
  const valB = grid[b.row]?.[b.col];
  if (valA === null || valA === undefined || valB === null || valB === undefined) {
    return false;
  }
  if (!valuesMatch(valA, valB)) return false;

  const dr = b.row - a.row;
  const dc = b.col - a.col;

  // Check straight line (horizontal, vertical, or 45-deg diagonal)
  const isStraight = dr === 0 || dc === 0 || Math.abs(dr) === Math.abs(dc);
  if (isStraight) {
    const stepR = Math.sign(dr);
    const stepC = Math.sign(dc);
    let r = a.row + stepR;
    let c = a.col + stepC;
    let clear = true;
    while (r !== b.row || c !== b.col) {
      if (grid[r][c] !== null) {
        clear = false;
        break;
      }
      r += stepR;
      c += stepC;
    }
    if (clear) return true;
  }

  // Check linear reading-order wrap (end of row r -> start of row r+1)
  const idxA = a.row * TEN_COLS + a.col;
  const idxB = b.row * TEN_COLS + b.col;
  const start = Math.min(idxA, idxB) + 1;
  const end = Math.max(idxA, idxB);

  for (let idx = start; idx < end; idx += 1) {
    const r = Math.floor(idx / TEN_COLS);
    const c = idx % TEN_COLS;
    if (grid[r][c] !== null) return false;
  }
  return true;
}

export function matchPairTenCrush(
  state: TenCrushState,
  a: TenCoord,
  b: TenCoord
): { state: TenCrushState; matched: boolean } {
  if (!canMatchTenCrush(state.grid, a, b)) {
    return { state, matched: false };
  }

  const nextGrid = cloneGrid(state.grid);
  nextGrid[a.row][a.col] = null;
  nextGrid[b.row][b.col] = null;

  // Collapse completely cleared rows
  const collapsed = nextGrid.filter((row) => row.some((cell) => cell !== null));
  const rowsCollapsed = nextGrid.length - collapsed.length;
  const cleared = collapsed.length === 0;

  return {
    matched: true,
    state: {
      ...state,
      grid: collapsed,
      score: state.score + 10 + rowsCollapsed * 25,
      cleared,
    },
  };
}

/**
 * Duplicates all remaining active digits onto the bottom of the board.
 */
export function appendRemainingTenCrush(
  state: TenCrushState,
  useFree: boolean
): { state: TenCrushState; appended: boolean } {
  if (state.cleared) return { state, appended: false };
  if (useFree && state.freeAppendsLeft <= 0) {
    return { state, appended: false };
  }

  const activeDigits: number[] = [];
  for (const row of state.grid) {
    for (const val of row) {
      if (val !== null) activeDigits.push(val);
    }
  }
  if (activeDigits.length === 0) return { state, appended: false };

  const nextGrid = cloneGrid(state.grid);
  // Fill trailing nulls in the last row first, or push new rows of 9
  for (let i = 0; i < activeDigits.length; i += TEN_COLS) {
    const slice: Array<number | null> = activeDigits.slice(i, i + TEN_COLS);
    while (slice.length < TEN_COLS) slice.push(null);
    nextGrid.push(slice);
  }

  return {
    appended: true,
    state: {
      ...state,
      grid: nextGrid,
      freeAppendsLeft: useFree ? state.freeAppendsLeft - 1 : state.freeAppendsLeft,
    },
  };
}

export function findHintPairTenCrush(
  grid: Array<Array<number | null>>
): [TenCoord, TenCoord] | null {
  const active: TenCoord[] = [];
  for (let r = 0; r < grid.length; r += 1) {
    for (let c = 0; c < TEN_COLS; c += 1) {
      if (grid[r][c] !== null) active.push({ row: r, col: c });
    }
  }

  for (let i = 0; i < active.length; i += 1) {
    for (let j = i + 1; j < active.length; j += 1) {
      if (canMatchTenCrush(grid, active[i], active[j])) {
        return [active[i], active[j]];
      }
    }
  }
  return null;
}
