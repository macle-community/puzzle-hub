<template>
  <view class="game-wrap">
    <view class="hud">
      <text class="score-label">Level: {{ view.state.level }}</text>
      <text class="level-label">Path: {{ view.state.path.length }} / {{ view.state.size * view.state.size }}</text>
    </view>

    <view id="zip-board" class="board" @touchstart="onTouchStart" @touchend="onTouchEnd">
      <view v-for="r in view.state.size" :key="r" class="grid-row">
        <view
          v-for="c in view.state.size"
          :key="c"
          class="cell"
          :style="cellStyle(r - 1, c - 1)"
          @tap="onCellTap(r - 1, c - 1)"
        >
          <view v-if="checkpointAt(r - 1, c - 1)" class="dot-node">
            <text class="dot-num">{{ checkpointAt(r - 1, c - 1) }}</text>
          </view>
        </view>
      </view>
    </view>

    <view class="controls">
      <button class="ctrl-btn" @tap="view.actions.undoStep">↩ Undo</button>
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
import { useZipGame } from "../useZipGame";
import { zipStore } from "./store";
import { UniHaptics } from "@/infrastructure/uniAdapters";
import { onMounted, onUnmounted, computed, ref } from "vue";

// #ifdef MP-WEIXIN
import { createSelectorQuery } from "@dcloudio/uni-app";
// #endif

const { t } = useI18n();

const composable = useZipGame({
  persistence: zipStore as any,
  haptics: new UniHaptics(),
});

const view = createViewGuard(composable, {
  allowedStateKeys: ["state"],
  allowedActions: ["stepPath", "undoStep", "hint", "restart", "nextLevel", "save"],
});

let boardRect: { left: number; top: number; width: number } | null = null;

const cellSize = computed(() => {
  if (!boardRect) return 60;
  return boardRect.width / view.state.size;
});

const measureBoard = () => {
  // #ifdef MP-WEIXIN
  const query = uni.createSelectorQuery();
  query
    .select("#zip-board")
    .boundingClientRect((rect) => {
      if (rect && !Array.isArray(rect) && rect.width) {
        boardRect = {
          left: rect.left ?? 0,
          top: rect.top ?? 0,
          width: rect.width,
        };
      }
    })
    .exec();
  // #endif
};

onMounted(() => {
  setTimeout(measureBoard, 150);
});

const checkpointAt = (row: number, col: number) => {
  const found = view.state.checkpoints.find(
    (c) => c.row === row && c.col === col
  );
  return found ? found.num : null;
};

const cellStyle = (row: number, col: number) => {
  const idx = view.state.path.findIndex((p) => p.row === row && p.col === col);
  if (idx === -1) return { backgroundColor: "#F1F5F9" };
  const ratio = idx / Math.max(1, view.state.size * view.state.size - 1);
  return {
    backgroundColor: ratio < 0.5 ? "#10B981" : "#0EA5E9",
  };
};

const onTouchStart = (e: TouchEvent) => {
  const touch = e.touches?.[0];
  if (!touch || !boardRect) return;
  const cs = cellSize.value;
  const col = Math.floor((touch.clientX - boardRect.left) / cs);
  const row = Math.floor((touch.clientY - boardRect.top) / cs);
  if (row >= 0 && row < view.state.size && col >= 0 && col < view.state.size) {
    view.actions.stepPath({ row, col });
  }
};

const onTouchEnd = () => {};

const onCellTap = (row: number, col: number) => {
  view.actions.stepPath({ row, col });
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
  padding: 10rpx;
  display: flex;
  flex-direction: column;
  gap: 4rpx;
  touch-action: none;
}

.grid-row {
  flex: 1;
  display: flex;
  gap: 4rpx;
}

.cell {
  flex: 1;
  border-radius: 12rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.dot-node {
  width: 62%;
  height: 62%;
  border-radius: 999rpx;
  background: #ffffff;
  border: 3rpx solid #18181b;
  display: flex;
  align-items: center;
  justify-content: center;
}

.dot-num {
  font-size: 24rpx;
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
  width: 630rpx;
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
