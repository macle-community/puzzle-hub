<template>
  <view class="b10-wrap">
    <view id="b10-board" class="board">
      <view v-for="(row, rIdx) in state.grid" :key="rIdx" class="grid-row">
        <view
          v-for="(cell, cIdx) in row"
          :key="cIdx"
          class="cell"
          :class="{
            filledWood: cell !== null,
            ghostValid: isGhostCell(rIdx, cIdx) && ghostValid,
            ghostInvalid: isGhostCell(rIdx, cIdx) && !ghostValid,
            bombTarget: bombMode,
          }"
          :style="{ backgroundColor: cell ? '#F3D5A5' : '#4A2511' }"
          @tap="onCellTap(rIdx, cIdx)"
        />
      </view>
    </view>

    <text v-if="bombMode" class="hint-banner">
      💣 {{ t("games.block1010.bombPrompt") }}
    </text>

    <!-- 3-Piece Hand -->
    <view class="hand-row">
      <view
        v-for="(piece, idx) in state.hand"
        :key="idx"
        class="hand-slot"
        :class="{ selected: selectedHandIdx === idx }"
        @tap="selectHand(idx)"
        @touchstart="onPieceTouchStart($event, idx)"
        @touchmove="onPieceTouchMove"
        @touchend="onPieceTouchEnd"
      >
        <view v-if="piece" class="mini-piece">
          <view
            v-for="r in getShapeBounds(piece).rows"
            :key="r"
            class="mini-row"
          >
            <view
              v-for="c in getShapeBounds(piece).cols"
              :key="c"
              class="mini-cell"
              :style="{
                backgroundColor: hasCell(piece.cells, r - 1, c - 1)
                  ? piece.color
                  : 'transparent',
              }"
            />
          </view>
        </view>
      </view>
    </view>

    <GameControls
      :show-undo="false"
      :show-hint="false"
      @restart="restart"
    >
      <button class="extra-btn" @tap="useRefresh">
        🔀 {{ t("games.block1010.refresh") }}
      </button>
      <button
        class="extra-btn"
        :class="{ active: bombMode }"
        @tap="bombMode = !bombMode"
      >
        💣 {{ t("games.block1010.bomb") }}
      </button>
    </GameControls>

    <view v-if="state.gameOver" class="gameover-card">
      <text class="gameover-title">{{ t("common.gameOver") }}</text>
      <button class="restart-btn" @tap="restart">{{ t("common.reset") }}</button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { getCurrentInstance, onMounted, onUnmounted, shallowRef } from "vue";
import { useI18n } from "vue-i18n";
import { POWERUP_COSTS } from "@/constants/catalog";
import { useProgressStore } from "@/stores/progressStore";
import { useWalletStore } from "@/stores/walletStore";
import { useUserStore } from "@/stores/userStore";
import { hapticCooldown } from "@/utils/perf";
import type { GameHudUpdate } from "@/types/game";
import GameControls from "@/components/common/GameControls.vue";
import {
  BOARD_SIZE,
  bomb3x3_1010,
  canPlaceShape,
  createInitial1010State,
  placePiece1010,
  refreshHand1010,
  type Block1010State,
} from "./engine";
import { getShapeBounds } from "./shapes";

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

const state = shallowRef<Block1010State>(createInitial1010State());
const selectedHandIdx = ref<number | null>(null);
const bombMode = ref(false);
const ghostAnchor = ref<{ row: number; col: number } | null>(null);
const ghostValid = ref(false);

let boardRect: { left: number; top: number; width: number; height: number } | null =
  null;
let draggingIdx: number | null = null;
let dailyClaimed = false;

function hasCell(
  cells: ReadonlyArray<readonly [number, number]>,
  r: number,
  c: number
): boolean {
  return cells.some(([cr, cc]) => cr === r && cc === c);
}

function syncHud(): void {
  emit("hud-update", { score: state.value.score });
}

function syncHudAndSave(): void {
  syncHud();
  progressStore.saveGameState("block1010", state.value, state.value.score, 1);
}

function checkDailyComplete(): void {
  if (state.value.score >= 150 && !dailyClaimed) {
    dailyClaimed = true;
    syncHudAndSave();
    emit("daily-complete");
  }
}

function measureBoard(): void {
  const query = uni.createSelectorQuery().in(instance?.proxy);
  query
    .select("#b10-board")
    .boundingClientRect((rect) => {
      if (rect && !Array.isArray(rect) && rect.width) {
        boardRect = {
          left: rect.left ?? 0,
          top: rect.top ?? 0,
          width: rect.width,
          height: rect.height ?? rect.width,
        };
      }
    })
    .exec();
}

onMounted(() => {
  const saved = progressStore.getRecord("block1010").savedState as Block1010State | null;
  if (saved?.grid?.length === BOARD_SIZE) {
    state.value = saved;
  }
  syncHudAndSave();
  setTimeout(measureBoard, 150);
});

onUnmounted(() => {
  progressStore.flushPersist();
});

function selectHand(idx: number): void {
  if (!state.value.hand[idx]) return;
  selectedHandIdx.value = selectedHandIdx.value === idx ? null : idx;
}

function onPieceTouchStart(e: TouchEvent, idx: number): void {
  if (!state.value.hand[idx]) return;
  draggingIdx = idx;
  selectedHandIdx.value = idx;
  measureBoard();
  updateGhostFromTouch(e);
}

