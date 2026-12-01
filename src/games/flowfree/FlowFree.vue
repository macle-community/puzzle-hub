<template>
  <view class="ff-wrap">
    <view
      id="ff-board"
      class="board"
      @touchstart="onTouchStart"
      @touchmove.stop.prevent="onTouchMove"
      @touchend="onTouchEnd"
    >
      <view v-for="r in state.size" :key="r" class="grid-row">
        <view
          v-for="c in state.size"
          :key="c"
          class="cell"
          :style="cellStyle(r - 1, c - 1)"
        >
          <view
            v-if="endpointColor(r - 1, c - 1)"
            class="node-dot"
            :style="{ backgroundColor: FLOW_COLORS[endpointColor(r - 1, c - 1)!] }"
          />
        </view>
      </view>
    </view>

    <view class="controls-bar">
      <button class="power-btn" @tap="useHint">
        💡 {{ t("games.flowfree.hint") }}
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
import { getCurrentInstance, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { POWERUP_COSTS } from "@/constants/catalog";
import { useProgressStore } from "@/stores/progressStore";
import { useWalletStore } from "@/stores/walletStore";
import { useUserStore } from "@/stores/userStore";
import { triggerHaptic } from "@/utils/feedback";
import type { GameHudUpdate } from "@/types/game";
import {
  applyFlowHint,
  createFlowLevel,
  extendFlowPath,
  FLOW_COLORS,
  startFlowPath,
  type FlowFreeState,
  type Point,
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

const state = ref<FlowFreeState>(createFlowLevel(1));
const activeColor = ref<string | null>(null);
let boardRect: { left: number; top: number; width: number } | null = null;

function syncHudAndSave(): void {
  const score = (state.value.level - 1) * 100 + (state.value.solved ? 100 : 0);
  emit("hud-update", { score, level: state.value.level });
  progressStore.saveGameState("flowfree", state.value, score, state.value.level);
}

function measureBoard(): void {
  const query = uni.createSelectorQuery().in(instance?.proxy);
  query
    .select("#ff-board")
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
  const saved = progressStore.getRecord("flowfree").savedState as FlowFreeState | null;
  if (saved?.size && saved?.endpoints) {
    state.value = saved;
  }
  syncHudAndSave();
  setTimeout(measureBoard, 150);
});

function pointFromTouch(e: TouchEvent): Point | null {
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

function onTouchStart(e: TouchEvent): void {
  if (state.value.solved) return;
  measureBoard();
  const pt = pointFromTouch(e);
  if (!pt) return;
  const res = startFlowPath(state.value, pt);
  state.value = res.state;
  activeColor.value = res.activeColor;
}

function onTouchMove(e: TouchEvent): void {
  if (!activeColor.value || state.value.solved) return;
  const pt = pointFromTouch(e);
  if (!pt) return;
  const next = extendFlowPath(state.value, activeColor.value, pt);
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
  activeColor.value = null;
  syncHudAndSave();
}

function endpointColor(row: number, col: number): string | null {
  for (const [color, ends] of Object.entries(state.value.endpoints)) {
    if (
      (ends[0].row === row && ends[0].col === col) ||
      (ends[1].row === row && ends[1].col === col)
    ) {
      return color;
    }
  }
  return null;
}

function cellStyle(row: number, col: number): Record<string, string> {
  for (const [color, path] of Object.entries(state.value.paths)) {
    if (path.some((p) => p.row === row && p.col === col)) {
      return { backgroundColor: `${FLOW_COLORS[color]}38` };
    }
  }
  return { backgroundColor: "#1E293B" };
}

function useHint(): void {
  if (state.value.solved) return;
  if (!walletStore.spendCoin(POWERUP_COSTS.FLOWFREE_HINT, "HINT_FLOWFREE")) {
    emit("need-coins");
    return;
  }
  const res = applyFlowHint(state.value);
  if (res.applied) {
    state.value = res.state;
    triggerHaptic(userStore.hapticEnabled);
    syncHudAndSave();
    if (state.value.solved) {
      emit("daily-complete");
    }
  }
}

function restartLevel(): void {
  activeColor.value = null;
  state.value = createFlowLevel(state.value.level);
  syncHudAndSave();
}

function nextLevel(): void {
  activeColor.value = null;
  state.value = createFlowLevel(state.value.level + 1);
  syncHudAndSave();
  setTimeout(measureBoard, 100);
}
</script>

<style scoped>
.ff-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 24rpx;
  padding-top: 16rpx;
}

.board {
  width: 640rpx;
  height: 640rpx;
  background: #0f172a;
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
  border-radius: 8rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.node-dot {
  width: 56%;
  height: 56%;
  border-radius: 999rpx;
  box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.35);
}

.controls-bar {
  width: 640rpx;
  display: flex;
  gap: 14rpx;
}

.power-btn {
  flex: 1;
  background: #0f172a;
  color: #ffffff;
  font-size: 24rpx;
  font-weight: 700;
  border-radius: 14rpx;
  padding: 16rpx 10rpx;
  border: none;
}

.power-btn.secondary {
  background: #e2e8f0;
  color: #0f172a;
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
