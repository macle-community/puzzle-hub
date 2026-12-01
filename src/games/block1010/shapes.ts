export interface PolyominoShape {
  id: string;
  color: string;
  cells: ReadonlyArray<readonly [number, number]>;
}

/**
 * Library of 19 canonical polyomino shapes for 1010! Block Puzzle.
 */
export const POLYOMINO_SHAPES: readonly PolyominoShape[] = [
  { id: "1x1", color: "#3B82F6", cells: [[0, 0]] },
  { id: "1x2", color: "#10B981", cells: [[0, 0], [0, 1]] },
  { id: "2x1", color: "#10B981", cells: [[0, 0], [1, 0]] },
  { id: "1x3", color: "#F59E0B", cells: [[0, 0], [0, 1], [0, 2]] },
  { id: "3x1", color: "#F59E0B", cells: [[0, 0], [1, 0], [2, 0]] },
  { id: "1x4", color: "#EC4899", cells: [[0, 0], [0, 1], [0, 2], [0, 3]] },
  { id: "4x1", color: "#EC4899", cells: [[0, 0], [1, 0], [2, 0], [3, 0]] },
  { id: "1x5", color: "#EF4444", cells: [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]] },
  { id: "5x1", color: "#EF4444", cells: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]] },
  { id: "2x2", color: "#8B5CF6", cells: [[0, 0], [0, 1], [1, 0], [1, 1]] },
  {
    id: "3x3",
    color: "#6366F1",
    cells: [
      [0, 0], [0, 1], [0, 2],
      [1, 0], [1, 1], [1, 2],
      [2, 0], [2, 1], [2, 2],
    ],
  },
  { id: "L2_1", color: "#14B8A6", cells: [[0, 0], [1, 0], [1, 1]] },
  { id: "L2_2", color: "#14B8A6", cells: [[0, 1], [1, 0], [1, 1]] },
  { id: "L2_3", color: "#14B8A6", cells: [[0, 0], [0, 1], [1, 0]] },
  { id: "L2_4", color: "#14B8A6", cells: [[0, 0], [0, 1], [1, 1]] },
  { id: "L3_1", color: "#F97316", cells: [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]] },
  { id: "L3_2", color: "#F97316", cells: [[0, 2], [1, 2], [2, 0], [2, 1], [2, 2]] },
  { id: "L3_3", color: "#F97316", cells: [[0, 0], [0, 1], [0, 2], [1, 0], [2, 0]] },
  { id: "L3_4", color: "#F97316", cells: [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]] },
] as const;

export function getShapeBounds(shape: PolyominoShape): { rows: number; cols: number } {
  let maxR = 0;
  let maxC = 0;
  for (const [r, c] of shape.cells) {
    if (r > maxR) maxR = r;
    if (c > maxC) maxC = c;
  }
  return { rows: maxR + 1, cols: maxC + 1 };
}
