import { describe, expect, it } from "vitest";
import {
  createInitial2048State,
  hammerTile2048,
  isGameOver2048,
  move2048,
  undo2048,
} from "../src/games/g2048/engine";
import {
  addExtraTube,
  canPour,
  createWaterSortLevel,
  pourWater,
  undoWaterSort,
} from "../src/games/watersort/engine";
import {
  bomb3x3_1010,
  canPlaceShape,
  createInitial1010State,
  placePiece1010,
} from "../src/games/block1010/engine";
import { POLYOMINO_SHAPES } from "../src/games/block1010/shapes";
import {
  addWoodTimeBoost,
  applyWoodHint,
  createInitialWoodBlockState,
  placeWoodPiece,
  removeWoodPiece,
  tickWoodTimer,
} from "../src/games/woodblock/engine";
import { WOOD_LEVELS } from "../src/games/woodblock/levels";
import {
  applyFlowHint,
  checkFlowVictory,
  createFlowLevel,
  extendFlowPath,
  startFlowPath,
} from "../src/games/flowfree/engine";
import {
  appendRemainingTenCrush,
  canMatchTenCrush,
  createTenCrushStage,
  matchPairTenCrush,
} from "../src/games/tencrush/engine";
import {
  canExtendChain,
  commitChain2248,
  createInitial2248State,
  snapToPowerOf2,
} from "../src/games/link2248/engine";
import {
  applyNonogramTap,
  computeLineClues,
  createNonogramLevel,
  revealLineNonogram,
  reviveNonogram,
} from "../src/games/nonogram/engine";
import {
  createInitialSumBreakState,
  findBestSumBreakDirection,
  moveSumBreak,
} from "../src/games/sumbreak/engine";
import {
  applyTangoHint,
  createTangoLevel,
  cycleTangoCell,
  isTangoSolved,
} from "../src/games/tango/engine";
import {
  applyWordPathHint,
  commitWordPath,
  createWordPathLevel,
} from "../src/games/wordpath/engine";
import {
  appendWordleChar,
  createWordleGame,
  evaluateWordleGuess,
  submitWordleGuess,
} from "../src/games/wordle/engine";
import {
  applyZipHint,
  createZipLevel,
  stepZipPath,
} from "../src/games/zip/engine";

