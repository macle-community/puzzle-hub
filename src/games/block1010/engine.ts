import { POLYOMINO_SHAPES, type PolyominoShape } from "./shapes";

export const BOARD_SIZE = 10;

export interface Block1010State {
  grid: Array<Array<string | null>>;
  hand: Array<PolyominoShape | null>;
  score: number;
  gameOver: boolean;
}

function createEmptyBoard(): Array<Array<string | null>> {
  return Array.from({ length: BOARD_SIZE }, () =>
    Array<string | null>(BOARD_SIZE).fill(null)
  );
}

function cloneBoard(grid: Array<Array<string | null>>): Array<Array<string | null>> {
  return grid.map((row) => [...row]);
}

export function generateHand(rng: () => number = Math.random): PolyominoShape[] {
  return [0, 1, 2].map(
    () => POLYOMINO_SHAPES[Math.floor(rng() * POLYOMINO_SHAPES.length)]
  );
}

export function canPlaceShape(
  grid: Array<Array<string | null>>,
  shape: PolyominoShape,
  baseRow: number,
  baseCol: number
): boolean {
  for (const [dr, dc] of shape.cells) {
    const r = baseRow + dr;
    const c = baseCol + dc;
    if (r < 0 || r >= BOARD_SIZE || c < 0 || c >= BOARD_SIZE) return false;
    if (grid[r][c] !== null) return false;
  }
  return true;
}

export function canAnyPieceFit(
  grid: Array<Array<string | null>>,
  hand: Array<PolyominoShape | null>
): boolean {
  for (const piece of hand) {
    if (!piece) continue;
    for (let r = 0; r < BOARD_SIZE; r += 1) {
      for (let c = 0; c < BOARD_SIZE; c += 1) {
        if (canPlaceShape(grid, piece, r, c)) return true;
      }
    }
  }
  return false;
}

export function createInitial1010State(rng: () => number = Math.random): Block1010State {
  return {
    grid: createEmptyBoard(),
    hand: generateHand(rng),
    score: 0,
    gameOver: false,
  };
}

/**
 * Places a hand piece onto the 10x10 grid and simultaneously clears
 * any completed rows and columns with combo scoring.
 */
export function placePiece1010(
  state: Block1010State,
  handIdx: number,
  baseRow: number,
  baseCol: number,
  rng: () => number = Math.random
): { state: Block1010State; placed: boolean; linesCleared: number } {
  const shape = state.hand[handIdx];
  if (!shape || state.gameOver) return { state, placed: false, linesCleared: 0 };
  if (!canPlaceShape(state.grid, shape, baseRow, baseCol)) {
    return { state, placed: false, linesCleared: 0 };
  }

  const nextGrid = cloneBoard(state.grid);
  for (const [dr, dc] of shape.cells) {
    nextGrid[baseRow + dr][baseCol + dc] = shape.color;
  }

  const fullRows: number[] = [];
  const fullCols: number[] = [];

  for (let r = 0; r < BOARD_SIZE; r += 1) {
    if (nextGrid[r].every((cell) => cell !== null)) fullRows.push(r);
  }
  for (let c = 0; c < BOARD_SIZE; c += 1) {
    if (nextGrid.every((row) => row[c] !== null)) fullCols.push(c);
  }

  for (const r of fullRows) {
    for (let c = 0; c < BOARD_SIZE; c += 1) nextGrid[r][c] = null;
  }
  for (const c of fullCols) {
    for (let r = 0; r < BOARD_SIZE; r += 1) nextGrid[r][c] = null;
  }

  const linesCleared = fullRows.length + fullCols.length;
  const comboBonus = linesCleared > 0 ? linesCleared * 10 * linesCleared : 0;
  const nextScore = state.score + shape.cells.length + comboBonus;

  let nextHand = state.hand.map((p, i) => (i === handIdx ? null : p));
  if (nextHand.every((p) => p === null)) {
    nextHand = generateHand(rng);
  }

  return {
    placed: true,
    linesCleared,
    state: {
      grid: nextGrid,
      hand: nextHand,
      score: nextScore,
      gameOver: !canAnyPieceFit(nextGrid, nextHand),
    },
  };
}

export function refreshHand1010(
  state: Block1010State,
  rng: () => number = Math.random
): Block1010State {
  const nextHand = generateHand(rng);
  return {
    ...state,
    hand: nextHand,
    gameOver: !canAnyPieceFit(state.grid, nextHand),
  };
}

export function bomb3x3_1010(
  state: Block1010State,
  centerRow: number,
  centerCol: number
): Block1010State {
  const nextGrid = cloneBoard(state.grid);
  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) {
      const r = centerRow + dr;
      const c = centerCol + dc;
      if (r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE) {
        nextGrid[r][c] = null;
      }
    }
  }
  return {
    ...state,
    grid: nextGrid,
    gameOver: !canAnyPieceFit(nextGrid, state.hand),
  };
}
