<template>
  <view class="game-wrap">
    <view class="hud">
      <text class="score-label">Score: {{ view.state.score }}</text>
      <text class="level-label">Best: {{ view.state.score }}</text>
    </view>

    <view class="board" @touchstart="onTouchStart" @touchend="onTouchEnd">
      <view
        v-for="(row, rIdx) in view.state.grid"
        :key="rIdx"
        class="grid-row"
      >
        <view
          v-for="(val, cIdx) in row"
          :key="cIdx"
          class="cell"
        >
          <view v-if="val === 0" class="empty-dot" />
          <view
            v-else
            class="bubble"
            :style="{ width: bubbleSize(val) + 'rpx', height: bubbleSize(val) + 'rpx', backgroundColor: bubbleColor(val) }"
          >
            <text class="bubble-text">{{ val }}</text>
          </view>
        </view>
      </view>
    </view>

    <view class="controls">
      <button class="ctrl-btn" @tap="view.actions.undo">↩ Undo</button>
      <button class="ctrl-btn" @tap="view.actions.hint">💡 Hint</button>
      <button class="ctrl-btn" @tap="view.actions.restart">🔄 Restart</button>
    </view>

    <view v-if="view.state.gameOver" class="gameover-card">
      <text class="gameover-title">Game Over</text>
      <button class="restart-btn" @tap="view.actions.restart">Play Again</button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { createViewGuard } from "@/games/view-guard";
import { useSumBreakGame } from "../useSumBreakGame";
import { sumbreakStore } from "./store";
import { UniHaptics } from "@/infrastructure/uniAdapters";
import { onUnmounted } from "vue";

const { t } = useI18n();

const composable = useSumBreakGame({
  persistence: sumbreakStore as any,
  haptics: new UniHaptics(),
});

const view = createViewGuard(composable, {
  allowedStateKeys: ["state"],
  allowedActions: ["move", "undo", "hint", "restart", "save"],
});

let startX = 0;
let startY = 0;

const onTouchStart = (e: TouchEvent) => {
  const touch = e.touches?.[0];
  if (!touch) return;
  startX = touch.clientX;
  startY = touch.clientY;
};

const onTouchEnd = (e: TouchEvent) => {
  const touch = e.changedTouches?.[0];
  if (!touch) return;
  const dx = touch.clientX - startX;
  const dy = touch.clientY - startY;
  if (Math.max(Math.abs(dx), Math.abs(dy)) <= 30) return;

  const dir =
    Math.abs(dx) > Math.abs(dy)
      ? dx > 0
        ? "right"
        : "left"
      : dy > 0
        ? "down"
        : "up";

  view.actions.move(dir);
};

const bubbleSize = (val: number) => {
  const tier = Math.min(8, Math.max(1, Math.log2(val)));
  return 64 + tier * 10;
};

const bubbleColor = (val: number) => {
  const colors: Record<number, string> = {
    2: "#60B5F7",
    4: "#38D9F5",
    8: "#7BF0A5",
    16: "#A6F58C",
    32: "#D4F279",
    64: "#F0D865",
    128: "#F7B259",
    256: "#F27979",
    512: "#E85D9C",
    1024: "#A855F7",
    2048: "#6366F1",
  };
  return colors[val] || "#6366F1";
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
  padding: 14rpx;
  display: flex;
  flex-direction: column;
  gap: 8rpx;
  touch-action: none;
}

.grid-row {
  flex: 1;
  display: flex;
  gap: 8rpx;
}

.cell {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}

.empty-dot {
  width: 34rpx;
  height: 34rpx;
  border-radius: 999rpx;
  background: #e6e1d6;
}

.bubble {
  border-radius: 999rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: transform 120ms ease;
}

.bubble-text {
  font-size: 30rpx;
  font-weight: 700;
  color: #1f2937;
}

.controls {
  width: 100%;
  padding: 20rpx;
  display: flex;
  gap: 12rpx;
  justify-content: center;
}

.ctrl-btn {
  background: #8f7a66;
  color: #ffffff;
  font-size: 24rpx;
  font-weight: 700;
  border-radius: 12rpx;
  padding: 14rpx 32rpx;
  border: none;
}

.gameover-card {
  width: 640rpx;
  background: #fee2e2;
  border-radius: 18rpx;
  padding: 20rpx 24rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.gameover-title {
  font-size: 32rpx;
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
