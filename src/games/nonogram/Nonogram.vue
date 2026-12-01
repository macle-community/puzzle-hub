<template>
  <view class="ng-wrap">
    <!-- Hearts & Puzzle Title -->
    <view class="status-bar">
      <text class="puzzle-title">{{ state.title }} ({{ state.size }}x{{ state.size }})</text>
      <view class="hearts-row">
        <text v-for="h in 3" :key="h" class="heart">
          {{ h <= state.hearts ? "❤️" : "🖤" }}
        </text>
      </view>
    </view>

    <!-- Nonogram Grid with Clues -->
    <view class="nonogram-card">
      <view class="col-clues-row">
        <view class="corner-spacer" />
        <view
          v-for="(clues, cIdx) in state.colClues"
          :key="cIdx"
          class="col-clue-box"
          :class="{ revealable: revealMode }"
          @tap="onClueTap('col', cIdx)"
        >
          <text v-for="(n, i) in clues" :key="i" class="clue-num">{{ n }}</text>
        </view>
      </view>

      <view v-for="(row, rIdx) in state.board" :key="rIdx" class="grid-row">
        <view
          class="row-clue-box"
          :class="{ revealable: revealMode }"
          @tap="onClueTap('row', rIdx)"
        >
          <text class="clue-num">{{ state.rowClues[rIdx].join(" ") }}</text>
        </view>
        <view
          v-for="(cell, cIdx) in row"
          :key="cIdx"
          class="cell"
          :class="{
            filled: cell === 1,
            marked: cell === -1,
          }"
          @tap="onCellTap(rIdx, cIdx)"
        >
          <text v-if="cell === -1" class="mark-x">✕</text>
        </view>
      </view>
    </view>

    <text v-if="revealMode" class="hint-banner">
      ✨ {{ t("games.nonogram.revealPrompt") }}
    </text>

    <!-- Fill / Mark-X Toggle -->
    <view class="mode-toggle">
      <view
        class="mode-btn"
        :class="{ active: inputMode === 'fill' }"
        @tap="inputMode = 'fill'"
      >
        <text class="mode-text" :class="{ activeText: inputMode === 'fill' }">
          ⬛ {{ t("games.nonogram.fillMode") }}
        </text>
      </view>
      <view
        class="mode-btn"
        :class="{ active: inputMode === 'mark' }"
        @tap="inputMode = 'mark'"
      >
        <text class="mode-text" :class="{ activeText: inputMode === 'mark' }">
          ✕ {{ t("games.nonogram.markMode") }}
        </text>
      </view>
    </view>

    <view class="controls-bar">
      <button
        class="power-btn"
        :class="{ active: revealMode }"
        @tap="revealMode = !revealMode"
      >
        ✨ {{ t("games.nonogram.reveal") }}
      </button>
      <button class="power-btn secondary" @tap="restartLevel">
        🔄 {{ t("common.reset") }}
      </button>
    </view>

    <view v-if="state.gameOver" class="gameover-card">
      <text class="gameover-title">{{ t("common.gameOver") }}</text>
      <view class="gameover-actions">
        <button class="revive-btn" @tap="useRevive">
          ❤️ {{ t("games.nonogram.revive") }}
        </button>
        <button class="restart-btn" @tap="restartLevel">{{ t("common.reset") }}</button>
      </view>
    </view>

    <view v-if="state.solved" class="victory-card">
      <text class="victory-text">🎉 {{ t("common.victory") }}</text>
      <button class="next-btn" @tap="nextLevel">{{ t("common.nextLevel") }}</button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { POWERUP_COSTS } from "@/constants/catalog";
import { useProgressStore } from "@/stores/progressStore";
import { useWalletStore } from "@/stores/walletStore";
import { useUserStore } from "@/stores/userStore";
import { triggerHaptic } from "@/utils/feedback";
import type { GameHudUpdate } from "@/types/game";
import {
  applyNonogramTap,
  createNonogramLevel,
  revealLineNonogram,
  reviveNonogram,
  type InputMode,
  type NonogramState,
} from "./engine";

const emit = defineEmits<{
  (e: "hud-update", payload: GameHudUpdate): void;
  (e: "need-coins"): void;
  (e: "daily-complete"): void;
}>();

