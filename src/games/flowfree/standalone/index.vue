<template>
  <view class="game-wrap">
    <view class="hud">
      <text class="score-label">Level: {{ view.state.level }}</text>
      <text class="level-label">Connected: {{ connectedCount }} / {{ totalPairs }}</text>
    </view>

    <view
      id="ff-board"
      class="board"
      @touchstart="onTouchStart"
      @touchend="onTouchEnd"
    >
      <view
        v-for="(row, rIdx) in boardCells"
        :key="`${view.state.size}-${rIdx}`"
        class="grid-row"
      >
        <view
          v-for="(cell, cIdx) in row"
          :key="`${view.state.size}-${rIdx}-${cIdx}`"
          class="cell"
          :class="cell.tintClass"
          @tap="onCellTap(rIdx, cIdx)"
        >
          <view
            v-if="cell.endpointColor"
            class="node-dot"
            :class="[
              `dot-${cell.endpointColor}`,
              { selectedNode: cell.isSelected },
            ]"
          />
        </view>
      </view>
    </view>

    <view class="controls">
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
import { useFlowFreeGame } from "../useFlowFreeGame";
import { flowfreeStore } from "./store";
import { UniHaptics } from "@/infrastructure/uniAdapters";
import { onUnmounted, computed } from "vue";

const { t } = useI18n();

const composable = useFlowFreeGame({
  persistence: flowfreeStore as any,
  haptics: new UniHaptics(),
});

const view = createViewGuard(composable, {
  allowedStateKeys: ["state"],
  allowedActions: ["startPath", "extendPath", "hint", "restart", "nextLevel", "save"],
});

const totalPairs = computed(() => Object.keys(view.state.endpoints).length);
const connectedCount = computed(() =>
  Object.keys(view.state.endpoints).filter((c) => {
    const path = view.state.paths[c];
    const ends = view.state.endpoints[c];
    if (!path || path.length < 2 || !ends) return false;
    const first = path[0];
    const last = path[path.length - 1];
    return (
      (first.row === ends[0].row && first.col === ends[0].col &&
        last.row === ends[1].row && last.col === ends[1].col) ||
      (first.row === ends[1].row && first.col === ends[1].col &&
        last.row === ends[0].row && last.col === ends[0].col)
    );
  }).length
);

const boardCells = computed(() => {
  const size = view.state.size;
  const cells: any[][] = [];
  for (let r = 0; r < size; r++) {
    const row: any[] = [];
    for (let c = 0; c < size; c++) {
      const endpointColor = Object.keys(view.state.endpoints).find(color => {
        const ends = view.state.endpoints[color];
        return (ends[0].row === r && ends[0].col === c) || (ends[1].row === r && ends[1].col === c);
      });
      row.push({
        row: r,
        col: c,
        tintClass: ``,
        endpointColor,
        isSelected: false,
      });
    }
    cells.push(row);
  }
  return cells;
});

let activeColor: string | null = null;

const onTouchStart = (e: TouchEvent) => {
  const touch = e.touches?.[0];
  if (!touch) return;
  const cellSize = 640 / view.state.size;
  const col = Math.floor((touch.clientX - 20) / cellSize);
  const row = Math.floor((touch.clientY - 100) / cellSize);
  if (row >= 0 && row < view.state.size && col >= 0 && col < view.state.size) {
    view.actions.startPath({ row, col });
    // Set active color to the tapped endpoint
    const endpointColor = Object.keys(view.state.endpoints).find(color => {
      const ends = view.state.endpoints[color];
      return (ends[0].row === row && ends[0].col === col) || (ends[1].row === row && ends[1].col === col);
    });
    activeColor = endpointColor;
  }
};

const onTouchEnd = () => {
  activeColor = null;
};

const onCellTap = (row: number, col: number) => {
  const endpointColor = Object.keys(view.state.endpoints).find(color => {
    const ends = view.state.endpoints[color];
    return (ends[0].row === row && ends[0].col === col) || (ends[1].row === row && ends[1].col === col);
  });
  if (endpointColor && activeColor === endpointColor) {
    view.actions.extendPath(endpointColor, { row, col });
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
.level-label {
  font-size: 32rpx;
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
  width: 640rpx;
  height: 640rpx;
  background: #ffffff;
  border: 2rpx solid #cbd5e1;
  border-radius: 22rpx;
  padding: 8rpx;
  display: flex;
  flex-direction: column;
  gap: 0;
  overflow: hidden;
}

.grid-row {
  flex: 1;
  display: flex;
  gap: 0;
}

.cell {
  flex: 1;
  background-color: #f8fafc;
  border: 1rpx solid #e2e8f0;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
}

.node-dot {
  width: 72%;
  height: 72%;
  border-radius: 999rpx;
  border: 4rpx solid rgba(255, 255, 255, 0.92);
  box-sizing: border-box;
  z-index: 3;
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
