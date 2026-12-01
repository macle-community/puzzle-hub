import levelsData from "./levels.json";

export type TangoSymbol = "" | "S" | "M";

export interface TangoConstraint {
  r1: number;
  c1: number;
  r2: number;
  c2: number;
  type: "=" | "x";
}

export interface TangoLevelDef {
  solution: Array<Array<"S" | "M">>;
  fixed: Array<[number, number]>;
  constraints: TangoConstraint[];
}

export interface TangoState {
  level: number;
  size: number;
  board: TangoSymbol[][];
  solution: Array<Array<"S" | "M">>;
  fixedKeys: string[];
  constraints: TangoConstraint[];
  history: TangoSymbol[][][];
  solved: boolean;
}

const LEVELS = levelsData as TangoLevelDef[];

function cloneBoard(board: TangoSymbol[][]): TangoSymbol[][] {
  return board.map((r) => [...r]);
}

export function createTangoLevel(level: number): TangoState {
  const def = LEVELS[(Math.max(1, level) - 1) % LEVELS.length];
  const size = def.solution.length;
  const board: TangoSymbol[][] = Array.from({ length: size }, () =>
    Array<TangoSymbol>(size).fill("")
  );
  const fixedKeys: string[] = [];

  for (const [r, c] of def.fixed) {
    board[r][c] = def.solution[r][c];
    fixedKeys.push(`${r},${c}`);
  }

  return {
    level: Math.max(1, level),
    size,
    board,
    solution: def.solution.map((r) => [...r]),
    fixedKeys,
    constraints: def.constraints,
    history: [],
    solved: false,
  };
}

function hasThreeInARow(line: TangoSymbol[]): boolean {
  for (let i = 0; i <= line.length - 3; i += 1) {
    const a = line[i];
    if (a !== "" && a === line[i + 1] && a === line[i + 2]) return true;
  }
  return false;
}

/**
 * Validates that every cell is filled, no 3 identical symbols are adjacent,
 * each row/col has equal Suns & Moons, and all = / x constraints hold.
 */
export function isTangoSolved(state: TangoState): boolean {
  const { board, size, constraints } = state;
  const half = size / 2;

  for (let r = 0; r < size; r += 1) {
    if (board[r].some((v) => v === "")) return false;
    if (hasThreeInARow(board[r])) return false;
    const suns = board[r].filter((v) => v === "S").length;
    if (suns !== half) return false;
  }

  for (let c = 0; c < size; c += 1) {
    const col = board.map((r) => r[c]);
    if (hasThreeInARow(col)) return false;
    const suns = col.filter((v) => v === "S").length;
    if (suns !== half) return false;
  }

  for (const k of constraints) {
    const a = board[k.r1][k.c1];
    const b = board[k.r2][k.c2];
    if (k.type === "=" && a !== b) return false;
    if (k.type === "x" && a === b) return false;
  }

  return true;
}

export function cycleTangoCell(
  state: TangoState,
  row: number,
  col: number
): TangoState {
  if (state.solved || state.fixedKeys.includes(`${row},${col}`)) {
    return state;
  }
  const current = state.board[row][col];
  const nextVal: TangoSymbol = current === "" ? "S" : current === "S" ? "M" : "";
  const nextBoard = cloneBoard(state.board);
  nextBoard[row][col] = nextVal;

  const nextState: TangoState = {
    ...state,
    board: nextBoard,
    history: [...state.history.slice(-19), cloneBoard(state.board)],
  };
  nextState.solved = isTangoSolved(nextState);
  return nextState;
}

export function undoTango(state: TangoState): TangoState | null {
  if (state.history.length === 0) return null;
  const prev = state.history[state.history.length - 1];
  return {
    ...state,
    board: cloneBoard(prev),
    history: state.history.slice(0, -1),
    solved: false,
  };
}

export function applyTangoHint(state: TangoState): {
  state: TangoState;
  applied: boolean;
} {
  for (let r = 0; r < state.size; r += 1) {
    for (let c = 0; c < state.size; c += 1) {
      if (state.board[r][c] !== state.solution[r][c]) {
        const nextBoard = cloneBoard(state.board);
        nextBoard[r][c] = state.solution[r][c];
        const nextState: TangoState = {
          ...state,
          board: nextBoard,
          history: [...state.history.slice(-19), cloneBoard(state.board)],
        };
        nextState.solved = isTangoSolved(nextState);
        return { state: nextState, applied: true };
      }
    }
  }
  return { state, applied: false };
}
