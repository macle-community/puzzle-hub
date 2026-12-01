import levelsData from "./levels.json";

export interface Point {
  row: number;
  col: number;
}

export interface FlowPairDef {
  color: string;
  solution: Array<[number, number]>;
}

export interface FlowLevelDef {
  size: number;
  pairs: FlowPairDef[];
}

export interface FlowFreeState {
  level: number;
  size: number;
  endpoints: Record<string, [Point, Point]>;
  paths: Record<string, Point[]>;
  solutions: Record<string, Point[]>;
  lockedColors: string[];
  solved: boolean;
}

export const FLOW_COLORS: Record<string, string> = {
  R: "#EF4444",
  B: "#3B82F6",
  G: "#10B981",
  Y: "#F59E0B",
  P: "#8B5CF6",
};

const LEVELS = levelsData as FlowLevelDef[];

function samePoint(a: Point, b: Point): boolean {
  return a.row === b.row && a.col === b.col;
}

function isOrthogonalNeighbor(a: Point, b: Point): boolean {
  return Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1;
}

function clonePaths(paths: Record<string, Point[]>): Record<string, Point[]> {
  const next: Record<string, Point[]> = {};
  for (const key of Object.keys(paths)) {
    next[key] = paths[key].map((p) => ({ ...p }));
  }
  return next;
}

export function createFlowLevel(level: number): FlowFreeState {
  const def = LEVELS[(Math.max(1, level) - 1) % LEVELS.length];
  const endpoints: Record<string, [Point, Point]> = {};
  const paths: Record<string, Point[]> = {};
  const solutions: Record<string, Point[]> = {};

  for (const pair of def.pairs) {
    const pts = pair.solution.map(([row, col]) => ({ row, col }));
    endpoints[pair.color] = [pts[0], pts[pts.length - 1]];
    paths[pair.color] = [];
    solutions[pair.color] = pts;
  }

  return {
    level: Math.max(1, level),
    size: def.size,
    endpoints,
    paths,
    solutions,
    lockedColors: [],
    solved: false,
  };
}

export function isPairConnected(state: FlowFreeState, color: string): boolean {
  const path = state.paths[color];
  const ends = state.endpoints[color];
  if (!path || path.length < 2 || !ends) return false;
  const first = path[0];
  const last = path[path.length - 1];
  return (
    (samePoint(first, ends[0]) && samePoint(last, ends[1])) ||
    (samePoint(first, ends[1]) && samePoint(last, ends[0]))
  );
}

/**
 * Checks whether all pairs are connected AND 100% of grid cells are occupied.
 */
export function checkFlowVictory(state: FlowFreeState): boolean {
  const colors = Object.keys(state.endpoints);
  if (!colors.every((c) => isPairConnected(state, c))) return false;

  const occupied = new Set<string>();
  for (const c of colors) {
    for (const p of state.paths[c] || []) {
      occupied.add(`${p.row},${p.col}`);
    }
  }
  return occupied.size === state.size * state.size;
}

export function startFlowPath(
  state: FlowFreeState,
  point: Point
): { state: FlowFreeState; activeColor: string | null } {
  for (const [color, ends] of Object.entries(state.endpoints)) {
    if (state.lockedColors.includes(color)) continue;
    if (samePoint(point, ends[0]) || samePoint(point, ends[1])) {
      const nextPaths = clonePaths(state.paths);
      nextPaths[color] = [{ ...point }];
      return {
        activeColor: color,
        state: { ...state, paths: nextPaths, solved: false },
      };
    }
  }

  // Allow resuming from an existing pipe cell
  for (const [color, path] of Object.entries(state.paths)) {
    if (state.lockedColors.includes(color)) continue;
    const idx = path.findIndex((p) => samePoint(p, point));
    if (idx !== -1) {
      const nextPaths = clonePaths(state.paths);
      nextPaths[color] = nextPaths[color].slice(0, idx + 1);
      return {
        activeColor: color,
        state: { ...state, paths: nextPaths, solved: false },
      };
    }
  }

  return { state, activeColor: null };
}

/**
 * Extends the active color pipe, retracing on backward drag and
 * cleanly truncating any non-locked pipe it crosses.
 */
export function extendFlowPath(
  state: FlowFreeState,
  color: string,
  point: Point
): FlowFreeState {
  if (state.lockedColors.includes(color)) return state;
  const current = state.paths[color] || [];
  if (current.length === 0) return state;

  const last = current[current.length - 1];
  if (samePoint(last, point)) return state;

  // Retrace/shorten if dragging backward onto own pipe
  const selfIdx = current.findIndex((p) => samePoint(p, point));
  if (selfIdx !== -1) {
    const nextPaths = clonePaths(state.paths);
    nextPaths[color] = current.slice(0, selfIdx + 1);
    const nextState = { ...state, paths: nextPaths };
    return { ...nextState, solved: checkFlowVictory(nextState) };
  }

  if (!isOrthogonalNeighbor(last, point)) return state;

  // Do not enter another color's endpoint or locked pipe
  for (const [otherColor, ends] of Object.entries(state.endpoints)) {
    if (otherColor === color) continue;
    if (samePoint(point, ends[0]) || samePoint(point, ends[1])) {
      return state;
    }
    if (
      state.lockedColors.includes(otherColor) &&
      (state.paths[otherColor] || []).some((p) => samePoint(p, point))
    ) {
      return state;
    }
  }

  // Stop extending once this color has already reached its target endpoint
  if (isPairConnected(state, color)) return state;

  const nextPaths = clonePaths(state.paths);
  // Truncate interrupted pipe if crossing another color
  for (const otherColor of Object.keys(nextPaths)) {
    if (otherColor === color) continue;
    const hitIdx = nextPaths[otherColor].findIndex((p) => samePoint(p, point));
    if (hitIdx !== -1) {
      nextPaths[otherColor] = nextPaths[otherColor].slice(0, hitIdx);
    }
  }

  nextPaths[color].push({ ...point });
  const nextState = { ...state, paths: nextPaths };
  return { ...nextState, solved: checkFlowVictory(nextState) };
}

/**
 * Locks in the exact solved path for one unfinished color pair.
 */
export function applyFlowHint(state: FlowFreeState): {
  state: FlowFreeState;
  applied: boolean;
} {
  const unfinished = Object.keys(state.endpoints).find(
    (c) => !isPairConnected(state, c)
  );
  if (!unfinished) return { state, applied: false };

  const nextPaths = clonePaths(state.paths);
  const solvedPts = state.solutions[unfinished].map((p) => ({ ...p }));

  // Clear any other pipes overlapping the hinted solution
  for (const otherColor of Object.keys(nextPaths)) {
    if (otherColor === unfinished) continue;
    const hitIdx = nextPaths[otherColor].findIndex((p) =>
      solvedPts.some((sp) => samePoint(sp, p))
    );
    if (hitIdx !== -1) {
      nextPaths[otherColor] = nextPaths[otherColor].slice(0, hitIdx);
    }
  }

  nextPaths[unfinished] = solvedPts;
  const nextState: FlowFreeState = {
    ...state,
    paths: nextPaths,
    lockedColors: [...state.lockedColors, unfinished],
  };
  nextState.solved = checkFlowVictory(nextState);
  return { state: nextState, applied: true };
}
