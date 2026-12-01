import levelsData from "./levels.json";

export interface WordCoord {
  row: number;
  col: number;
}

export interface WordTarget {
  word: string;
  color: string;
  path: WordCoord[];
}

export interface WordPathState {
  level: number;
  size: number;
  grid: string[][];
  targets: WordTarget[];
  foundWords: string[];
  solved: boolean;
}

interface RawWordLevel {
  size: number;
  grid: string[][];
  words: Array<{
    word: string;
    color: string;
    path: Array<[number, number]>;
  }>;
}

const LEVELS = levelsData as RawWordLevel[];

export function createWordPathLevel(level: number): WordPathState {
  const def = LEVELS[(Math.max(1, level) - 1) % LEVELS.length];
  return {
    level: Math.max(1, level),
    size: def.size,
    grid: def.grid.map((r) => [...r]),
    targets: def.words.map((w) => ({
      word: w.word,
      color: w.color,
      path: w.path.map(([row, col]) => ({ row, col })),
    })),
    foundWords: [],
    solved: false,
  };
}

export function isOrthogonalAdjacent(a: WordCoord, b: WordCoord): boolean {
  return Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1;
}

export function canExtendWordPath(
  state: WordPathState,
  currentPath: WordCoord[],
  next: WordCoord
): boolean {
  const letter = state.grid[next.row]?.[next.col];
  if (!letter || letter === " ") return false;
  if (currentPath.some((p) => p.row === next.row && p.col === next.col)) {
    return false;
  }
  if (currentPath.length === 0) return true;
  return isOrthogonalAdjacent(currentPath[currentPath.length - 1], next);
}

export function commitWordPath(
  state: WordPathState,
  path: WordCoord[]
): { state: WordPathState; matchedWord: string | null } {
  if (path.length < 2) return { state, matchedWord: null };
  const spelled = path.map((p) => state.grid[p.row][p.col]).join("");
  const target = state.targets.find(
    (t) => t.word === spelled && !state.foundWords.includes(t.word)
  );
  if (!target) return { state, matchedWord: null };

  const nextFound = [...state.foundWords, target.word];
  return {
    matchedWord: target.word,
    state: {
      ...state,
      foundWords: nextFound,
      solved: nextFound.length === state.targets.length,
    },
  };
}

export function applyWordPathHint(state: WordPathState): {
  state: WordPathState;
  revealedWord: string | null;
} {
  const nextTarget = state.targets.find(
    (t) => !state.foundWords.includes(t.word)
  );
  if (!nextTarget) return { state, revealedWord: null };
  const nextFound = [...state.foundWords, nextTarget.word];
  return {
    revealedWord: nextTarget.word,
    state: {
      ...state,
      foundWords: nextFound,
      solved: nextFound.length === state.targets.length,
    },
  };
}
