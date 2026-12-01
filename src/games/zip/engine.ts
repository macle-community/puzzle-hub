import levelsData from "./levels.json";

export interface ZipCoord {
  row: number;
  col: number;
}

export interface ZipCheckpoint {
  num: number;
  row: number;
  col: number;
}

export interface ZipState {
  level: number;
  size: number;
  checkpoints: ZipCheckpoint[];
  solution: ZipCoord[];
  path: ZipCoord[];
  solved: boolean;
}

interface RawZipLevel {
  size: number;
  checkpoints: ZipCheckpoint[];
  solution: Array<[number, number]>;
}

const LEVELS = levelsData as RawZipLevel[];

function sameCoord(a: ZipCoord, b: ZipCoord): boolean {
  return a.row === b.row && a.col === b.col;
}

function isOrthogonal(a: ZipCoord, b: ZipCoord): boolean {
  return Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1;
}

export function createZipLevel(level: number): ZipState {
  const def = LEVELS[(Math.max(1, level) - 1) % LEVELS.length];
  const checkpoints = [...def.checkpoints].sort((a, b) => a.num - b.num);
  return {
    level: Math.max(1, level),
    size: def.size,
    checkpoints,
    solution: def.solution.map(([row, col]) => ({ row, col })),
    path: [{ row: checkpoints[0].row, col: checkpoints[0].col }],
    solved: false,
  };
}

function nextExpectedCheckpoint(state: ZipState, path: ZipCoord[]): number {
  let nextNum = 1;
  for (const pt of path) {
    const cp = state.checkpoints.find((c) => c.row === pt.row && c.col === pt.col);
    if (cp && cp.num === nextNum) {
      nextNum += 1;
    }
  }
  return nextNum;
}

export function checkZipVictory(state: ZipState, path: ZipCoord[]): boolean {
  if (path.length !== state.size * state.size) return false;
  const lastCp = state.checkpoints[state.checkpoints.length - 1];
  const lastPt = path[path.length - 1];
  if (!sameCoord(lastPt, lastCp)) return false;
  return nextExpectedCheckpoint(state, path) > state.checkpoints.length;
}

/**
 * Extends or retraces the Zip Hamiltonian path while enforcing
 * ascending checkpoint order (1 -> 2 -> ... -> N).
 */
export function stepZipPath(state: ZipState, point: ZipCoord): ZipState {
  if (state.solved) return state;

  // Backtrack if dragging onto an earlier cell in the path
  const existingIdx = state.path.findIndex((p) => sameCoord(p, point));
  if (existingIdx !== -1) {
    if (existingIdx === state.path.length - 1) return state;
    const nextPath = state.path.slice(0, existingIdx + 1);
    return {
      ...state,
      path: nextPath,
      solved: false,
    };
  }

  const head = state.path[state.path.length - 1];
  if (!isOrthogonal(head, point)) return state;

  // Enforce checkpoint ordering: cannot step on checkpoint k > expected
  const cp = state.checkpoints.find(
    (c) => c.row === point.row && c.col === point.col
  );
  const expected = nextExpectedCheckpoint(state, state.path);
  if (cp && cp.num !== expected) return state;

  const nextPath = [...state.path, { ...point }];
  return {
    ...state,
    path: nextPath,
    solved: checkZipVictory(state, nextPath),
  };
}

export function undoZipStep(state: ZipState): ZipState {
  if (state.path.length <= 1) return state;
  return {
    ...state,
    path: state.path.slice(0, -1),
    solved: false,
  };
}

export function applyZipHint(state: ZipState): ZipState {
  if (state.solved) return state;
  // Advance along the exact solution up to 3 steps from the longest valid prefix
  let validPrefix = 1;
  for (let i = 0; i < state.path.length && i < state.solution.length; i += 1) {
    if (sameCoord(state.path[i], state.solution[i])) {
      validPrefix = i + 1;
    } else {
      break;
    }
  }
  const targetLen = Math.min(state.solution.length, validPrefix + 3);
  const nextPath = state.solution.slice(0, targetLen).map((p) => ({ ...p }));
  return {
    ...state,
    path: nextPath,
    solved: checkZipVictory(state, nextPath),
  };
}
