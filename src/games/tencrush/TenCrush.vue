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

    <view class="controls-bar">
      <button class="power-btn" @tap="onAppendTap">
        ➕ {{ t("games.tencrush.append") }} ({{ state.freeAppendsLeft }})
      </button>
      <button class="power-btn" @tap="useHint">
        💡 {{ t("games.tencrush.hint") }}
      </button>
      <button class="power-btn secondary" @tap="restart">
        🔄 {{ t("common.reset") }}
      </button>
    </view>

    <view v-if="state.cleared" class="victory-card">
      <text class="victory-text">🎉 {{ t("common.victory") }}</text>
      <button class="next-btn" @tap="nextStage">{{ t("common.nextLevel") }}</button>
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

const state = ref<TenCrushState>(createTenCrushStage(1));
const selected = ref<TenCoord | null>(null);
const hintedPair = ref<[TenCoord, TenCoord] | null>(null);

function syncHudAndSave(): void {
  emit("hud-update", { score: state.value.score, level: state.value.stage });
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
    triggerHaptic(userStore.hapticEnabled);
    syncHudAndSave();
    if (state.value.cleared) {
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
      syncHudAndSave();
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
    syncHudAndSave();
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
  gap: 18rpx;
}

.board-scroll {
  width: 660rpx;
  max-height: 680rpx;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 18rpx;
  padding: 12rpx;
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
  border-radius: 10rpx;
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
  color: #0f172a;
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

.power-btn.secondary {
  background: #e2e8f0;
  color: #0f172a;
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
