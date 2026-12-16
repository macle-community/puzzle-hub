<template>
  <view class="tc-wrap">
    <scroll-view scroll-y class="board-scroll">
      <view class="board">
        <view v-for="(row, rIdx) in state.grid" :key="rIdx" class="grid-row">
          <view
            v-for="(val, cIdx) in row"
            :key="cIdx"
            class="cell"
            :class="{
              empty: val === null,
              selected: isSelected(rIdx, cIdx),
              hinted: isHinted(rIdx, cIdx),
            }"
            @tap="onCellTap(rIdx, cIdx)"
          >
            <text v-if="val !== null" class="cell-num">{{ val }}</text>
          </view>
        </view>
      </view>
    </scroll-view>

    <GameControls
      :show-undo="false"
      :hint-label="t('games.tencrush.hint')"
      @hint="useHint"
      @restart="restart"
    >
      <button class="extra-btn" @tap="onAppendTap">
        ➕ {{ t("games.tencrush.append") }} ({{ state.freeAppendsLeft }})
      </button>
    </GameControls>

    <view v-if="state.cleared" class="victory-card">
      <text class="victory-text">🎉 {{ t("common.victory") }}</text>
      <button class="next-btn" @tap="nextStage">{{ t("common.nextLevel") }}</button>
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
  appendRemainingTenCrush,
  createTenCrushStage,
  findHintPairTenCrush,
  matchPairTenCrush,
  type TenCoord,
  type TenCrushState,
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

const state = shallowRef<TenCrushState>(createTenCrushStage(1));
const selected = ref<TenCoord | null>(null);
const hintedPair = ref<[TenCoord, TenCoord] | null>(null);

function syncHud(): void {
  emit("hud-update", { score: state.value.score, level: state.value.stage });
}

function syncHudAndSave(): void {
  syncHud();
  progressStore.saveGameState(
    "tencrush",
    state.value,
    state.value.score,
    state.value.stage
  );
}

onMounted(() => {
  const saved = progressStore.getRecord("tencrush").savedState as TenCrushState | null;
  if (saved?.grid?.length) {
    state.value = saved;
  }
  syncHudAndSave();
});

onUnmounted(() => {
  progressStore.flushPersist();
});

function isSelected(row: number, col: number): boolean {
  return selected.value?.row === row && selected.value?.col === col;
}

function isHinted(row: number, col: number): boolean {
  if (!hintedPair.value) return false;
  return hintedPair.value.some((p) => p.row === row && p.col === col);
}

function onCellTap(row: number, col: number): void {
  if (state.value.grid[row]?.[col] === null) return;
  hintedPair.value = null;

  if (!selected.value) {
    selected.value = { row, col };
    return;
  }

  if (selected.value.row === row && selected.value.col === col) {
    selected.value = null;
    return;
  }

  const { state: next, matched } = matchPairTenCrush(
    state.value,
    selected.value,
    { row, col }
  );
  if (matched) {
    state.value = next;
    selected.value = null;
    hapticCooldown(userStore.hapticEnabled);
    syncHud();
    if (state.value.cleared) {
      syncHudAndSave();
      emit("daily-complete");
    }
  } else {
    selected.value = { row, col };
  }
}

function onAppendTap(): void {
  if (state.value.freeAppendsLeft > 0) {
    const res = appendRemainingTenCrush(state.value, true);
    if (res.appended) {
      state.value = res.state;
      syncHud();
    }
    return;
  }

  if (!walletStore.spendCoin(POWERUP_COSTS.TENCRUSH_APPEND, "HINT_TENCRUSH_APPEND")) {
    emit("need-coins");
    return;
  }
  const res = appendRemainingTenCrush(state.value, false);
  if (res.appended) {
    state.value = res.state;
    syncHud();
  }
}

function useHint(): void {
  const pair = findHintPairTenCrush(state.value.grid);
  if (!pair) {
    uni.showToast({ title: t("games.tencrush.append"), icon: "none" });
    return;
  }
  if (!walletStore.spendCoin(POWERUP_COSTS.TENCRUSH_HINT, "HINT_TENCRUSH")) {
    emit("need-coins");
    return;
  }
  hintedPair.value = pair;
  hapticCooldown(userStore.hapticEnabled);
}

function restart(): void {
  selected.value = null;
  hintedPair.value = null;
  state.value = createTenCrushStage(state.value.stage);
  syncHudAndSave();
}

function nextStage(): void {
  selected.value = null;
  hintedPair.value = null;
  const next = createTenCrushStage(state.value.stage + 1);
  next.score = state.value.score;
  state.value = next;
  syncHudAndSave();
}
</script>

<style scoped>
.tc-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20rpx;
  width: 100%;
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
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

.grid-row {
  display: flex;
  gap: 6rpx;
}

.cell {
  flex: 1;
  height: 64rpx;
  background: #f1f5f9;
  border-radius: 12rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.cell.empty {
  background: #f8fafc;
}

.cell.selected {
  background: #ec4899;
}

.cell.selected .cell-num {
  color: #ffffff;
}

.cell.hinted {
  background: #fde047;
}

.cell-num {
  font-size: 30rpx;
  font-weight: 800;
  color: #18181b;
}

.extra-btn {
  flex: 1;
  background: #18181b;
  color: #ffffff;
  font-size: 22rpx;
  font-weight: 700;
  border-radius: 999rpx;
  padding: 14rpx 8rpx;
  border: none;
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
