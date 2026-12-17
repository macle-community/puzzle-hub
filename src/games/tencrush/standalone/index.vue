<template>
  <view class="game-wrap">
    <view class="hud">
      <text class="score-label">Stage: {{ view.state.stage }}</text>
      <text class="level-label">Score: {{ view.state.score }}</text>
      <text class="appends-label">Appends: {{ view.state.freeAppendsLeft }}</text>
    </view>

    <scroll-view scroll-y class="board-scroll">
      <view class="board">
        <view
          v-for="(row, rIdx) in view.state.grid"
          :key="rIdx"
          class="grid-row"
        >
          <view
            v-for="(val, cIdx) in row"
            :key="cIdx"
            class="cell"
            :class="{ empty: val === null, selected: selectedIdx?.row === rIdx && selectedIdx?.col === cIdx }"
            @tap="onCellTap(rIdx, cIdx)"
          >
            <text v-if="val !== null" class="cell-num">{{ val }}</text>
          </view>
        </view>
      </view>
    </scroll-view>

    <view class="controls">
      <button class="ctrl-btn" @tap="view.actions.undo">↩ Undo</button>
      <button class="ctrl-btn" @tap="view.actions.hint">💡 Hint</button>
      <button class="ctrl-btn" @tap="view.actions.append(true)">➕ Append</button>
      <button class="ctrl-btn" @tap="view.actions.restart">🔄 Restart</button>
      <button class="ctrl-btn" @tap="view.actions.nextStage">⏭ Next Stage</button>
    </view>

    <view v-if="view.state.cleared" class="victory-card">
      <text class="victory-text">🎉 {{ t("common.victory") }}</text>
      <button class="next-btn" @tap="view.actions.nextStage">{{ t("common.nextLevel") }}</button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { createViewGuard } from "@/games/view-guard";
import { useTenCrushGame } from "../useTenCrushGame";
import { tencrushStore } from "./store";
import { UniHaptics } from "@/infrastructure/uniAdapters";
import { onUnmounted } from "vue";

const { t } = useI18n();

const composable = useTenCrushGame({
  persistence: tencrushStore as any,
  haptics: new UniHaptics(),
});

const view = createViewGuard(composable, {
  allowedStateKeys: ["state"],
  allowedActions: ["match", "append", "hint", "restart", "nextStage", "save"],
});

let selectedIdx: { row: number; col: number } | null = null;

const onCellTap = (row: number, col: number) => {
  if (view.state.grid[row]?.[col] === null) return;

  if (!selectedIdx) {
    selectedIdx = { row, col };
  } else if (selectedIdx.row === row && selectedIdx.col === col) {
    selectedIdx = null;
  } else {
    view.actions.match(selectedIdx, { row, col });
    selectedIdx = null;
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
  gap: 20rpx;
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
.level-label,
.appends-label {
  font-size: 28rpx;
  font-weight: 800;
}

.board-scroll {
  width: 640rpx;
  max-height: 680rpx;
  background: #ffffff;
  border: 2rpx solid #e2e8f0;
  border-radius: 22rpx;
  padding: 14rpx;
}

.board {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

.grid-row {
  display: flex;
  gap: 6rpx;
}

.cell {
  flex: 1;
  height: 64rpx;
  background: #f1f5f9;
  border-radius: 12rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.cell.empty {
  background: #f8fafc;
}

.cell.selected {
  background: #ec4899;
}

.cell.selected .cell-num {
  color: #ffffff;
}

.cell-num {
  font-size: 30rpx;
  font-weight: 800;
  color: #18181b;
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
  background: #18181b;
  color: #ffffff;
  font-size: 22rpx;
  font-weight: 700;
  border-radius: 999rpx;
  padding: 14rpx 8rpx;
  border: none;
  flex: 1;
  max-width: 150rpx;
}

.victory-card {
  width: 640rpx;
  background: #dcfce7;
  border-radius: 18rpx;
  padding: 20rpx 24rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.victory-text {
  font-size: 28rpx;
  font-weight: 800;
  color: #166534;
}

.next-btn {
  background: #16a34a;
  color: #ffffff;
  font-size: 24rpx;
  font-weight: 700;
  border-radius: 12rpx;
  padding: 10rpx 24rpx;
  border: none;
}
</style>
