<template>
  <view class="game-wrap">
    <view class="hud">
      <text class="score-label">Level: {{ view.state.level }}</text>
      <text class="level-label">Found: {{ view.state.foundWords.length }} / {{ view.state.targets.length }}</text>
    </view>

    <view id="wp-board" class="board">
      <view
        v-for="(row, rIdx) in view.state.grid"
        :key="rIdx"
        class="grid-row"
      >
        <view
          v-for="(char, cIdx) in row"
          :key="cIdx"
          class="cell"
          :class="{ blocked: char === ' ' }"
          :style="cellStyle(rIdx, cIdx)"
          @tap="onCellTap(rIdx, cIdx)"
        >
          <text v-if="char !== ' '" class="letter">{{ char }}</text>
        </view>
      </view>
    </view>

    <view class="controls">
      <button class="ctrl-btn" @tap="view.actions.clearDraft">↩ Clear</button>
      <button class="ctrl-btn" @tap="view.actions.commitDraft">✓ Commit</button>
      <button class="ctrl-btn" @tap="view.actions.hint">💡 Hint</button>
      <button class="ctrl-btn" @tap="view.actions.restart">🔄 Restart</button>
      <button class="ctrl-btn" @tap="view.actions.nextLevel">⏭ Next</button>
    </view>

    <view v-if="view.state.solved" class="victory-card">
      <text class="victory-text">🎉 {{ t("common.victory") }}</text>
      <button class="next-btn" @tap="view.actions.nextLevel">{{ t("common.nextLevel") }}</button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { createViewGuard } from "@/games/view-guard";
import { useWordPathGame } from "../useWordPathGame";
import { wordpathStore } from "./store";
import { UniHaptics } from "@/infrastructure/uniAdapters";
import { onUnmounted } from "vue";

const { t } = useI18n();

const composable = useWordPathGame({
  persistence: wordpathStore as any,
  haptics: new UniHaptics(),
});

const view = createViewGuard(composable, {
  allowedStateKeys: ["state"],
  allowedActions: ["commitDraft", "extendDraft", "setDraft", "clearDraft", "hint", "restart", "nextLevel", "save"],
});

const cellStyle = (r: number, c: number) => {
  if (view.state.grid[r][c] === " ") return { backgroundColor: "#E2E8F0" };
  return { backgroundColor: "#F1F5F9", color: "#18181B" };
};

const onCellTap = (row: number, col: number) => {
  view.actions.extendDraft({ row, col });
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
.level-label {
  font-size: 32rpx;
  font-weight: 800;
}

.board {
  width: 640rpx;
  height: 640rpx;
  background: #ffffff;
  border: 2rpx solid #e2e8f0;
  border-radius: 22rpx;
  padding: 12rpx;
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}

.grid-row {
  flex: 1;
  display: flex;
  gap: 6rpx;
}

.cell {
  flex: 1;
  border-radius: 14rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.cell.blocked {
  background: #E2E8F0;
}

.letter {
  font-size: 32rpx;
  font-weight: 800;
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
  width: 620rpx;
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
