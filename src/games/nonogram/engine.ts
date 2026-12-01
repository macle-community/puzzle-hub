import puzzlesData from "./puzzles.json";

export type CellMark = 0 | 1 | -1; // 0 = empty, 1 = filled, -1 = X
export type InputMode = "fill" | "mark";

export interface NonogramPuzzleDef {
  id: string;
  title: string;
  solution: Array<Array<0 | 1>>;
}

export interface NonogramState {
  level: number;
  title: string;
  size: number;
  solution: Array<Array<0 | 1>>;
  board: CellMark[][];
  rowClues: number[][];
  colClues: number[][];
  hearts: number;
  solved: boolean;
  gameOver: boolean;
}

const PUZZLES = puzzlesData as NonogramPuzzleDef[];
const MAX_HEARTS = 3;

/**
 * Computes run-length encoding clues for a binary line.
 */
export function computeLineClues(line: Array<0 | 1>): number[] {
  const clues: number[] = [];
  let run = 0;
  for (const cell of line) {
    if (cell === 1) {
      run += 1;
    } else if (run > 0) {
      clues.push(run);
      run = 0;
    }
  }
  if (run > 0) clues.push(run);
  return clues.length > 0 ? clues : [0];
}

export function createNonogramLevel(level: number): NonogramState {
  const def = PUZZLES[(Math.max(1, level) - 1) % PUZZLES.length];
  const size = def.solution.length;
  const rowClues = def.solution.map(computeLineClues);
  const colClues = Array.from({ length: size }, (_, c) =>
    computeLineClues(def.solution.map((r) => r[c]))
  );
  const board: CellMark[][] = Array.from({ length: size }, () =>
    Array<CellMark>(size).fill(0)
  );

  return {
    level: Math.max(1, level),
    title: def.title,
    size,
    solution: def.solution.map((r) => [...r]),
    board,
    rowClues,
    colClues,
    hearts: MAX_HEARTS,
    solved: false,
    gameOver: false,
  };
}

function autoCompleteLines(
  board: CellMark[][],
  solution: Array<Array<0 | 1>>
): void {
  const size = solution.length;
  for (let r = 0; r < size; r += 1) {
    const rowDone = solution[r].every(
      (target, c) => target === 0 || board[r][c] === 1
    );
    if (rowDone) {
      for (let c = 0; c < size; c += 1) {
        if (board[r][c] === 0) board[r][c] = -1;
      }
    }
  }

  for (let c = 0; c < size; c += 1) {
    const colDone = solution.every(
      (row, r) => row[c] === 0 || board[r][c] === 1
    );
    if (colDone) {
      for (let r = 0; r < size; r += 1) {
        if (board[r][c] === 0) board[r][c] = -1;
      }
    }
  }
}

export function isNonogramSolved(
  board: CellMark[][],
  solution: Array<Array<0 | 1>>
): boolean {
  for (let r = 0; r < solution.length; r += 1) {
    for (let c = 0; c < solution.length; c += 1) {
      if (solution[r][c] === 1 && board[r][c] !== 1) return false;
    }
  }
  return true;
}

export function applyNonogramTap(
  state: NonogramState,
  row: number,
  col: number,
  mode: InputMode
): { state: NonogramState; mistake: boolean } {
  if (state.solved || state.gameOver) return { state, mistake: false };
  if (state.board[row][col] === 1) return { state, mistake: false };

  const nextBoard = state.board.map((r) => [...r]);

  if (mode === "mark") {
    nextBoard[row][col] = nextBoard[row][col] === -1 ? 0 : -1;
    return {
      mistake: false,
      state: { ...state, board: nextBoard },
    };
  }

  // Fill mode
  if (state.solution[row][col] === 1) {
    nextBoard[row][col] = 1;
    autoCompleteLines(nextBoard, state.solution);
    const solved = isNonogramSolved(nextBoard, state.solution);
    return {
      mistake: false,
      state: { ...state, board: nextBoard, solved },
    };
  }

  // Wrong square in Fill mode: deduct 1 Heart and auto-mark X
  nextBoard[row][col] = -1;
  const nextHearts = Math.max(0, state.hearts - 1);
  return {
    mistake: true,
    state: {
      ...state,
      board: nextBoard,
      hearts: nextHearts,
      gameOver: nextHearts === 0,
    },
  };
}

export function reviveNonogram(state: NonogramState): NonogramState {
  return {
    ...state,
    hearts: MAX_HEARTS,
    gameOver: false,
  };
}

export function revealLineNonogram(
  state: NonogramState,
  axis: "row" | "col",
  index: number
): NonogramState {
  if (state.solved || state.gameOver) return state;
  const nextBoard = state.board.map((r) => [...r]);

  for (let i = 0; i < state.size; i += 1) {
    const r = axis === "row" ? index : i;
    const c = axis === "col" ? index : i;
    nextBoard[r][c] = state.solution[r][c] === 1 ? 1 : -1;
  }

  autoCompleteLines(nextBoard, state.solution);
  const solved = isNonogramSolved(nextBoard, state.solution);
  return {
    ...state,
    board: nextBoard,
    solved,
  };
}