function onPieceTouchMove(e: TouchEvent): void {
  if (draggingIdx === null) return;
  updateGhostFromTouch(e);
}

function onPieceTouchEnd(): void {
  if (draggingIdx !== null && ghostAnchor.value && ghostValid.value) {
    tryPlace(draggingIdx, ghostAnchor.value.row, ghostAnchor.value.col);
  }
  draggingIdx = null;
  ghostAnchor.value = null;
}

function updateGhostFromTouch(e: TouchEvent): void {
  const touch = e.touches?.[0];
  if (!touch || !boardRect || draggingIdx === null) return;
  const piece = state.value.hand[draggingIdx];
  if (!piece) return;

  // Offset 60px above finger so thumb never obscures target cells
  const targetX = touch.clientX;
  const targetY = touch.clientY - 60;
  const cellSize = boardRect.width / BOARD_SIZE;

  const col = Math.floor((targetX - boardRect.left) / cellSize);
  const row = Math.floor((targetY - boardRect.top) / cellSize);

  if (row < 0 || row >= BOARD_SIZE || col < 0 || col >= BOARD_SIZE) {
    ghostAnchor.value = null;
    ghostValid.value = false;
    return;
  }

  ghostAnchor.value = { row, col };
  ghostValid.value = canPlaceShape(state.value.grid, piece, row, col);
}

function isGhostCell(r: number, c: number): boolean {
  if (!ghostAnchor.value || draggingIdx === null) return false;
  const piece = state.value.hand[draggingIdx];
  if (!piece) return false;
  return piece.cells.some(
    ([dr, dc]) =>
      ghostAnchor.value!.row + dr === r && ghostAnchor.value!.col + dc === c
  );
}

function onCellTap(row: number, col: number): void {
  if (bombMode.value) {
    if (!walletStore.spendCoin(POWERUP_COSTS.BLOCK1010_BOMB, "HINT_1010_BOMB")) {
      bombMode.value = false;
      emit("need-coins");
      return;
    }
    state.value = bomb3x3_1010(state.value, row, col);
    bombMode.value = false;
    hapticCooldown(userStore.hapticEnabled);
    syncHud();
    checkDailyComplete();
    return;
  }

  if (selectedHandIdx.value !== null) {
    tryPlace(selectedHandIdx.value, row, col);
  }
}

function tryPlace(handIdx: number, row: number, col: number): void {
  const { state: next, placed } = placePiece1010(state.value, handIdx, row, col);
  if (!placed) return;
  state.value = next;
  selectedHandIdx.value = null;
  hapticCooldown(userStore.hapticEnabled);
  syncHud();
  checkDailyComplete();
}

function useRefresh(): void {
  if (!walletStore.spendCoin(POWERUP_COSTS.BLOCK1010_REFRESH, "HINT_1010_REFRESH")) {
    emit("need-coins");
    return;
  }
  state.value = refreshHand1010(state.value);
  selectedHandIdx.value = null;
  hapticCooldown(userStore.hapticEnabled);
  syncHud();
}

function restart(): void {
  bombMode.value = false;
  selectedHandIdx.value = null;
  state.value = createInitial1010State();
  syncHudAndSave();
}
</script>

<style scoped>
.b10-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 18rpx;
  width: 100%;
}

.board {
  width: 640rpx;
  height: 640rpx;
  background: #33180a;
  border: 6rpx solid #8b5a2b;
  border-radius: 22rpx;
  padding: 10rpx;
  display: flex;
  flex-direction: column;
  gap: 4rpx;
}

.grid-row {
  flex: 1;
  display: flex;
  gap: 4rpx;
}

.cell {
  flex: 1;
  border-radius: 6rpx;
  transition: background-color 100ms ease;
}

.cell.filledWood {
  box-shadow: inset 0 2rpx 4rpx rgba(255, 255, 255, 0.7),
    inset 0 -3rpx 4rpx rgba(139, 90, 43, 0.55);
}

.cell.ghostValid {
  opacity: 0.65;
  border: 2rpx solid #0f172a;
}

.cell.ghostInvalid {
  background-color: #fecaca !important;
}

.cell.bombTarget {
  border: 1px dashed #ef4444;
}

.hint-banner {
  font-size: 24rpx;
  font-weight: 700;
  color: #dc2626;
  background: #fee2e2;
  padding: 8rpx 20rpx;
  border-radius: 999rpx;
}

.hand-row {
  width: 640rpx;
  display: flex;
  gap: 14rpx;
  touch-action: none;
}

.hand-slot {
  flex: 1;
  height: 150rpx;
  background: #ffffff;
  border: 2rpx solid #e2e8f0;
  border-radius: 18rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.hand-slot.selected {
  border-color: #d97706;
  background: #fef3c7;
}

.mini-piece {
  display: flex;
  flex-direction: column;
  gap: 3rpx;
}

.mini-row {
  display: flex;
  gap: 3rpx;
}

.mini-cell {
  width: 20rpx;
  height: 20rpx;
  border-radius: 4rpx;
}

.extra-btn {
  flex: 1;
  background: #0f172a;
  color: #ffffff;
  font-size: 22rpx;
  font-weight: 700;
  border-radius: 14rpx;
  padding: 14rpx 8rpx;
  border: none;
}

.extra-btn.active {
  background: #dc2626;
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
