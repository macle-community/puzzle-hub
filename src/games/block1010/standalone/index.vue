<template>
  <view class="game-wrap">
    <view class="hud">
      <text class="score-label">Score: {{ view.state.score }}</text>
      <text class="level-label">Best: {{ view.state.score }}</text>
    </view>

    <view id="b10-board" class="board" @touchstart="onTouchStart" @touchend="onTouchEnd">
      <view v-for="(row, rIdx) in view.state.grid" :key="rIdx" class="grid-row">
        <view
          v-for="(cell, cIdx) in row"
          :key="cIdx"
          class="cell"
          :class="{
            filledWood: cell !== null,
            ghostValid: view.state.ghostValid && ghostCells.some((g) => g.r === rIdx && g.c === cIdx),
            ghostInvalid: view.state.ghostInvalid && ghostCells.some((g) => g.r === rIdx && g.c === cIdx),
          }"
          :style="{ backgroundColor: cell ? '#F3D5A5' : '#4A2511' }"
          @tap="onCellTap(rIdx, cIdx)"
        />
      </view>
    </view>

    <text v-if="view.state.bombMode" class="hint-banner">
      💣 {{ t("games.block1010.bombPrompt") }}
    </text>

    <view class="hand-row">
      <view
        v-for="(piece, idx) in view.state.hand"
        :key="idx"
        class="hand-slot"
        :class="{ selected: selectedHandIdx === idx }"
        @tap="selectHand(idx)"
      >
        <view v-if="piece" class="mini-piece">
          <view
            v-for="r in getShapeBounds(piece).rows"
            :key="r"
            class="mini-row"
          >
            <view
              v-for="c in getShapeBounds(piece).cols"
              :key="c"
              class="mini-cell"
              :style="{
                backgroundColor: hasCell(piece.cells, r - 1, c - 1)
                  ? piece.color
                  : 'transparent',
              }"
            />
          </view>
        </view>
      </view>
    </view>

    <view class="controls">
      <button class="ctrl-btn" @tap="view.actions.refresh">🔀 Refresh</button>
      <button class="ctrl-btn" :class="{ active: view.state.bombMode }" @tap="view.actions.bomb(centerBombRow, centerBombCol)">💣 Bomb</button>
      <button class="ctrl-btn" @tap="view.actions.restart">🔄 Restart</button>
    </view>

    <view v-if="view.state.gameOver" class="gameover-card">
      <text class="gameover-title">{{ t("common.gameOver") }}</text>
      <button class="restart-btn" @tap="view.actions.restart">{{ t("common.reset") }}</button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { createViewGuard } from "@/games/view-guard";
import { useBlock1010Game } from "../useBlock1010Game";
import { block1010Store } from "./store";
import { UniHaptics } from "@/infrastructure/uniAdapters";
import { onUnmounted, ref, computed } from "vue";

const { t } = useI18n();

const composable = useBlock1010Game({
  persistence: block1010Store as any,
  haptics: new UniHaptics(),
});

const view = createViewGuard(composable, {
  allowedStateKeys: ["state"],
  allowedActions: ["place", "refresh", "bomb", "restart", "save"],
});

const selectedHandIdx = ref<number | null>(null);
const ghostCells = ref<Array<{ r: number; c: number }>>([]);
const centerBombRow = ref(5);
const centerBombCol = ref(5);

const getShapeBounds = (piece: any) => {
  const rows = new Set<number>();
  const cols = new Set<number>();
  for (const [dr, dc] of piece.cells) {
    rows.add(dr + 1);
    cols.add(dc + 1);
  }
  return { rows: Array.from(rows), cols: Array.from(cols) };
};

const hasCell = (cells: any[], r: number, c: number) => {
  return cells.some(([cr, cc]) => cr === r && cc === c);
};

