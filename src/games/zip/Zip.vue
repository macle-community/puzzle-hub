<template>
  <view class="zip-wrap">
    <view
      id="zip-board"
      class="board"
      @touchstart="onTouchStart"
      @touchmove="onTouchMove"
      @touchend="onTouchEnd"
    >
      <view v-for="r in state.size" :key="`${state.level}-${r}`" class="grid-row">
        <view
          v-for="c in state.size"
          :key="`${state.level}-${r}-${c}`"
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

    <GameControls
      theme="dark"
      :undo-disabled="state.path.length <= 1"
      :undo-label="t('games.zip.undo')"
      :hint-label="t('games.zip.hint')"
      @undo="useUndo"
      @hint="useHint"
      @restart="restartLevel"
    />

    <view v-if="state.solved" class="victory-card">
      <text class="victory-text">🎉 {{ t("common.victory") }}</text>
      <button class="next-btn" @tap="nextLevel">{{ t("common.nextLevel") }}</button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { getCurrentInstance, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { POWERUP_COSTS } from "@/constants/catalog";
import { useProgressStore } from "@/stores/progressStore";
import { useWalletStore } from "@/stores/walletStore";
import { useUserStore } from "@/stores/userStore";
import { triggerHaptic } from "@/utils/feedback";
import type { GameHudUpdate } from "@/types/game";
import GameControls from "@/components/common/GameControls.vue";
import {
  applyZipHint,
  createZipLevel,
  stepZipPath,
  undoZipStep,
  type ZipCoord,
  type ZipState,
} from "./engine";

const emit = defineEmits<{
  (e: "hud-update", payload: GameHudUpdate): void;
  (e: "need-coins"): void;
  (e: "daily-complete"): void;
}>();

const { t } = useI18n();
const instance = getCurrentInstance();
const progressStore = useProgressStore();
const walletStore = useWalletStore();
const userStore = useUserStore();

const state = ref<ZipState>(createZipLevel(1));
let boardRect: { left: number; top: number; width: number } | null = null;

function syncHudAndSave(): void {
  const score = (state.value.level - 1) * 100 + (state.value.solved ? 100 : 0);
  emit("hud-update", { score, level: state.value.level });
  progressStore.saveGameState("zip", state.value, score, state.value.level);
}

function measureBoard(): void {
  const query = uni.createSelectorQuery().in(instance?.proxy);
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
}

onMounted(() => {
  const saved = progressStore.getRecord("zip").savedState as ZipState | null;
  if (saved?.size && saved?.checkpoints) {
    state.value = saved;
  }
  syncHudAndSave();
  setTimeout(measureBoard, 150);
});

function coordFromTouch(e: TouchEvent): ZipCoord | null {
  const touch = e.touches?.[0];
  if (!touch || !boardRect) return null;
  const cellSize = boardRect.width / state.value.size;
  const col = Math.floor((touch.clientX - boardRect.left) / cellSize);
  const row = Math.floor((touch.clientY - boardRect.top) / cellSize);
  if (row < 0 || row >= state.value.size || col < 0 || col >= state.value.size) {
    return null;
  }
  return { row, col };
}

function onTouchStart(): void {
  measureBoard();
}

function onTouchMove(e: TouchEvent): void {
  if (state.value.solved) return;
  const pt = coordFromTouch(e);
  if (!pt) return;
  const next = stepZipPath(state.value, pt);
  if (next !== state.value) {
    state.value = next;
    if (state.value.solved) {
      triggerHaptic(userStore.hapticEnabled);
      syncHudAndSave();
      emit("daily-complete");
    }
  }
}

function onTouchEnd(): void {
  syncHudAndSave();
}

function onCellTap(row: number, col: number): void {
  const next = stepZipPath(state.value, { row, col });
  if (next !== state.value) {
    state.value = next;
    triggerHaptic(userStore.hapticEnabled);
    syncHudAndSave();
    if (state.value.solved) emit("daily-complete");
  }
}

function checkpointAt(row: number, col: number): number | null {
  const found = state.value.checkpoints.find(
    (c) => c.row === row && c.col === col
  );
  return found ? found.num : null;
}

function cellStyle(row: number, col: number): Record<string, string> {
  const idx = state.value.path.findIndex((p) => p.row === row && p.col === col);
  if (idx === -1) return { backgroundColor: "#1C1917" };
  const ratio = idx / Math.max(1, state.value.size * state.value.size - 1);
  // Smooth green -> teal -> sky-blue gradient along path
  return {
    backgroundColor: ratio < 0.5 ? "#047857" : "#0284C7",
  };
}

function useUndo(): void {
  if (state.value.path.length <= 1) return;
  if (!walletStore.spendCoin(POWERUP_COSTS.ZIP_UNDO, "HINT_ZIP_UNDO")) {
    emit("need-coins");
    return;
  }
  state.value = undoZipStep(state.value);
  syncHudAndSave();
}

function useHint(): void {
  if (state.value.solved) return;
  if (!walletStore.spendCoin(POWERUP_COSTS.ZIP_HINT, "HINT_ZIP")) {
    emit("need-coins");
    return;
  }
  state.value = applyZipHint(state.value);
  triggerHaptic(userStore.hapticEnabled);
  syncHudAndSave();
  if (state.value.solved) emit("daily-complete");
}

function restartLevel(): void {
  state.value = createZipLevel(state.value.level);
  syncHudAndSave();
}

function nextLevel(): void {
  state.value = createZipLevel(state.value.level + 1);
  syncHudAndSave();
  setTimeout(measureBoard, 100);
}
</script>

<style scoped>
.zip-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 22rpx;
  background: #111111;
  padding: 24rpx 16rpx;
  border-radius: 24rpx;
}

.board {
  width: 630rpx;
  height: 630rpx;
  background: #0a0a0a;
  border: 2rpx solid #27272a;
  border-radius: 18rpx;
  padding: 8rpx;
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
  background: #09090b;
  border: 3rpx solid #52525b;
  display: flex;
  align-items: center;
  justify-content: center;
}

.dot-num {
  font-size: 24rpx;
  font-weight: 800;
  color: #ffffff;
}

.controls-bar {
  width: 630rpx;
  display: flex;
  gap: 12rpx;
}

.dark-btn {
  flex: 1;
  background: #262626;
  color: #ffffff;
  font-size: 22rpx;
  font-weight: 700;
  border-radius: 999rpx;
  padding: 14rpx 8rpx;
  border: none;
}

.dark-btn.secondary {
  background: #334155;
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
