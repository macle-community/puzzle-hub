<template>
  <view class="ws-wrap">
    <view class="tubes-grid">
      <view
        v-for="(tube, idx) in state.tubes"
        :key="idx"
        class="tube-slot"
        :class="{ selected: selectedIdx === idx }"
        @tap="onTubeTap(idx)"
      >
        <view class="tube-glass">
          <view class="tube-rim" />
          <view class="tube-inner">
            <view
              v-for="(color, cIdx) in tube"
              :key="cIdx"
              class="liquid-ball"
              :style="{
                background: `radial-gradient(circle at 32% 30%, #ffffff 0%, ${
                  COLOR_PALETTE[color] || '#94A3B8'
                } 38%, #0f172a 140%)`,
              }"
            />
          </view>
        </view>
      </view>
    </view>

    <GameControls
      theme="dark"
      :show-hint="false"
      :undo-disabled="state.history.length === 0"
      :undo-label="t('games.watersort.undo')"
      @undo="useUndo"
      @restart="restartLevel"
    >
      <button class="extra-btn" @tap="useExtraTube">
        ➕ {{ t("games.watersort.extraTube") }}
      </button>
    </GameControls>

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
import GameControls from "@/components/common/GameControls.vue";
import {
  addExtraTube,
  COLOR_PALETTE,
  createWaterSortLevel,
  pourWater,
  undoWaterSort,
  type WaterSortState,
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

const state = ref<WaterSortState>(createWaterSortLevel(1));
const selectedIdx = ref<number | null>(null);

function syncHudAndSave(): void {
  const score = (state.value.level - 1) * 100 + (state.value.solved ? 100 : 0);
  emit("hud-update", { score, level: state.value.level });
  progressStore.saveGameState("watersort", state.value, score, state.value.level);
}

onMounted(() => {
  const saved = progressStore.getRecord("watersort").savedState as WaterSortState | null;
  if (saved?.tubes?.length) {
    state.value = saved;
  }
  syncHudAndSave();
});

function onTubeTap(idx: number): void {
  if (state.value.solved) return;

  if (selectedIdx.value === null) {
    if (state.value.tubes[idx].length > 0) {
      selectedIdx.value = idx;
    }
    return;
  }

  if (selectedIdx.value === idx) {
    selectedIdx.value = null;
    return;
  }

  const { state: next, poured } = pourWater(state.value, selectedIdx.value, idx);
  selectedIdx.value = null;

  if (!poured) return;
  state.value = next;
  triggerHaptic(userStore.hapticEnabled);
  syncHudAndSave();
  if (state.value.solved) {
    emit("daily-complete");
  }
}

function useUndo(): void {
  if (state.value.history.length === 0) return;
  if (!walletStore.spendCoin(POWERUP_COSTS.WATERSORT_UNDO, "HINT_WATERSORT_UNDO")) {
    emit("need-coins");
    return;
  }
  const prev = undoWaterSort(state.value);
  if (prev) {
    state.value = prev;
    selectedIdx.value = null;
    syncHudAndSave();
  }
}

function useExtraTube(): void {
  if (!walletStore.spendCoin(POWERUP_COSTS.WATERSORT_EXTRA_TUBE, "HINT_WATERSORT_TUBE")) {
    emit("need-coins");
    return;
  }
  state.value = addExtraTube(state.value);
  syncHudAndSave();
}

function restartLevel(): void {
  selectedIdx.value = null;
  state.value = createWaterSortLevel(state.value.level);
  syncHudAndSave();
}

function nextLevel(): void {
  selectedIdx.value = null;
  state.value = createWaterSortLevel(state.value.level + 1);
  syncHudAndSave();
}
</script>

<style scoped>
.ws-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 24rpx;
  padding: 16rpx 0;
  width: 100%;
}

.tubes-grid {
  width: 640rpx;
  background: #ffffff;
  border: 2rpx solid #e2e8f0;
  border-radius: 22rpx;
  padding: 28rpx 16rpx;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 24rpx;
  min-height: 480rpx;
  align-items: center;
}

.tube-slot {
  padding: 8rpx;
  transition: transform 150ms ease;
}

.tube-slot.selected {
  transform: translateY(-16px);
}

.tube-glass {
  width: 92rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.tube-rim {
  width: 104rpx;
  height: 14rpx;
  border: 4rpx solid #64748b;
  border-radius: 999rpx;
  background: #f8fafc;
}

.tube-inner {
  width: 88rpx;
  height: 280rpx;
  border: 4rpx solid #64748b;
  border-top: none;
  border-bottom-left-radius: 44rpx;
  border-bottom-right-radius: 44rpx;
  background: #f8fafc;
  display: flex;
  flex-direction: column-reverse;
  align-items: center;
  gap: 6rpx;
  padding: 10rpx 0;
}

.liquid-ball {
  width: 60rpx;
  height: 60rpx;
  border-radius: 999rpx;
  box-shadow: 0 4rpx 10rpx rgba(0, 0, 0, 0.45);
  transition: transform 150ms ease;
}

.extra-btn {
  flex: 1;
  background: #1e293b;
  color: #f8fafc;
  border: 1px solid #334155;
  font-size: 22rpx;
  font-weight: 700;
  border-radius: 999rpx;
  padding: 14rpx 8rpx;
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
