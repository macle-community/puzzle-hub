<template>
  <view class="sb-wrap">
    <view class="board" @touchstart="onTouchStart" @touchend="onTouchEnd">
      <view v-for="(row, rIdx) in state.grid" :key="rIdx" class="grid-row">
        <view v-for="(val, cIdx) in row" :key="cIdx" class="cell">
          <view v-if="val === 0" class="empty-dot" />
          <view
            v-else
            class="bubble"
            :style="bubbleStyle(val)"
          >
            <text class="bubble-text">{{ val }}</text>
          </view>
        </view>
      </view>
    </view>

    <text v-if="hintDir" class="hint-pill">💡 {{ hintDir.toUpperCase() }}</text>

    <GameControls
      :undo-disabled="state.history.length === 0"
      :undo-label="t('games.sumbreak.undo')"
      :hint-label="t('games.sumbreak.hint')"
      @undo="useUndo"
      @hint="useHint"
      @restart="restart"
    />

    <view class="dpad">
      <button class="dpad-btn" @tap="applyMove('up')">▲</button>
      <view class="dpad-mid">
        <button class="dpad-btn" @tap="applyMove('left')">◀</button>
        <button class="dpad-btn" @tap="applyMove('down')">▼</button>
        <button class="dpad-btn" @tap="applyMove('right')">▶</button>
      </view>
    </view>

    <view v-if="state.gameOver" class="gameover-card">
      <text class="gameover-title">{{ t("common.gameOver") }}</text>
      <button class="restart-btn" @tap="restart">{{ t("common.reset") }}</button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, shallowRef } from "vue";
import { useI18n } from "vue-i18n";
import { POWERUP_COSTS } from "@/constants/catalog";
import { useProgressStore } from "@/stores/progressStore";
import { useWalletStore } from "@/stores/walletStore";
import { useUserStore } from "@/stores/userStore";
import { hapticCooldown } from "@/utils/perf";
import type { GameHudUpdate } from "@/types/game";
import GameControls from "@/components/common/GameControls.vue";
import {
  createInitialSumBreakState,
  findBestSumBreakDirection,
  moveSumBreak,
  undoSumBreak,
  type SumBreakDirection,
  type SumBreakState,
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

const state = shallowRef<SumBreakState>(createInitialSumBreakState());
const hintDir = ref<SumBreakDirection | null>(null);
let startX = 0;
let startY = 0;
let dailyClaimed = false;

const BUBBLE_COLORS: Record<number, string> = {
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

function bubbleStyle(val: number): Record<string, string> {
  const tier = Math.min(8, Math.max(1, Math.log2(val)));
  const size = 64 + tier * 10;
  return {
    width: `${size}rpx`,
    height: `${size}rpx`,
    backgroundColor: BUBBLE_COLORS[val] || "#6366F1",
  };
}

function syncHud(): void {
  emit("hud-update", { score: state.value.score });
}

function syncHudAndSave(): void {
  syncHud();
  progressStore.saveGameState("sumbreak", state.value, state.value.score, 1);
}

function checkDailyComplete(): void {
  if (state.value.grid.some((r) => r.some((v) => v >= 512)) && !dailyClaimed) {
    dailyClaimed = true;
    syncHudAndSave();
    emit("daily-complete");
  }
}

onMounted(() => {
  const saved = progressStore.getRecord("sumbreak").savedState as SumBreakState | null;
  if (saved?.grid?.length === 4) {
    state.value = saved;
  }
  syncHudAndSave();
});

onUnmounted(() => {
  progressStore.flushPersist();
});

function onTouchStart(e: TouchEvent): void {
  const touch = e.touches?.[0];
  if (!touch) return;
  startX = touch.clientX;
  startY = touch.clientY;
}

function onTouchEnd(e: TouchEvent): void {
  const touch = e.changedTouches?.[0];
  if (!touch) return;
  const dx = touch.clientX - startX;
  const dy = touch.clientY - startY;
  if (Math.max(Math.abs(dx), Math.abs(dy)) <= 30) return;

  const dir: SumBreakDirection =
    Math.abs(dx) > Math.abs(dy)
      ? dx > 0
        ? "right"
        : "left"
      : dy > 0
        ? "down"
        : "up";
  applyMove(dir);
}

function applyMove(dir: SumBreakDirection): void {
  hintDir.value = null;
  const { state: next, moved } = moveSumBreak(state.value, dir);
  if (!moved) return;
  state.value = next;
  hapticCooldown(userStore.hapticEnabled);
  syncHud();
  checkDailyComplete();
}

function useUndo(): void {
  if (state.value.history.length === 0) return;
  if (!walletStore.spendCoin(POWERUP_COSTS.SUMBREAK_UNDO, "HINT_SUMBREAK_UNDO")) {
    emit("need-coins");
    return;
  }
  const prev = undoSumBreak(state.value);
  if (prev) {
    state.value = prev;
    hapticCooldown(userStore.hapticEnabled);
    syncHud();
  }
}

function useHint(): void {
  if (!walletStore.spendCoin(POWERUP_COSTS.SUMBREAK_HINT, "HINT_SUMBREAK")) {
    emit("need-coins");
    return;
  }
  hintDir.value = findBestSumBreakDirection(state.value);
}

function restart(): void {
  hintDir.value = null;
  state.value = createInitialSumBreakState();
  syncHudAndSave();
}
</script>

<style scoped>
.sb-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20rpx;
  width: 100%;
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

.hint-pill {
  background: #0f172a;
  color: #fbbf24;
  padding: 6rpx 22rpx;
  border-radius: 999rpx;
  font-size: 24rpx;
  font-weight: 800;
}

.dpad {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8rpx;
}

.dpad-mid {
  display: flex;
  gap: 12rpx;
}

.dpad-btn {
  width: 84rpx;
  height: 64rpx;
  background: #e2e8f0;
  color: #18181b;
  font-size: 24rpx;
  font-weight: 800;
  border-radius: 14rpx;
  border: none;
  display: flex;
  align-items: center;
  justify-content: center;
}

.gameover-card {
  width: 640rpx;
  background: #fee2e2;
  border-radius: 18rpx;
  padding: 18rpx 24rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.gameover-title {
  font-size: 28rpx;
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
