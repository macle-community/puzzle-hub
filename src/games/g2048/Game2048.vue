<template>
  <view class="game-wrap">
    <view
      class="board"
      @touchstart="onTouchStart"
      @touchend="onTouchEnd"
    >
      <view v-for="(row, rIdx) in state.grid" :key="rIdx" class="grid-row">
        <view
          v-for="(val, cIdx) in row"
          :key="cIdx"
          class="tile"
          :class="[`tile-${val}`, { hammerable: hammerMode && val > 0 }]"
          @tap="onTileTap(rIdx, cIdx)"
        >
          <text v-if="val > 0" class="tile-text">{{ val }}</text>
        </view>
      </view>
    </view>

    <text v-if="hammerMode" class="hint-banner">
      🔨 {{ t("games.g2048.hammerPrompt") }}
    </text>

    <GameControls
      :show-hint="false"
      :undo-disabled="state.history.length === 0"
      :undo-label="t('games.g2048.undo')"
      @undo="useUndo"
      @restart="restart"
    >
      <button
        class="extra-btn"
        :class="{ active: hammerMode }"
        @tap="hammerMode = !hammerMode"
      >
        🔨 {{ t("games.g2048.hammer") }}
      </button>
    </GameControls>

    <!-- Directional fallback buttons for desktop/accessibility -->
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
import { onMounted, shallowRef } from "vue";
import { useI18n } from "vue-i18n";
import { POWERUP_COSTS } from "@/constants/catalog";
import { useProgressStore } from "@/stores/progressStore";
import { useWalletStore } from "@/stores/walletStore";
import { useUserStore } from "@/stores/userStore";
import { hapticCooldown } from "@/utils/perf";
import type { GameHudUpdate } from "@/types/game";
import GameControls from "@/components/common/GameControls.vue";
import {
  createInitial2048State,
  hammerTile2048,
  move2048,
  undo2048,
  type Direction2048,
  type State2048,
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

const state = shallowRef<State2048>(createInitial2048State());
const hammerMode = ref(false);
let startX = 0;
let startY = 0;
let dailyClaimed = false;

function syncHud(): void {
  emit("hud-update", { score: state.value.score });
}

function syncHudAndSave(): void {
  syncHud();
  progressStore.saveGameState("g2048", state.value, state.value.score, 1);
}

onMounted(() => {
  const saved = progressStore.getRecord("g2048").savedState as State2048 | null;
  if (saved?.grid?.length === 4) {
    state.value = saved;
  }
  syncHudAndSave();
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

  const dir: Direction2048 =
    Math.abs(dx) > Math.abs(dy)
      ? dx > 0
        ? "right"
        : "left"
      : dy > 0
        ? "down"
        : "up";

  applyMove(dir);
}

function applyMove(dir: Direction2048): void {
  const { state: next, moved } = move2048(state.value, dir);
  if (!moved) return;
  state.value = next;
  hapticCooldown(userStore.hapticEnabled);
  syncHud();
  checkDailyComplete();
}

function checkDailyComplete(): void {
  const hasReached2048 = state.value.grid.some((r) => r.some((v) => v >= 2048));
  if (hasReached2048 && !dailyClaimed) {
    dailyClaimed = true;
    syncHudAndSave();
    emit("daily-complete");
  }
}

function useUndo(): void {
  if (state.value.history.length === 0) return;
  if (!walletStore.spendCoin(POWERUP_COSTS.G2048_UNDO, "HINT_2048_UNDO")) {
    emit("need-coins");
    return;
  }
  const prev = undo2048(state.value);
  if (prev) {
    state.value = prev;
    hapticCooldown(userStore.hapticEnabled);
    syncHud();
  }
}

function onTileTap(row: number, col: number): void {
  if (!hammerMode.value) return;
  if (state.value.grid[row][col] === 0) return;

  if (!walletStore.spendCoin(POWERUP_COSTS.G2048_HAMMER, "HINT_2048_HAMMER")) {
    hammerMode.value = false;
    emit("need-coins");
    return;
  }

  const next = hammerTile2048(state.value, row, col);
  hammerMode.value = false;
  if (next) {
    state.value = next;
    hapticCooldown(userStore.hapticEnabled);
    syncHud();
    checkDailyComplete();
  }
}

function restart(): void {
  hammerMode.value = false;
  state.value = createInitial2048State();
  syncHudAndSave();
}

onUnmounted(() => {
  progressStore.flushPersist();
});
</script>

<style scoped>
.game-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20rpx;
}

.board {
  width: 640rpx;
  height: 640rpx;
  background: #bbada0;
  border-radius: 22rpx;
  padding: 16rpx;
  display: flex;
  flex-direction: column;
  gap: 14rpx;
  touch-action: none;
}

.grid-row {
  flex: 1;
  display: flex;
  gap: 14rpx;
}

.tile {
  flex: 1;
  border-radius: 14rpx;
  background: rgba(238, 228, 218, 0.35);
  display: flex;
  align-items: center;
  justify-content: center;
  transition: transform 120ms ease, background-color 120ms ease;
}

.tile.hammerable {
  border: 4rpx dashed #ef4444;
}

.tile-text {
  font-size: 40rpx;
  font-weight: 800;
  color: #776e65;
}

.tile-2 { background: #eee4da; }
.tile-4 { background: #ede0c8; }
.tile-8 { background: #f2b179; }
.tile-8 .tile-text { color: #ffffff; }
.tile-16 { background: #f59563; }
.tile-16 .tile-text { color: #ffffff; }
.tile-32 { background: #f67c5f; }
.tile-32 .tile-text { color: #ffffff; }
.tile-64 { background: #f65e3b; }
.tile-64 .tile-text { color: #ffffff; }
.tile-128,
.tile-256,
.tile-512 { background: #edcf72; }
.tile-128 .tile-text,
.tile-256 .tile-text,
.tile-512 .tile-text { color: #ffffff; font-size: 34rpx; }
.tile-1024,
.tile-2048,
.tile-4096 { background: #edc22e; }
.tile-1024 .tile-text,
.tile-2048 .tile-text,
.tile-4096 .tile-text { color: #ffffff; font-size: 30rpx; }

.hint-banner {
  font-size: 24rpx;
  font-weight: 700;
  color: #dc2626;
  background: #fee2e2;
  padding: 10rpx 20rpx;
  border-radius: 999rpx;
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

.extra-btn.active {
  background: #dc2626;
}

.dpad {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8rpx;
  margin-top: 4rpx;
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
  padding: 20rpx 24rpx;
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
