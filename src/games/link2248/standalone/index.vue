<template>
  <view class="game-wrap">
    <view class="hud">
      <text class="score-label">Score: {{ view.state.score }}</text>
      <text class="level-label">Max: {{ view.state.maxTile }}</text>
    </view>

    <view id="l22-board" class="board" @touchstart="onTouchStart" @touchend="onTouchEnd">
      <view v-for="(row, rIdx) in view.state.grid" :key="rIdx" class="grid-row">
        <view
          v-for="(val, cIdx) in row"
          :key="cIdx"
          class="tile"
          :style="{ backgroundColor: tileColor(val) }"
          @tap="onTileTap(rIdx, cIdx)"
        >
          <text class="tile-text">{{ val }}</text>
        </view>
      </view>
    </view>

    <view class="controls">
      <button class="ctrl-btn" @tap="view.actions.restart">🔄 Restart</button>
    </view>

    <view v-if="view.state.maxTile >= 256" class="victory-card">
      <text class="victory-text">🎉 {{ t("common.victory") }}</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { createViewGuard } from "@/games/view-guard";
import { useLink2248Game } from "../useLink2248Game";
import { link2248Store } from "./store";
import { UniHaptics } from "@/infrastructure/uniAdapters";
import { onUnmounted } from "vue";

const { t } = useI18n();

const composable = useLink2248Game({
  persistence: link2248Store as any,
  haptics: new UniHaptics(),
});

const view = createViewGuard(composable, {
  allowedStateKeys: ["state"],
  allowedActions: ["commitChain", "swap", "smash", "restart", "save"],
});

const chain: Array<{ row: number; col: number }> = [];

let startX = 0;
let startY = 0;

const tileColor = (val: number) => {
  const colors: Record<number, string> = {
    2: "#E24A4A",
    4: "#F5A623",
    8: "#2D9CDB",
    16: "#8BC34A",
    32: "#A16D58",
    64: "#6FCF97",
    128: "#7E57C2",
    256: "#C62828",
    512: "#FB8C00",
    1024: "#6366F1",
    2048: "#EAB308",
  };
  return colors[val] || "#0F172A";
};

const onTouchStart = (e: TouchEvent) => {
  const touch = e.touches?.[0];
  if (!touch) return;
  startX = touch.clientX;
  startY = touch.clientY;
  const cellSize = 600 / 5;
  const col = Math.floor((touch.clientX - 30) / cellSize);
  const row = Math.floor((touch.clientY - 100) / cellSize);
  if (row >= 0 && row < 7 && col >= 0 && col < 5) {
    chain.push({ row, col });
  }
};

const onTouchEnd = () => {
  if (chain.length >= 2) {
    view.actions.commitChain(chain);
  }
  chain.length = 0;
};

const onTileTap = (row: number, col: number) => {
  // Single tap does nothing in link2248 - chain requires drag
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
  width: 600rpx;
  height: 760rpx;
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

.tile {
  flex: 1;
  clip-path: polygon(25% 4%, 75% 4%, 98% 50%, 75% 96%, 25% 96%, 2% 50%);
  display: flex;
  align-items: center;
  justify-content: center;
  transition: transform 100ms ease;
}

.tile-text {
  font-size: 30rpx;
  font-weight: 800;
  color: #ffffff;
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
  font-size: 22rpx;
  font-weight: 700;
  border-radius: 12rpx;
  padding: 14rpx 32rpx;
  border: none;
  flex: 1;
  max-width: 150rpx;
}

.victory-card {
  width: 600rpx;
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
</style>
