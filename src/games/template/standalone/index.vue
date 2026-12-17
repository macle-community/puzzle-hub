<template>
  <view class="game-wrap">
    <view class="hud">
      <text class="score-label">Score: {{ state.score }}</text>
      <text class="level-label">Level: {{ state.level }}</text>
    </view>

    <view class="board">
      <!-- Game-specific board rendered here -->
      <view v-for="(row, rIdx) in state.grid" :key="rIdx" class="grid-row">
        <view
          v-for="(val, cIdx) in row"
          :key="cIdx"
          class="cell"
          @tap="actions.onCellTap(rIdx, cIdx)"
        >
          <text v-if="val > 0" class="tile-text">{{ val }}</text>
        </view>
      </view>
    </view>

    <view class="controls">
      <button class="ctrl-btn" @tap="actions.restart">
        {{ t("common.reset") }}
      </button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { shallowRef, onMounted, onUnmounted } from "vue";
import { GameStore } from "./store";
import { createExampleEngine } from "../engine";

// Standalone game — no Pinia, no Game Zone shell imports
const store = new GameStore("example-game");
const engine = createExampleEngine();
const state = shallowRef(engine.initialize(store.load()));

const { t } = useI18n();

onMounted(() => {
  // No shared store initialization
});

onUnmounted(() => {
  // Persist on unmount
  store.save(state.value);
});

const actions = {
  onCellTap(row: number, col: number): void {
    const result = engine.mutate({ type: "move", payload: { row, col } });
    state.value = result.state;
    store.save(state.value);
  },
  restart(): void {
    state.value = engine.initialize();
    store.save(state.value);
  },
};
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
  background: #0f172a;
  color: #ffffff;
  border-radius: 16rpx;
  margin-bottom: 20rpx;
}

.score-label,
.level-label {
  font-size: 28rpx;
  font-weight: 800;
}

.board {
  width: 640rpx;
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

.grid-row {
  flex: 1;
  display: flex;
  gap: 8rpx;
}

.cell {
  flex: 1;
  aspect-ratio: 1;
  background: #f1f5f9;
  border-radius: 12rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.tile-text {
  font-size: 40rpx;
  font-weight: 800;
  color: #18181b;
}

.controls {
  width: 100%;
  padding: 20rpx;
  display: flex;
  justify-content: center;
}

.ctrl-btn {
  background: #0f172a;
  color: #ffffff;
  font-size: 24rpx;
  font-weight: 700;
  border-radius: 12rpx;
  padding: 14rpx 32rpx;
  border: none;
}
</style>
