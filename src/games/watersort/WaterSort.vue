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
          <view
            v-for="(color, cIdx) in tube"
            :key="cIdx"
            class="liquid-layer"
            :style="{ backgroundColor: COLOR_PALETTE[color] || '#94A3B8' }"
          />
        </view>
      </view>
    </view>

    <view class="controls-bar">
      <button class="power-btn" :disabled="state.history.length === 0" @tap="useUndo">
        ↩️ {{ t("games.watersort.undo") }}
      </button>
      <button class="power-btn" @tap="useExtraTube">
        ➕ {{ t("games.watersort.extraTube") }}
      </button>
      <button class="power-btn secondary" @tap="restartLevel">
        🔄 {{ t("common.reset") }}
      </button>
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
  gap: 28rpx;
  padding-top: 24rpx;
}

.tubes-grid {
  width: 680rpx;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 28rpx;
  min-height: 520rpx;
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
  width: 96rpx;
  height: 260rpx;
  border: 6rpx solid #334155;
  border-top: none;
  border-bottom-left-radius: 40rpx;
  border-bottom-right-radius: 40rpx;
  background: rgba(255, 255, 255, 0.7);
  display: flex;
  flex-direction: column-reverse;
  overflow: hidden;
  padding-bottom: 4rpx;
}

.liquid-layer {
  width: 100%;
  height: 25%;
  transition: height 180ms ease;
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
