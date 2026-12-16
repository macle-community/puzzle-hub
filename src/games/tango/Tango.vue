<template>
  <view class="tg-wrap">
    <view class="board">
      <view v-for="(row, rIdx) in state.board" :key="rIdx" class="grid-row">
        <view
          v-for="(val, cIdx) in row"
          :key="cIdx"
          class="cell"
          :class="{ fixed: state.fixedKeys.includes(`${rIdx},${cIdx}`) }"
          @tap="onCellTap(rIdx, cIdx)"
        >
          <text v-if="val === 'S'" class="symbol">🟠</text>
          <text v-else-if="val === 'M'" class="symbol">🌙</text>

          <view v-if="rightConstraint(rIdx, cIdx)" class="edge-badge">
            <text class="edge-text">{{ rightConstraint(rIdx, cIdx) }}</text>
          </view>
        </view>
      </view>
    </view>

    <GameControls
      theme="dark"
      :undo-disabled="state.history.length === 0"
      :undo-label="t('games.tango.undo')"
      :hint-label="t('games.tango.hint')"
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
  applyTangoHint,
  createTangoLevel,
  cycleTangoCell,
  undoTango,
  type TangoState,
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

const state = shallowRef<TangoState>(createTangoLevel(1));

function syncHud(): void {
  const score = (state.value.level - 1) * 100 + (state.value.solved ? 100 : 0);
  emit("hud-update", { score, level: state.value.level });
}

function syncHudAndSave(): void {
  syncHud();
  progressStore.saveGameState("tango", state.value, scoreForLevel(), state.value.level);
}

function scoreForLevel(): number {
  return (state.value.level - 1) * 100 + (state.value.solved ? 100 : 0);
}

onMounted(() => {
  const saved = progressStore.getRecord("tango").savedState as TangoState | null;
  if (saved?.board?.length === 6) {
    state.value = saved;
  }
  syncHudAndSave();
});

onUnmounted(() => {
  progressStore.flushPersist();
});

function rightConstraint(r: number, c: number): string | null {
  const found = state.value.constraints.find(
    (k) => k.r1 === r && k.c1 === c && k.r2 === r && k.c2 === c + 1
  );
  return found ? (found.type === "=" ? "=" : "×") : null;
}

function onCellTap(row: number, col: number): void {
  const next = cycleTangoCell(state.value, row, col);
  if (next === state.value) return;
  state.value = next;
  hapticCooldown(userStore.hapticEnabled);
  syncHud();
  if (state.value.solved) {
    syncHudAndSave();
    emit("daily-complete");
  }
}

function useUndo(): void {
  if (state.value.history.length === 0) return;
  if (!walletStore.spendCoin(POWERUP_COSTS.TANGO_UNDO, "HINT_TANGO_UNDO")) {
    emit("need-coins");
    return;
  }
  const prev = undoTango(state.value);
  if (prev) {
    state.value = prev;
    hapticCooldown(userStore.hapticEnabled);
    syncHud();
  }
}

function useHint(): void {
  if (state.value.solved) return;
  if (!walletStore.spendCoin(POWERUP_COSTS.TANGO_HINT, "HINT_TANGO")) {
    emit("need-coins");
    return;
  }
  const res = applyTangoHint(state.value);
  if (res.applied) {
    state.value = res.state;
    hapticCooldown(userStore.hapticEnabled);
    syncHud();
    if (state.value.solved) {
      syncHudAndSave();
      emit("daily-complete");
    }
  }
}

function restartLevel(): void {
  state.value = createTangoLevel(state.value.level);
  syncHudAndSave();
}

function nextLevel(): void {
  state.value = createTangoLevel(state.value.level + 1);
  syncHudAndSave();
}
</script>

<style scoped>
.tg-wrap {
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
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.grid-row {
  flex: 1;
  display: flex;
}

.cell {
  flex: 1;
  border: 1rpx solid #e2e8f0;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
}

.cell.fixed {
  background: #f1f5f9;
}

.symbol {
  font-size: 38rpx;
}

.edge-badge {
  position: absolute;
  right: -14rpx;
  z-index: 5;
  width: 28rpx;
  height: 28rpx;
  border-radius: 6rpx;
  background: #e5e7eb;
  display: flex;
  align-items: center;
  justify-content: center;
}

.edge-text {
  font-size: 20rpx;
  font-weight: 800;
  color: #111827;
}

.controls-bar {
  width: 630rpx;
  display: flex;
  gap: 12rpx;
}

.dark-btn {
  flex: 1;
  background: #262626;
  color: #f8fafc;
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
