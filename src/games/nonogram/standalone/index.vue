<template>
  <view class="game-wrap">
    <view class="hud">
      <text class="score-label">{{ view.state.title }}</text>
      <text class="level-label">Hearts: {{ view.state.hearts }}</text>
    </view>

    <view class="nonogram-card">
      <view class="col-clues-row">
        <view class="corner-spacer" />
        <view
          v-for="(clues, cIdx) in view.state.colClues"
          :key="cIdx"
          class="col-clue-box"
        >
          <text v-for="(n, i) in clues" :key="i" class="clue-num">{{ n }}</text>
        </view>
      </view>

      <view
        v-for="(row, rIdx) in view.state.board"
        :key="rIdx"
        class="grid-row"
      >
        <view class="row-clue-box">
          <text class="clue-num">{{ view.state.rowClues[rIdx].join(" ") }}</text>
        </view>
        <view
          v-for="(cell, cIdx) in row"
          :key="cIdx"
          class="cell"
          :class="{
            filled: cell === 1,
            marked: cell === -1,
          }"
          @tap="onCellTap(rIdx, cIdx, 'fill')"
          @longpress="onCellTap(rIdx, cIdx, 'mark')"
        >
          <text v-if="cell === -1" class="mark-x">✕</text>
        </view>
      </view>
    </view>

    <view class="mode-toggle">
      <view class="mode-btn" @tap="inputMode = 'fill'">
        <text class="mode-text" :class="{ activeText: inputMode === 'fill' }">
          ⬛ {{ t("games.nonogram.fillMode") }}
        </text>
      </view>
      <view class="mode-btn" @tap="inputMode = 'mark'">
        <text class="mode-text" :class="{ activeText: inputMode === 'mark' }">
          ✕ {{ t("games.nonogram.markMode") }}
        </text>
      </view>
    </view>

    <view class="controls">
      <button class="ctrl-btn" @tap="view.actions.hint">✨ Reveal</button>
      <button class="ctrl-btn" @tap="view.actions.revive">❤️ Revive</button>
      <button class="ctrl-btn" @tap="view.actions.restart">🔄 Restart</button>
      <button class="ctrl-btn" @tap="view.actions.nextLevel">⏭ Next</button>
    </view>

    <view v-if="view.state.solved" class="victory-card">
      <text class="victory-text">🎉 {{ t("common.victory") }}</text>
      <button class="next-btn" @tap="view.actions.nextLevel">{{ t("common.nextLevel") }}</button>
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
import { useNonogramGame } from "../useNonogramGame";
import { nonogramStore } from "./store";
import { UniHaptics } from "@/infrastructure/uniAdapters";
import { onUnmounted, ref, computed } from "vue";

const { t } = useI18n();

const composable = useNonogramGame({
  persistence: nonogramStore as any,
  haptics: new UniHaptics(),
});

const view = createViewGuard(composable, {
  allowedStateKeys: ["state"],
  allowedActions: ["tap", "reveal", "revive", "restart", "nextLevel", "save"],
});

const inputMode = ref<"fill" | "mark">("fill");

const onCellTap = (row: number, col: number, mode: "fill" | "mark") => {
  view.actions.tap(row, col, mode);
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

.nonogram-card {
  width: 640rpx;
  background: #ffffff;
  border: 2rpx solid #e2e8f0;
  border-radius: 22rpx;
  padding: 14rpx;
  display: flex;
  flex-direction: column;
  gap: 4rpx;
}

.col-clues-row {
  display: flex;
  gap: 4rpx;
  margin-bottom: 4rpx;
}

.corner-spacer {
  width: 96rpx;
  flex-shrink: 0;
}

.col-clue-box {
  flex: 1;
  min-height: 76rpx;
  background: #f1f5f9;
  border-radius: 6rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  padding: 4rpx 0;
}

.grid-row {
  display: flex;
  gap: 4rpx;
  align-items: stretch;
}

.row-clue-box {
  width: 96rpx;
  flex-shrink: 0;
  background: #f1f5f9;
  border-radius: 6rpx;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  padding: 0 8rpx;
}

.clue-num {
  font-size: 20rpx;
  font-weight: 700;
  color: #334155;
  line-height: 1.15;
}

.cell {
  flex: 1;
  aspect-ratio: 1;
  min-height: 44rpx;
  background: #f8fafc;
  border: 1px solid #cbd5e1;
  border-radius: 6rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.cell.filled {
  background: #0f172a;
  border-color: #0f172a;
}

.cell.marked {
  background: #e2e8f0;
}

.mark-x {
  font-size: 22rpx;
  font-weight: 700;
  color: #64748b;
}

.mode-toggle {
  width: 640rpx;
  display: flex;
  background: #e2e8f0;
  border-radius: 999rpx;
  padding: 6rpx;
  gap: 6rpx;
}

.mode-btn {
  flex: 1;
  padding: 14rpx 0;
  border-radius: 999rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.mode-btn.active {
  background: #18181b;
}

.mode-text {
  font-size: 24rpx;
  font-weight: 700;
  color: #334155;
}

.activeText {
  color: #ffffff;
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

.gameover-card {
  width: 660rpx;
  background: #fee2e2;
  border-radius: 18rpx;
  padding: 18rpx 20rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.gameover-title {
  font-size: 26rpx;
  font-weight: 800;
  color: #991b1b;
}

.restart-btn {
  background: #334155;
  color: #ffffff;
  font-size: 22rpx;
  font-weight: 700;
  border-radius: 12rpx;
  padding: 10rpx 18rpx;
  border: none;
}

.victory-card {
  width: 660rpx;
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
