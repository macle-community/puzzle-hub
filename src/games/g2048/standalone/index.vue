<template>
  <view class="game-wrap">
    <view class="hud">
      <text class="score-label">Score: {{ view.state.score }}</text>
      <text class="level-label">Best: {{ view.state.score }}</text>
    </view>

    <view
      class="board"
      @touchstart="onTouchStart"
      @touchend="onTouchEnd"
      @touchcancel="onTouchEnd"
    >
      <view
        v-for="(row, rIdx) in view.state.grid"
        :key="rIdx"
        class="grid-row"
      >
        <view
          v-for="(val, cIdx) in row"
          :key="cIdx"
          class="tile"
          :class="`tile-${val}`"
          @tap="onTileTap(rIdx, cIdx)"
        >
          <text v-if="val > 0" class="tile-text">{{ val }}</text>
        </view>
      </view>
    </view>

    <view class="controls">
      <button class="ctrl-btn" @tap="view.actions.undo">↩ Undo</button>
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
import { useG2048Game } from "../useG2048Game";
import { g2048Store } from "./store";
import { UniHaptics } from "@/infrastructure/uniAdapters";
import { onUnmounted, ref } from "vue";

const { t } = useI18n();

const composable = useG2048Game({
  persistence: g2048Store as any,
  haptics: new UniHaptics(),
});

const view = createViewGuard(composable, {
  allowedStateKeys: ["state"],
  allowedActions: ["move", "undo", "hammer", "restart", "save"],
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
  const absDx = Math.abs(dx);
  const absDy = Math.abs(dy);
  if (Math.max(absDx, absDy) < 30) return;

  if (absDx > absDy) {
    view.actions.move(dx > 0 ? "right" : "left");
  } else {
    view.actions.move(dy > 0 ? "down" : "up");
  }
};

const onTileTap = (row: number, col: number) => {
  view.actions.hammer(row, col);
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
  background: #bbada0;
  color: #776e65;
  border-radius: 22rpx;
  margin-bottom: 20rpx;
}

.score-label,
.level-label {
  font-size: 32rpx;
  font-weight: 800;
}

.board {
  width: 640rpx;
  height: 640rpx;
  background: #bbada0;
  border-radius: 22rpx;
  padding: 16rpx;
  display: flex;
  flex-direction: column;
  gap: 14rpx;
  touch-action: none;
}

.grid-row {
  flex: 1;
  display: flex;
  gap: 14rpx;
}

.tile {
  flex: 1;
  border-radius: 14rpx;
  background: rgba(238, 228, 218, 0.35);
  display: flex;
  align-items: center;
  justify-content: center;
}

.tile-text {
  font-size: 40rpx;
  font-weight: 800;
  color: #776e65;
}

.tile-2 { background: #eee4da; }
.tile-4 { background: #ede0c8; }
.tile-8 { background: #f2b179; }
.tile-8 .tile-text { color: #ffffff; }
.tile-16 { background: #f59563; }
.tile-16 .tile-text { color: #ffffff; }
.tile-32 { background: #f67c5f; }
.tile-32 .tile-text { color: #ffffff; }
.tile-64 { background: #f65e3b; }
.tile-64 .tile-text { color: #ffffff; }
.tile-128,
.tile-256,
.tile-512 { background: #edcf72; }
.tile-128 .tile-text,
.tile-256 .tile-text,
.tile-512 .tile-text { color: #ffffff; font-size: 34rpx; }
.tile-1024,
.tile-2048,
.tile-4096 { background: #edc22e; }
.tile-1024 .tile-text,
.tile-2048 .tile-text,
.tile-4096 .tile-text { color: #ffffff; font-size: 30rpx; }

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

.gameover-card {
  width: 640rpx;
  background: #eee4da;
  border-radius: 18rpx;
  padding: 20rpx 24rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.gameover-title {
  font-size: 32rpx;
  font-weight: 800;
  color: #776e65;
}

.restart-btn {
  background: #8f7a66;
  color: #ffffff;
  font-size: 24rpx;
  font-weight: 700;
  border-radius: 12rpx;
  padding: 10rpx 24rpx;
  border: none;
}
</style>