describe("Game 1: 2048 Classic Engine", () => {
  it("slides, merges, undoes, and detects game over", () => {
    const initial = createInitial2048State(() => 0.1);
    const nonZero = initial.grid.flat().filter((v) => v > 0);
    expect(nonZero.length).toBe(2);

    const custom = {
      grid: [
        [2, 2, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
      ],
      score: 0,
      history: [],
      gameOver: false,
    };
    const { state: afterMove, moved } = move2048(custom, "left", () => 0.1);
    expect(moved).toBe(true);
    expect(afterMove.grid[0][0]).toBe(4);
    expect(afterMove.score).toBe(4);

    const undone = undo2048(afterMove);
    expect(undone?.grid[0][0]).toBe(2);

    const hammered = hammerTile2048(afterMove, 0, 0);
    expect(hammered?.grid[0][0]).toBe(0);

    expect(
      isGameOver2048([
        [2, 4, 2, 4],
        [4, 2, 4, 2],
        [2, 4, 2, 4],
        [4, 2, 4, 2],
      ])
    ).toBe(true);
  });
});

describe("Game 2: Water-Sort Engine", () => {
  it("pours contiguous matching colors and supports undo & extra tube", () => {
    const state = createWaterSortLevel(1);
    expect(canPour(state.tubes, 0, 2)).toBe(true);
    const { state: afterPour, poured } = pourWater(state, 0, 2);
    expect(poured).toBe(true);
    expect(afterPour.tubes[2]).toEqual(["B"]);

    const undone = undoWaterSort(afterPour);
    expect(undone?.tubes[2]).toEqual([]);

    const withExtra = addExtraTube(state);
    expect(withExtra.tubes.length).toBe(state.tubes.length + 1);
  });
});

describe("Game 3: 1010! Block Engine", () => {
  it("places shapes, clears full rows, and supports 3x3 bomb", () => {
    const state = createInitial1010State(() => 0);
    expect(POLYOMINO_SHAPES.length).toBe(19);
    const piece1x1 = POLYOMINO_SHAPES[0];
    state.hand = [piece1x1, piece1x1, piece1x1];

    // Fill 9 cells in row 0
    for (let c = 0; c < 9; c += 1) {
      state.grid[0][c] = "#000";
    }
    expect(canPlaceShape(state.grid, piece1x1, 0, 9)).toBe(true);
    const { state: afterClear, linesCleared } = placePiece1010(state, 0, 0, 9);
    expect(linesCleared).toBe(1);
    expect(afterClear.grid[0].every((c) => c === null)).toBe(true);

    afterClear.grid[5][5] = "#FFF";
    const bombed = bomb3x3_1010(afterClear, 5, 5);
    expect(bombed.grid[5][5]).toBeNull();
  });
});

describe("Game 4: Flow Free Engine", () => {
  it("draws paths, truncates crossings, and solves via hints", () => {
    let state = createFlowLevel(1);
    const startRes = startFlowPath(state, { row: 0, col: 0 });
    expect(startRes.activeColor).toBe("R");
    state = extendFlowPath(startRes.state, "R", { row: 0, col: 1 });
    expect(state.paths["R"].length).toBe(2);

    // Apply hints for all pairs -> 100% occupancy victory
    for (let i = 0; i < 4; i += 1) {
      state = applyFlowHint(state).state;
    }
    expect(checkFlowVictory(state)).toBe(true);
    expect(state.solved).toBe(true);
  });
});

describe("Game 5: Ten Crush Engine", () => {
  it("matches equal or sum-to-10 pairs with clear line-of-sight and collapses rows", () => {
    const state = createTenCrushStage(1, () => 0);
    state.grid = [
      [4, 6, null, null, null, null, null, null, null],
      [5, null, null, null, null, null, null, null, 5],
    ];
    expect(canMatchTenCrush(state.grid, { row: 0, col: 0 }, { row: 0, col: 1 })).toBe(true);
    const res = matchPairTenCrush(state, { row: 0, col: 0 }, { row: 0, col: 1 });
    expect(res.matched).toBe(true);
    // Row 0 collapsed
    expect(res.state.grid.length).toBe(1);

    const appended = appendRemainingTenCrush(res.state, true);
    expect(appended.appended).toBe(true);
    expect(appended.state.freeAppendsLeft).toBe(4);
  });
});

describe("Game 6: 2248 Grid Link Engine", () => {
  it("validates 8-way chains and snaps sum up to nearest power of 2", () => {
    const state = createInitial2248State(() => 0);
    state.grid[0][0] = 4;
    state.grid[0][1] = 4;
    state.grid[1][2] = 8;

    const chain = [{ row: 0, col: 0 }];
    expect(canExtendChain(state.grid, chain, { row: 0, col: 1 })).toBe(true);
    chain.push({ row: 0, col: 1 });
    expect(canExtendChain(state.grid, chain, { row: 1, col: 2 })).toBe(true);
    chain.push({ row: 1, col: 2 });

    expect(snapToPowerOf2(16)).toBe(16);
    expect(snapToPowerOf2(18)).toBe(32);

    const { mergedValue } = commitChain2248(state, chain, () => 0);
    expect(mergedValue).toBe(16);
  });
});

describe("Game 7: Nonogram Engine", () => {
  it("computes RLE clues, tracks 3 hearts, and supports revive/reveal", () => {
    expect(computeLineClues([1, 1, 0, 1, 1, 1])).toEqual([2, 3]);
    let state = createNonogramLevel(1);

    // Tap known empty cell in fill mode -> loses 1 heart
    const wrong = applyNonogramTap(state, 0, 0, "fill");
    expect(wrong.mistake).toBe(true);
    expect(wrong.state.hearts).toBe(2);

    state = wrong.state;
    const revived = reviveNonogram(state);
    expect(revived.hearts).toBe(3);

    for (let r = 0; r < state.size; r += 1) {
      state = revealLineNonogram(state, "row", r);
    }
    expect(state.solved).toBe(true);
  });
});

describe("Game 8: SumBreak Engine", () => {
  it("slides, merges bubbles, and finds best hint direction", () => {
    const state = createInitialSumBreakState(() => 0.1);
    const best = findBestSumBreakDirection(state);
    expect(best).not.toBeNull();
    const res = moveSumBreak(state, best!, () => 0.1);
    expect(res.moved).toBe(true);
  });
});

describe("Game 9: Tango Engine", () => {
  it("cycles symbols and solves via hints respecting = and x constraints", () => {
    let state = createTangoLevel(1);
    state = cycleTangoCell(state, 0, 0);
    expect(state.board[0][0]).toBe("S");

    for (let i = 0; i < 36; i += 1) {
      const res = applyTangoHint(state);
      state = res.state;
      if (!res.applied) break;
    }
    expect(isTangoSolved(state)).toBe(true);
    expect(state.solved).toBe(true);
  });
});

describe("Game 10: Word Path Engine", () => {
  it("commits valid traced words and solves via hints", () => {
    let state = createWordPathLevel(1);
    const first = state.targets[0];
    const res = commitWordPath(state, first.path);
    expect(res.matchedWord).toBe(first.word);
    state = res.state;

    while (!state.solved) {
      state = applyWordPathHint(state).state;
    }
    expect(state.solved).toBe(true);
  });
});

describe("Game 11: Wordle (EN & Amharic) Engine", () => {
  it("evaluates English and Amharic Fidel guesses accurately", () => {
    const enEval = evaluateWordleGuess("WATER", "WATER");
    expect(enEval).toEqual(["correct", "correct", "correct", "correct", "correct"]);

    let amGame = createWordleGame("am", 1);
    for (const ch of Array.from(amGame.target)) {
      amGame = appendWordleChar(amGame, ch);
    }
    const sub = submitWordleGuess(amGame);
    expect(sub.submitted).toBe(true);
    expect(sub.state.won).toBe(true);
  });
});

describe("Game 12: Zip Engine", () => {
  it("enforces checkpoint order and solves Hamiltonian path via hints", () => {
    let state = createZipLevel(1);
    // Stepping directly onto checkpoint 2 out of order is blocked
    const blocked = stepZipPath(state, { row: 0, col: 1 });
    expect(blocked.path.length).toBe(2);

    while (!state.solved) {
      state = applyZipHint(state);
    }
    expect(state.solved).toBe(true);
    expect(state.path.length).toBe(state.size * state.size);
  });
});

describe("Game 8: Wood Block Puzzle Engine", () => {
  it("verifies every curated level has an exact, 100% solvable cavity partition", () => {
    for (const lvl of WOOD_LEVELS) {
      let state = createInitialWoodBlockState(lvl.id);
      for (const piece of state.pieces) {
        const res = placeWoodPiece(state, piece.id, piece.solRow, piece.solCol);
        expect(res.placed).toBe(true);
        state = res.state;
      }
      expect(state.won).toBe(true);
    }
  });

  it("supports removing placed pieces, timer expiry, time boost, and hints", () => {
    let state = createInitialWoodBlockState(1);
    const first = state.pieces[0];
    const placed = placeWoodPiece(state, first.id, first.solRow, first.solCol);
    expect(placed.placed).toBe(true);
    expect(placed.state.placed[first.id]).toEqual({
      row: first.solRow,
      col: first.solCol,
    });

    state = removeWoodPiece(placed.state, first.id);
    expect(state.placed[first.id]).toBeUndefined();

    const hinted = applyWoodHint(state);
    expect(hinted.applied).toBe(true);

    const expired = tickWoodTimer(hinted.state, 999);
    expect(expired.timeLeft).toBe(0);
    expect(expired.timeUp).toBe(true);

    const boosted = addWoodTimeBoost(expired, 30);
    expect(boosted.timeUp).toBe(false);
    expect(boosted.timeLeft).toBe(30);
  });
});
