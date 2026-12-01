export interface WoodPieceDef {
  id: string;
  cells: ReadonlyArray<readonly [number, number]>;
  solRow: number;
  solCol: number;
}

export interface WoodLevelDef {
  id: number;
  rows: number;
  cols: number;
  timeLimit: number;
  /** 1 = open recessed cavity cell, 0 = raised wooden wall */
  cavity: number[][];
  pieces: WoodPieceDef[];
}

function makeLevel(
  id: number,
  timeLimit: number,
  mask: string[],
  rawPieces: Array<{ solRow: number; solCol: number; cells: Array<[number, number]> }>
): WoodLevelDef {
  const rows = mask.length;
  const cols = mask[0].length;
  const cavity = mask.map((row) => row.split("").map((ch) => (ch === "#" ? 1 : 0)));
  const pieces: WoodPieceDef[] = rawPieces.map((p, idx) => ({
    id: `L${id}_P${idx}`,
    cells: p.cells,
    solRow: p.solRow,
    solCol: p.solCol,
  }));
  return { id, rows, cols, timeLimit, cavity, pieces };
}

/**
 * 10 progressive, guaranteed-solvable Wood Block Tangram levels.
 * Starts with easy 3-4 piece warm-ups and builds up to the 9-piece I-shaped challenge.
 */