const onTouchStart = (e: TouchEvent) => {
  const touch = e.touches?.[0];
  if (!touch) return;
  // Simple touch handling - in production this would map to grid coordinates
  const cellSize = 640 / 10;
  const col = Math.floor((touch.clientX - 20) / cellSize);
  const row = Math.floor((touch.clientY - 100) / cellSize);
  if (row >= 0 && row < 10 && col >= 0 && col < 10 && selectedHandIdx !== null) {
    view.actions.place(selectedHandIdx.value, row, col);
    selectedHandIdx.value = null;
  }
};

const onTouchEnd = () => {};

const selectHand = (idx: number) => {
  if (!view.state.hand[idx]) return;
  selectedHandIdx.value = selectedHandIdx.value === idx ? null : idx;
};

const onCellTap = (row: number, col: number) => {
  if (selectedHandIdx !== null) {
    view.actions.place(selectedHandIdx.value, row, col);
    selectedHandIdx.value = null;
  }
};

onUnmounted(() => {
  view.actions.save();
});
</script>

<style scoped>
.game-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 18rpx;
  width: 100%;
  min-height: 100vh;
  background: #f8fafc;
  padding: 20rpx;
  box-sizing: border-box;
}

.hud {
  width: 100%;
  display: flex;
  justify-content: space-between;
  padding: 16rpx 24rpx;
  background: #ffffff;
  color: #0f172a;
  border-radius: 22rpx;
  margin-bottom: 20rpx;
  box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.1);
}

.score-label,
.level-label {
  font-size: 32rpx;
  font-weight: 800;
}

.board {
  width: 640rpx;
  height: 640rpx;
  background: #33180a;
  border: 6rpx solid #8b5a2b;
  border-radius: 22rpx;
  padding: 10rpx;
  display: flex;
  flex-direction: column;
  gap: 4rpx;
}

.grid-row {
  flex: 1;
  display: flex;
  gap: 4rpx;
}

.cell {
  flex: 1;
  border-radius: 6rpx;
}

.cell.filledWood {
  box-shadow: inset 0 2rpx 4rpx rgba(255, 255, 255, 0.7),
    inset 0 -3rpx 4rpx rgba(139, 90, 43, 0.55);
}

.cell.ghostValid {
  opacity: 0.65;
  border: 2rpx solid #0f172a;
}

.cell.ghostInvalid {
  background-color: #fecaca !important;
}

.hand-row {
  width: 640rpx;
  display: flex;
  gap: 14rpx;
}

.hand-slot {
  flex: 1;
  height: 150rpx;
  background: #ffffff;
  border: 2rpx solid #e2e8f0;
  border-radius: 18rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.hand-slot.selected {
  border-color: #d97706;
  background: #fef3c7;
}

.mini-piece {
  display: flex;
  flex-direction: column;
  gap: 3rpx;
}

.mini-row {
  display: flex;
  gap: 3rpx;
}

.mini-cell {
  width: 20rpx;
  height: 20rpx;
  border-radius: 4rpx;
}

.controls {
  width: 100%;
  padding: 20rpx;
  display: flex;
  gap: 12rpx;
  justify-content: center;
  flex-wrap: wrap;
}

.ctrl-btn {
  background: #8f7a66;
  color: #ffffff;
  font-size: 22rpx;
  font-weight: 700;
  border-radius: 12rpx;
  padding: 14rpx 32rpx;
  border: none;
  flex: 1;
  max-width: 150rpx;
}

.ctrl-btn.active {
  background: #dc2626;
}

.gameover-card {
  width: 640rpx;
  background: #fee2e2;
  border-radius: 18rpx;
  padding: 18rpx 24rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.gameover-title {
  font-size: 28rpx;
  font-weight: 800;
  color: #991b1b;
}

.restart-btn {
  background: #991b1b;
  color: #ffffff;
  font-size: 24rpx;
  font-weight: 700;
  border-radius: 12rpx;
  padding: 10rpx 24rpx;
  border: none;
}
</style>
