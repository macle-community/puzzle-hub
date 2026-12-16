<template>
  <view class="ws-wrap">
    <view class="tubes-grid">
      <view
        v-for="(tube, idx) in displayTubes"
        :key="idx"
        class="tube-slot"
        :class="{ selected: selectedIdx === idx, pouring: animActive && animLanding?.tube === idx }"
        @tap="onTubeTap(idx)"
      >
        <view class="tube-glass">
          <view class="tube-rim" />
          <view class="tube-inner">
            <!-- Tube balls are driven by displayTubes so they can animate in/out during a pour. -->
            <view
              v-for="(color, cIdx) in tube"
              :key="`tube-${idx}-${cIdx}`"
              class="liquid-ball"
              :class="{ 'ball-pouring': animLanding?.tube === idx && animLanding?.idx === cIdx, 'ball-solid': !animActive }"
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
      <view class="confetti" v-for="i in 18" :key="i" :style="{ left: `${(i * 13) % 100}%`, top: `${-5 + (i % 4) * 4}rpx`, background: confettiColors[i % confettiColors.length], animationDelay: `${i * 60}ms` }" />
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
  addExtraTube,
  cloneTubes,
  COLOR_PALETTE,
  createWaterSortLevel,
  type ColorCode,
  pourWater,
  type PourBall,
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

const state = shallowRef<WaterSortState>(createWaterSortLevel(1));
const selectedIdx = ref<number | null>(null);
/** Visual tubes driven during pour animation (mirrors state.tubes when idle). */
const displayTubes = shallowRef<ColorCode[][]>(cloneTubes(state.value.tubes));
/** Animation state: landing ball slides into its destination tube one at a time. */
const animActive = ref(false);
const animLanding = ref<{ tube: number; idx: number } | null>(null);
const confettiColors = ["#EF4444", "#3B82F6", "#10B981", "#F59E0B", "#8B5CF6", "#F97316"];

function syncDisplay(): void {
  displayTubes.value = cloneTubes(state.value.tubes);
}

const POUR_TICK = 220;
const LAND_TICK = 260;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function syncHud(): void {
  const score = (state.value.level - 1) * 100 + (state.value.solved ? 100 : 0);
  emit("hud-update", { score, level: state.value.level });
}

function syncHudAndSave(): void {
  syncHud();
  progressStore.saveGameState("watersort", state.value, scoreForLevel(), state.value.level);
}

function scoreForLevel(): number {
  return (state.value.level - 1) * 100 + (state.value.solved ? 100 : 0);
}

onMounted(() => {
  const saved = progressStore.getRecord("watersort").savedState as WaterSortState | null;
  if (saved?.tubes?.length) {
    state.value = saved;
  }
  syncDisplay();
  syncHudAndSave();
});

onUnmounted(() => {
  progressStore.flushPersist();
});

async function onTubeTap(idx: number): Promise<void> {
  if (state.value.solved || animActive.value) return;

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

  const { state: next, poured, balls } = pourWater(state.value, selectedIdx.value, idx);
  selectedIdx.value = null;

  if (!poured) return;
  state.value = next;

  hapticCooldown(userStore.hapticEnabled);

  // Pour each ball into the destination tube one at a time so the level rises visibly.
  if (balls.length > 0) {
    animActive.value = true;
    // balls[0] is the bottom-most ball of the destination (lands first).
    for (const ball of balls) {
      // Ball leaves the source tube.
      displayTubes.value[ball.from].pop();
      await wait(POUR_TICK);
      // Ball lands in the destination tube and slides into place.
      const dest = displayTubes.value[ball.to];
      dest.push(ball.color);
      animLanding.value = { tube: ball.to, idx: dest.length - 1 };
      await wait(LAND_TICK);
      animLanding.value = null;
    }
    animActive.value = false;
    syncDisplay(); // make sure visual matches game state exactly
  }

  syncHud();
  if (state.value.solved) {
    await new Promise((resolve) => setTimeout(resolve, 300));
    syncHudAndSave();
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
    syncDisplay();
    hapticCooldown(userStore.hapticEnabled);
    syncHud();
  }
}

function useExtraTube(): void {
  if (!walletStore.spendCoin(POWERUP_COSTS.WATERSORT_EXTRA_TUBE, "HINT_WATERSORT_TUBE")) {
    emit("need-coins");
    return;
  }
  state.value = addExtraTube(state.value);
  syncDisplay();
  hapticCooldown(userStore.hapticEnabled);
  syncHud();
}

function restartLevel(): void {
  selectedIdx.value = null;
  state.value = createWaterSortLevel(state.value.level);
  syncDisplay();
  syncHudAndSave();
}

function nextLevel(): void {
  selectedIdx.value = null;
  state.value = createWaterSortLevel(state.value.level + 1);
  syncDisplay();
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

.tube-slot.pouring {
  animation: glassBounce 260ms ease;
}

@keyframes glassBounce {
  0% {
    transform: scale(1);
  }
  30% {
    transform: scale(0.96, 1.06);
  }
  100% {
    transform: scale(1);
  }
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
  transition: transform 150ms ease, box-shadow 150ms ease;
}

/** Ball while it is mid-pour: rendered floating above its destination tube, then slides into place. */
.ball-pouring {
  animation: pourSlide 260ms cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
}

@keyframes pourSlide {
  0% {
    transform: translateY(-200rpx) scale(0.85);
    opacity: 0;
  }
  60% {
    transform: translateY(0) scale(1.08);
    opacity: 1;
  }
  100% {
    transform: translateY(0) scale(1);
  }
}

/** Ball-solid: board snaps instantly to new state while animation queue runs (no transition). */
.ball-solid {
  transition: none !important;
}

/** Confetti burst over the victory card. */
.confetti {
  position: absolute;
  width: 12rpx;
  height: 18rpx;
  border-radius: 3rpx;
  animation: confettiFall 1.2s ease-in infinite;
}

@keyframes confettiFall {
  0% {
    transform: translateY(-40rpx) rotate(0deg);
    opacity: 1;
  }
  100% {
    transform: translateY(180rpx) rotate(720deg);
    opacity: 0;
  }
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