export const WOOD_LEVELS: WoodLevelDef[] = [
  // Level 1: Very Easy — 3x3 Square (9 cells, 3 pieces)
  makeLevel(
    1,
    60,
    [
      "###",
      "###",
      "###",
    ],
    [
      { solRow: 0, solCol: 0, cells: [[0, 0], [0, 1], [1, 0]] },
      { solRow: 0, solCol: 2, cells: [[0, 0], [1, -1], [1, 0]] },
      { solRow: 2, solCol: 0, cells: [[0, 0], [0, 1], [0, 2]] },
    ]
  ),

  // Level 2: Easy — 4x4 Square (16 cells, 4 pieces)
  makeLevel(
    2,
    65,
    [
      "####",
      "####",
      "####",
      "####",
    ],
    [
      { solRow: 0, solCol: 0, cells: [[0, 0], [0, 1], [1, 0], [1, 1]] },
      { solRow: 0, solCol: 2, cells: [[0, 0], [0, 1], [1, 1], [2, 1]] },
      { solRow: 1, solCol: 2, cells: [[0, 0], [1, 0], [2, 0], [2, 1]] },
      { solRow: 2, solCol: 0, cells: [[0, 0], [0, 1], [1, 0], [1, 1]] },
    ]
  ),

  // Level 3: Easy-Medium — 4x5 Rectangle (20 cells, 5 pieces)
  makeLevel(
    3,
    70,
    [
      "#####",
      "#####",
      "#####",
      "#####",
    ],
    [
      { solRow: 0, solCol: 0, cells: [[0, 0], [0, 1], [0, 2], [1, 0]] },
      { solRow: 0, solCol: 3, cells: [[0, 0], [0, 1], [1, 0], [1, 1]] },
      { solRow: 1, solCol: 1, cells: [[0, 0], [0, 1], [1, 0], [1, 1]] },
      { solRow: 2, solCol: 0, cells: [[0, 0], [1, 0], [1, 1], [1, 2]] },
      { solRow: 2, solCol: 3, cells: [[0, 0], [0, 1], [1, 0], [1, 1]] },
    ]
  ),

  // Level 4: Medium — T-Shape (6x6, 20 cells, 5 pieces)
  makeLevel(
    4,
    70,
    [
      "######",
      "######",
      "..##..",
      "..##..",
      "..##..",
      "..##..",
    ],
    [
      { solRow: 0, solCol: 0, cells: [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1]] },
      { solRow: 0, solCol: 3, cells: [[0, 0], [0, 1], [0, 2], [1, 1], [1, 2]] },
      { solRow: 1, solCol: 2, cells: [[0, 0], [0, 1], [1, 0], [1, 1]] },
      { solRow: 3, solCol: 2, cells: [[0, 0], [0, 1], [1, 0], [1, 1]] },
      { solRow: 5, solCol: 2, cells: [[0, 0], [0, 1]] },
    ]
  ),

  // Level 5: Medium — Plus / Cross (6x6, 20 cells, 5 pieces)
  makeLevel(
    5,
    75,
    [
      "..##..",
      "..##..",
      "######",
      "######",
      "..##..",
      "..##..",
    ],
    [
      { solRow: 0, solCol: 2, cells: [[0, 0], [0, 1], [1, 0], [1, 1]] },
      { solRow: 2, solCol: 0, cells: [[0, 0], [0, 1], [1, 0], [1, 1]] },
      { solRow: 2, solCol: 2, cells: [[0, 0], [0, 1], [1, 0], [1, 1]] },
      { solRow: 2, solCol: 4, cells: [[0, 0], [0, 1], [1, 0], [1, 1]] },
      { solRow: 4, solCol: 2, cells: [[0, 0], [0, 1], [1, 0], [1, 1]] },
    ]
  ),

  // Level 6: Medium-Hard — 5x5 Square (25 cells, 6 pieces)
  makeLevel(
    6,
    80,
    [
      "#####",
      "#####",
      "#####",
      "#####",
      "#####",
    ],
    [
      { solRow: 0, solCol: 0, cells: [[0, 0], [0, 1], [0, 2], [1, 0]] },
      { solRow: 0, solCol: 3, cells: [[0, 0], [0, 1], [1, 0], [1, 1]] },
      { solRow: 1, solCol: 1, cells: [[0, 0], [0, 1], [1, 0], [2, 0]] },
      { solRow: 2, solCol: 0, cells: [[0, 0], [1, 0], [2, 0], [2, 1]] },
      { solRow: 2, solCol: 2, cells: [[0, 0], [0, 1], [0, 2], [1, 1], [1, 2]] },
      { solRow: 3, solCol: 2, cells: [[0, 0], [1, 0], [1, 1], [1, 2]] },
    ]
  ),

  // Level 7: Medium-Hard — Stepped Pyramid (5x7, 23 cells, 6 pieces)
  makeLevel(
    7,
    80,
    [
      "...#...",
      "..###..",
      ".#####.",
      "#######",
      "#######",
    ],
    [
      { solRow: 0, solCol: 3, cells: [[0, 0], [1, -1], [1, 0], [1, 1]] },
      { solRow: 2, solCol: 1, cells: [[0, 0], [0, 1], [1, -1], [1, 0]] },
      { solRow: 2, solCol: 3, cells: [[0, 0], [0, 1], [0, 2], [1, 1]] },
      { solRow: 3, solCol: 2, cells: [[0, 0], [0, 1], [1, 0], [1, 1], [1, 2]] },
      { solRow: 3, solCol: 5, cells: [[0, 0], [0, 1], [1, 0], [1, 1]] },
      { solRow: 4, solCol: 0, cells: [[0, 0], [0, 1]] },
    ]
  ),

  // Level 8: Hard — Hollow Frame (6x6, 24 cells, 6 pieces)
  makeLevel(
    8,
    85,
    [
      "######",
      "##..##",
      "#....#",
      "#....#",
      "##..##",
      "######",
    ],
    [
      { solRow: 0, solCol: 0, cells: [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1]] },
      { solRow: 0, solCol: 3, cells: [[0, 0], [0, 1], [0, 2], [1, 1], [1, 2]] },
      { solRow: 2, solCol: 0, cells: [[0, 0], [1, 0], [2, 0], [2, 1]] },
      { solRow: 2, solCol: 5, cells: [[0, 0], [1, 0], [2, -1], [2, 0]] },
      { solRow: 5, solCol: 0, cells: [[0, 0], [0, 1], [0, 2]] },
      { solRow: 5, solCol: 3, cells: [[0, 0], [0, 1], [0, 2]] },
    ]
  ),

  // Level 9: Hard — H-Bridge (6x6, 28 cells, 7 pieces)
  makeLevel(
    9,
    90,
    [
      "##..##",
      "##..##",
      "######",
      "######",
      "##..##",
      "##..##",
    ],
    [
      { solRow: 0, solCol: 0, cells: [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0]] },
      { solRow: 0, solCol: 4, cells: [[0, 0], [0, 1], [1, 0], [1, 1], [2, 1]] },
      { solRow: 2, solCol: 1, cells: [[0, 0], [0, 1], [0, 2], [0, 3]] },
      { solRow: 3, solCol: 0, cells: [[0, 0], [0, 1], [1, 0], [1, 1]] },
      { solRow: 3, solCol: 2, cells: [[0, 0], [0, 1], [0, 2]] },
      { solRow: 3, solCol: 5, cells: [[0, 0], [1, -1], [1, 0], [2, -1], [2, 0]] },
      { solRow: 5, solCol: 0, cells: [[0, 0], [0, 1]] },
    ]
  ),

  // Level 10: Expert — I-shaped cavity (8x6, 40 cells, 9 pieces) matching wood_puzzle.png
  makeLevel(
    10,
    120,
    [
      "######",
      "######",
      ".####.",
      ".####.",
      ".####.",
      ".####.",
      "######",
      "######",
    ],
    [
      { solRow: 0, solCol: 0, cells: [[0, 0], [0, 1], [1, 0], [1, 1], [1, 2]] },
      { solRow: 0, solCol: 2, cells: [[0, 0], [0, 1], [0, 2], [0, 3], [1, 1]] },
      { solRow: 1, solCol: 4, cells: [[0, 0], [0, 1], [1, 0], [2, 0], [3, 0]] },
      { solRow: 2, solCol: 1, cells: [[0, 0], [1, 0], [1, 1], [2, 0]] },
      { solRow: 2, solCol: 2, cells: [[0, 0], [0, 1], [1, 1], [2, 1]] },
      { solRow: 4, solCol: 2, cells: [[0, 0], [1, 0], [1, 1], [1, 2], [2, 2]] },
      { solRow: 5, solCol: 0, cells: [[0, 1], [1, 0], [1, 1], [2, 0], [2, 1]] },
      { solRow: 6, solCol: 2, cells: [[0, 0], [0, 1], [1, 0], [1, 1]] },
      { solRow: 6, solCol: 5, cells: [[0, 0], [1, -1], [1, 0]] },
    ]
  ),
];

// Normalize all piece cells so min(dr) = 0, min(dc) = 0 and adjust solRow/solCol
for (const lvl of WOOD_LEVELS) {
  lvl.pieces = lvl.pieces.map((p) => {
    const minR = Math.min(...p.cells.map(([r]) => r));
    const minC = Math.min(...p.cells.map(([, c]) => c));
    return {
      ...p,
      solRow: p.solRow + minR,
      solCol: p.solCol + minC,
      cells: p.cells.map(([r, c]) => [r - minR, c - minC] as const),
    };
  });
}
