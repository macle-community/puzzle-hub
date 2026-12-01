import { WOOD_LEVELS, type WoodLevelDef, type WoodPieceDef } from "./levels";

export const WALL_CELL = "__WALL__";

export interface WoodBlockState {
  level: number;
  rows: number;
  cols: number;
  /** WALL_CELL = wooden border, null = empty cavity cell, pieceId = filled */
  grid: Array<Array<string | null>>;
  pieces: WoodPieceDef[];
  placed: Record<string, { row: number; col: number }>;
  timeLimit: number;
  timeLeft: number;
  score: number;
  won: boolean;
  timeUp: boolean;
}

export function getWoodLevelDef(level: number): WoodLevelDef {
  const idx = ((Math.max(1, level) - 1) % WOOD_LEVELS.length);
  return WOOD_LEVELS[idx];
}

export function getPieceBounds(piece: WoodPieceDef): { rows: number; cols: number } {
  let maxR = 0;
  let maxC = 0;
  for (const [r, c] of piece.cells) {
    if (r > maxR) maxR = r;
    if (c > maxC) maxC = c;
  }
  return { rows: maxR + 1, cols: maxC + 1 };
}

function buildEmptyGrid(def: WoodLevelDef): Array<Array<string | null>> {
  return def.cavity.map((row) =>
    row.map((cell) => (cell === 1 ? null : WALL_CELL))
  );
}

function cloneGrid(grid: Array<Array<string | null>>): Array<Array<string | null>> {
  return grid.map((row) => [...row]);
}

function isBoardSolved(grid: Array<Array<string | null>>): boolean {
  return grid.every((row) => row.every((cell) => cell !== null));
}

export function createInitialWoodBlockState(
  level = 1,
  score = 0
): WoodBlockState {
  const def = getWoodLevelDef(level);
  return {
    level,
    rows: def.rows,
    cols: def.cols,
    grid: buildEmptyGrid(def),
    pieces: def.pieces,
    placed: {},
    timeLimit: def.timeLimit,
    timeLeft: def.timeLimit,
    score,
    won: false,
    timeUp: false,
  };
}

export function canPlaceWoodPiece(
  state: WoodBlockState,
  pieceId: string,
  baseRow: number,
  baseCol: number
): boolean {
  if (state.won || state.timeUp || state.placed[pieceId]) return false;
  const piece = state.pieces.find((p) => p.id === pieceId);
  if (!piece) return false;

  for (const [dr, dc] of piece.cells) {
    const r = baseRow + dr;
    const c = baseCol + dc;
    if (r < 0 || r >= state.rows || c < 0 || c >= state.cols) return false;
    if (state.grid[r][c] !== null) return false;
  }
  return true;
}

export function placeWoodPiece(
  state: WoodBlockState,
  pieceId: string,
  baseRow: number,
  baseCol: number
): { state: WoodBlockState; placed: boolean; won: boolean } {
  if (!canPlaceWoodPiece(state, pieceId, baseRow, baseCol)) {
    return { state, placed: false, won: false };
  }
  const piece = state.pieces.find((p) => p.id === pieceId)!;
  const nextGrid = cloneGrid(state.grid);
  for (const [dr, dc] of piece.cells) {
    nextGrid[baseRow + dr][baseCol + dc] = pieceId;
  }
  const nextPlaced = {
    ...state.placed,
    [pieceId]: { row: baseRow, col: baseCol },
  };
  const won = isBoardSolved(nextGrid);
  const nextScore = won ? state.score + 50 + state.timeLeft * 2 : state.score;

  return {
    placed: true,
    won,
    state: {
      ...state,
      grid: nextGrid,
      placed: nextPlaced,
      score: nextScore,
      won,
    },
  };
}

export function removeWoodPiece(
  state: WoodBlockState,
  pieceId: string
): WoodBlockState {
  if (state.won || state.timeUp || !state.placed[pieceId]) return state;
  const nextGrid = state.grid.map((row) =>
    row.map((cell) => (cell === pieceId ? null : cell))
  );
  const nextPlaced = { ...state.placed };
  delete nextPlaced[pieceId];
  return {
    ...state,
    grid: nextGrid,
    placed: nextPlaced,
  };
}

export function tickWoodTimer(
  state: WoodBlockState,
  seconds = 1
): WoodBlockState {
  if (state.won || state.timeUp) return state;
  const nextLeft = Math.max(0, state.timeLeft - seconds);
  return {
    ...state,
    timeLeft: nextLeft,
    timeUp: nextLeft === 0,
  };
}

export function addWoodTimeBoost(
  state: WoodBlockState,
  extraSeconds = 30
): WoodBlockState {
  if (state.won) return state;
  return {
    ...state,
    timeLeft: state.timeLeft + extraSeconds,
    timeLimit: Math.max(state.timeLimit, state.timeLeft + extraSeconds),
    timeUp: false,
  };
}

/**
 * Finds an unplaced piece (or displaced piece) and places it at its true
 * solution coordinates, clearing any conflicting pieces back to the tray.
 */
export function applyWoodHint(
  state: WoodBlockState
): { state: WoodBlockState; applied: boolean } {
  if (state.won || state.timeUp) return { state, applied: false };

  const target = state.pieces.find((p) => {
    const pos = state.placed[p.id];
    return !pos || pos.row !== p.solRow || pos.col !== p.solCol;
  });
  if (!target) return { state, applied: false };

  let next = state;
  if (next.placed[target.id]) {
    next = removeWoodPiece(next, target.id);
  }

  // Clear any piece occupying target's true solution cells
  for (const [dr, dc] of target.cells) {
    const occupant = next.grid[target.solRow + dr]?.[target.solCol + dc];
    if (occupant && occupant !== WALL_CELL) {
      next = removeWoodPiece(next, occupant);
    }
  }

  const res = placeWoodPiece(next, target.id, target.solRow, target.solCol);
  return { state: res.state, applied: res.placed };
}