const { t } = useI18n();
const progressStore = useProgressStore();
const walletStore = useWalletStore();
const userStore = useUserStore();

const state = ref<NonogramState>(createNonogramLevel(1));
const inputMode = ref<InputMode>("fill");
const revealMode = ref(false);

function syncHudAndSave(): void {
  const score = (state.value.level - 1) * 100 + (state.value.solved ? 100 : 0);
  emit("hud-update", { score, level: state.value.level });
  progressStore.saveGameState("nonogram", state.value, score, state.value.level);
}

onMounted(() => {
  const saved = progressStore.getRecord("nonogram").savedState as NonogramState | null;
  if (saved?.board?.length && saved?.solution?.length) {
    state.value = saved;
  }
  syncHudAndSave();
});

function onCellTap(row: number, col: number): void {
  if (revealMode.value) return;
  const { state: next, mistake } = applyNonogramTap(
    state.value,
    row,
    col,
    inputMode.value
  );
  state.value = next;
  if (mistake || state.value.solved) {
    triggerHaptic(userStore.hapticEnabled);
  }
  syncHudAndSave();
  if (state.value.solved) {
    emit("daily-complete");
  }
}

function onClueTap(axis: "row" | "col", index: number): void {
  if (!revealMode.value) return;
  if (!walletStore.spendCoin(POWERUP_COSTS.NONOGRAM_REVEAL, "HINT_NONOGRAM_LINE")) {
    revealMode.value = false;
    emit("need-coins");
    return;
  }
  state.value = revealLineNonogram(state.value, axis, index);
  revealMode.value = false;
  triggerHaptic(userStore.hapticEnabled);
  syncHudAndSave();
  if (state.value.solved) {
    emit("daily-complete");
  }
}

function useRevive(): void {
  if (!walletStore.spendCoin(POWERUP_COSTS.NONOGRAM_REVIVE, "HINT_NONOGRAM_REVIVE")) {
    emit("need-coins");
    return;
  }
  state.value = reviveNonogram(state.value);
  syncHudAndSave();
}

function restartLevel(): void {
  revealMode.value = false;
  state.value = createNonogramLevel(state.value.level);
  syncHudAndSave();
}

function nextLevel(): void {
  revealMode.value = false;
  state.value = createNonogramLevel(state.value.level + 1);
  syncHudAndSave();
}
</script>

<style scoped>
.ng-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16rpx;
}

.status-bar {
  width: 660rpx;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.puzzle-title {
  font-size: 26rpx;
  font-weight: 800;
  color: #0f172a;
}

.hearts-row {
  display: flex;
  gap: 6rpx;
}

.heart {
  font-size: 28rpx;
}

.nonogram-card {
  width: 660rpx;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 18rpx;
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

.revealable {
  background: #fef08a;
  border: 1px dashed #eab308;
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

.hint-banner {
  font-size: 24rpx;
  font-weight: 700;
  color: #854d0e;
  background: #fef9c3;
  padding: 8rpx 20rpx;
  border-radius: 999rpx;
}

.mode-toggle {
  width: 660rpx;
  display: flex;
  background: #e2e8f0;
  border-radius: 16rpx;
  padding: 6rpx;
  gap: 6rpx;
}

.mode-btn {
  flex: 1;
  padding: 14rpx 0;
  border-radius: 12rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.mode-btn.active {
  background: #0f172a;
}

.mode-text {
  font-size: 24rpx;
  font-weight: 700;
  color: #334155;
}

.activeText {
  color: #ffffff;
}

.controls-bar {
  width: 660rpx;
  display: flex;
  gap: 12rpx;
}

.power-btn {
  flex: 1;
  background: #0f172a;
  color: #ffffff;
  font-size: 22rpx;
  font-weight: 700;
  border-radius: 14rpx;
  padding: 14rpx 8rpx;
  border: none;
}

.power-btn.active {
  background: #ca8a04;
}

.power-btn.secondary {
  background: #e2e8f0;
  color: #0f172a;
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

.gameover-actions {
  display: flex;
  gap: 10rpx;
}

.revive-btn {
  background: #dc2626;
  color: #ffffff;
  font-size: 22rpx;
  font-weight: 700;
  border-radius: 12rpx;
  padding: 10rpx 18rpx;
  border: none;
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
