<template>
  <view class="wb-wrap">
    <!-- Top Timer & Level Bar matching wood_puzzle.png -->
    <view class="timer-header">
      <view class="timer-label-row">
        <text class="timer-label">{{ t("games.woodblock.time") }} :</text>
        <text class="timer-value" :class="{ low: state.timeLeft <= 10 }">
          {{ state.timeLeft }}
        </text>
      </view>
      <view class="timer-track">
        <view class="timer-fill" :style="{ width: `${timerPercent}%` }" />
      </view>
      <text class="level-pill" @tap="showLevelModal = true">
        Lv.{{ state.level }} ▾
      </text>
    </view>

    <!-- Recessed Dark-Wood Target Cavity -->
    <view class="board-frame">
      <view
        id="wb-board"
        class="board"
        :style="{ width: `${boardWidthRpx}rpx` }"
      >
        <view v-for="(row, rIdx) in state.grid" :key="rIdx" class="grid-row">
          <view
            v-for="(cell, cIdx) in row"
            :key="cIdx"
            class="cell"
            :style="{ width: `${cellSizeRpx}rpx`, height: `${cellSizeRpx}rpx` }"
            :class="{
              wall: cell === WALL_CELL,
              cavity: cell === null,
              filled: cell !== null && cell !== WALL_CELL,
              ghostValid: isGhostCell(rIdx, cIdx) && ghostValid,
              ghostInvalid: isGhostCell(rIdx, cIdx) && !ghostValid,
            }"
            @tap="onCellTap(rIdx, cIdx)"
          />
        </view>
      </view>
    </view>

    <!-- Light-Wood Polyomino Piece Tray -->
    <view class="tray-grid">
      <view
        v-for="piece in state.pieces"
        :key="piece.id"
        class="tray-slot"
        :class="{
          selected: selectedPieceId === piece.id,
          used: Boolean(state.placed[piece.id]),
        }"
        @tap="selectPiece(piece.id)"
        @touchstart="onPieceTouchStart($event, piece.id)"
        @touchmove="onPieceTouchMove"
        @touchend="onPieceTouchEnd"
      >
        <view class="mini-piece">
          <view
            v-for="r in getPieceBounds(piece).rows"
            :key="r"
            class="mini-row"
          >
            <view
              v-for="c in getPieceBounds(piece).cols"
              :key="c"
              class="mini-cell"
              :class="{ woodBlock: hasCell(piece.cells, r - 1, c - 1) }"
            />
          </view>
        </view>
      </view>
    </view>

    <!-- Power-up & Reset Controls -->
    <GameControls
      :show-undo="false"
      :hint-label="t('games.woodblock.hint')"
      @hint="useHint"
      @restart="restartLevel"
    >
      <button class="extra-btn" @tap="useTimeBoost">
        ⏱️ {{ t("games.woodblock.timeBoost") }}
      </button>
      <button class="extra-btn secondary" @tap="showLevelModal = true">
        📋 {{ t("games.woodblock.levelsBtn") }}
      </button>
    </GameControls>

    <!-- Level Selector Modal (Wood Block Puzzle only) -->
    <view v-if="showLevelModal" class="level-modal-mask" @tap.self="showLevelModal = false">
      <view class="level-modal-card">
        <view class="level-modal-head">
          <text class="level-modal-title">🪵 {{ t("games.woodblock.levelsTitle") }}</text>
          <text class="level-modal-close" @tap="showLevelModal = false">✕</text>
        </view>
        <view class="level-grid">
          <view
            v-for="lvl in WOOD_LEVELS"
            :key="lvl.id"
            class="level-tile"
            :class="{
              locked: lvl.id > highestUnlocked,
              current: lvl.id === state.level,
              completed: lvl.id < highestUnlocked,
            }"
            @tap="selectLevel(lvl.id)"
          >
            <text class="level-tile-num">Lv.{{ lvl.id }}</text>
            <text class="level-tile-meta">{{ lvl.pieces.length }} pcs · {{ lvl.timeLimit }}s</text>
            <text class="level-tile-state">
              {{ lvl.id > highestUnlocked ? "🔒" : lvl.id < highestUnlocked ? "✓" : "▶" }}
            </text>
          </view>
        </view>
      </view>
    </view>

    <!-- Win Overlay -->
    <view v-if="state.won" class="status-card win">
      <text class="status-title">🎉 {{ t("common.levelComplete") }}</text>
      <button class="action-btn" @tap="nextLevel">{{ t("common.nextLevel") }}</button>
    </view>

    <!-- Time Up Overlay -->
    <view v-else-if="state.timeUp" class="status-card lose">
      <text class="status-title">⏰ {{ t("games.woodblock.timeUp") }}</text>
      <view class="status-actions">
        <button class="action-btn" @tap="useTimeBoost">
          ⏱️ {{ t("games.woodblock.timeBoost") }}
        </button>
        <button class="action-btn secondary-btn" @tap="restartLevel">
          {{ t("common.reset") }}
        </button>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, getCurrentInstance, onMounted, onUnmounted, shallowRef } from "vue";
import { useI18n } from "vue-i18n";
import { POWERUP_COSTS } from "@/constants/catalog";
import { useProgressStore } from "@/stores/progressStore";
import { useWalletStore } from "@/stores/walletStore";
import { useUserStore } from "@/stores/userStore";
import { hapticCooldown } from "@/utils/perf";
import type { GameHudUpdate } from "@/types/game";
import {
  WALL_CELL,
  addWoodTimeBoost,
  applyWoodHint,
  canPlaceWoodPiece,
  createInitialWoodBlockState,
  getPieceBounds,
  placeWoodPiece,
  removeWoodPiece,
  tickWoodTimer,
  type WoodBlockState,
} from "./engine";
import { WOOD_LEVELS } from "./levels";
import GameControls from "@/components/common/GameControls.vue";

const props = defineProps<{ isDaily?: boolean }>();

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

const state = shallowRef<WoodBlockState>(createInitialWoodBlockState(1, 0));
const selectedPieceId = ref<string | null>(null);
const showLevelModal = ref(false);
const ghostAnchor = ref<{ row: number; col: number } | null>(null);
const ghostValid = ref(false);

const highestUnlocked = computed(() =>
  Math.max(1, progressStore.getRecord("woodblock").highestLevel)
);

let boardRect: { left: number; top: number; width: number; height: number } | null = null;
let draggingPieceId: string | null = null;
let timerHandle: ReturnType<typeof setTimeout> | null = null;
let lastTick = 0;
let dailyClaimed = false;

const cellSizeRpx = computed(() =>
  Math.min(68, Math.floor(460 / Math.max(state.value.cols, state.value.rows)))
);
const boardWidthRpx = computed(() => state.value.cols * cellSizeRpx.value);
const timerPercent = computed(() =>
  state.value.timeLimit > 0
    ? Math.max(0, Math.min(100, (state.value.timeLeft / state.value.timeLimit) * 100))
    : 0
);

function hasCell(
  cells: ReadonlyArray<readonly [number, number]>,
  r: number,
  c: number
): boolean {
  return cells.some(([cr, cc]) => cr === r && cc === c);
}

function syncHud(): void {
  emit("hud-update", { score: state.value.score, level: state.value.level });
}

function syncHudAndSave(): void {
  syncHud();
  const unlockedLevel = state.value.won
    ? state.value.level + 1
    : state.value.level;
  progressStore.saveGameState(
    "woodblock",
    state.value,
    state.value.score,
    unlockedLevel
  );
}

function selectLevel(levelId: number): void {
  if (levelId > highestUnlocked.value) return;
  selectedPieceId.value = null;
  showLevelModal.value = false;
  state.value = createInitialWoodBlockState(levelId, state.value.score);
  startTimer();
  syncHudAndSave();
  setTimeout(measureBoard, 120);
}

function measureBoard(): void {
  const query = uni.createSelectorQuery().in(instance?.proxy);
  query
    .select("#wb-board")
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

function startTimer(): void {
  stopTimer();
  lastTick = Date.now();
  timerLoop();
}

function stopTimer(): void {
  if (timerHandle !== null) {
    clearTimeout(timerHandle);
    timerHandle = null;
  }
}

function timerLoop(): void {
  const now = Date.now();
  if (now - lastTick >= 1000) {
    if (!state.value.won && !state.value.timeUp) {
      state.value = tickWoodTimer(state.value, 1);
      syncHud();
    }
    lastTick = now;
  }
  if (!state.value.won && !state.value.timeUp) {
    timerHandle = setTimeout(timerLoop, 16);
  }
}

onMounted(() => {
  const rec = progressStore.getRecord("woodblock");
  const saved = rec.savedState as WoodBlockState | null;
  if (saved && Array.isArray(saved.grid) && Array.isArray(saved.pieces) && !saved.won) {
    state.value = saved;
  } else {
    state.value = createInitialWoodBlockState(rec.highestLevel || 1, rec.highScore || 0);
  }
  syncHudAndSave();
  startTimer();
  setTimeout(measureBoard, 150);
});

onUnmounted(() => {
  stopTimer();
  progressStore.flushPersist();
});

function selectPiece(pieceId: string): void {
  if (state.value.placed[pieceId] || state.value.won || state.value.timeUp) return;
  selectedPieceId.value = selectedPieceId.value === pieceId ? null : pieceId;
}

function onPieceTouchStart(e: TouchEvent, pieceId: string): void {
  if (state.value.placed[pieceId] || state.value.won || state.value.timeUp) return;
  draggingPieceId = pieceId;
  selectedPieceId.value = pieceId;
  measureBoard();
  updateGhostFromTouch(e);
}

function onPieceTouchMove(e: TouchEvent): void {
  if (!draggingPieceId) return;
  updateGhostFromTouch(e);
}

function onPieceTouchEnd(): void {
  if (draggingPieceId && ghostAnchor.value && ghostValid.value) {
    tryPlace(draggingPieceId, ghostAnchor.value.row, ghostAnchor.value.col);
  }
  draggingPieceId = null;
  ghostAnchor.value = null;
}

function updateGhostFromTouch(e: TouchEvent): void {
  const touch = e.touches?.[0];
  if (!touch || !boardRect || !draggingPieceId) return;

  const targetX = touch.clientX;
  const targetY = touch.clientY - 56;
  const cellW = boardRect.width / state.value.cols;
  const cellH = boardRect.height / state.value.rows;

  const col = Math.floor((targetX - boardRect.left) / cellW);
  const row = Math.floor((targetY - boardRect.top) / cellH);

  if (row < 0 || row >= state.value.rows || col < 0 || col >= state.value.cols) {
    ghostAnchor.value = null;
    ghostValid.value = false;
    return;
  }

  ghostAnchor.value = { row, col };
  ghostValid.value = canPlaceWoodPiece(state.value, draggingPieceId, row, col);
}

function isGhostCell(r: number, c: number): boolean {
  if (!ghostAnchor.value || !draggingPieceId) return false;
  const piece = state.value.pieces.find((p) => p.id === draggingPieceId);
  if (!piece) return false;
  return piece.cells.some(
    ([dr, dc]) =>
      ghostAnchor.value!.row + dr === r && ghostAnchor.value!.col + dc === c
  );
}

function onCellTap(row: number, col: number): void {
  if (state.value.won || state.value.timeUp) return;
  const cellVal = state.value.grid[row]?.[col];

  // Tap a placed piece on the board to pick it back up
  if (cellVal && cellVal !== WALL_CELL) {
    state.value = removeWoodPiece(state.value, cellVal);
    selectedPieceId.value = cellVal;
    hapticCooldown(userStore.hapticEnabled);
    syncHud();
    return;
  }

  if (selectedPieceId.value) {
    tryPlace(selectedPieceId.value, row, col);
  }
}

function tryPlace(pieceId: string, row: number, col: number): void {
  const { state: next, placed, won } = placeWoodPiece(state.value, pieceId, row, col);
  if (!placed) return;
  state.value = next;
  selectedPieceId.value = null;
  hapticCooldown(userStore.hapticEnabled);
  if (won && props.isDaily && !dailyClaimed) {
    dailyClaimed = true;
    syncHudAndSave();
    emit("daily-complete");
    return;
  }
  syncHud();
}

function useHint(): void {
  if (state.value.won || state.value.timeUp) return;
  if (!walletStore.spendCoin(POWERUP_COSTS.WOODBLOCK_HINT, "HINT_WOODBLOCK")) {
    emit("need-coins");
    return;
  }
  const { state: next, applied } = applyWoodHint(state.value);
  if (applied) {
    state.value = next;
    selectedPieceId.value = null;
    hapticCooldown(userStore.hapticEnabled);
    if (next.won && props.isDaily && !dailyClaimed) {
      dailyClaimed = true;
      syncHudAndSave();
      emit("daily-complete");
      return;
    }
    syncHud();
  }
}

function useTimeBoost(): void {
  if (state.value.won) return;
  if (!walletStore.spendCoin(POWERUP_COSTS.WOODBLOCK_TIME, "TIME_WOODBLOCK")) {
    emit("need-coins");
    return;
  }
  state.value = addWoodTimeBoost(state.value, 30);
  hapticCooldown(userStore.hapticEnabled);
  syncHud();
}

function restartLevel(): void {
  selectedPieceId.value = null;
  state.value = createInitialWoodBlockState(state.value.level, state.value.score);
  startTimer();
  syncHudAndSave();
  setTimeout(measureBoard, 120);
}

function nextLevel(): void {
  selectedPieceId.value = null;
  state.value = createInitialWoodBlockState(state.value.level + 1, state.value.score);
  startTimer();
  syncHudAndSave();
  setTimeout(measureBoard, 120);
}
</script>

<style scoped>
.wb-wrap {
  width: 100%;
  background: linear-gradient(180deg, #c68b59 0%, #b37442 100%);
  border-radius: 20rpx;
  padding: 20rpx 16rpx 24rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 18rpx;
  box-shadow: inset 0 2rpx 8rpx rgba(255, 255, 255, 0.25), 0 8rpx 20rpx rgba(60, 28, 10, 0.25);
}

.timer-header {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 14rpx;
  padding: 0 8rpx;
}

.timer-label-row {
  display: flex;
  align-items: baseline;
  gap: 6rpx;
}

.timer-label {
  font-size: 24rpx;
  font-weight: 800;
  color: #2b1306;
  letter-spacing: 1rpx;
}

.timer-value {
  font-size: 36rpx;
  font-weight: 900;
  color: #1f0d04;
}

.timer-value.low {
  color: #b91c1c;
}

.timer-track {
  flex: 1;
  height: 16rpx;
  background: #2b1306;
  border-radius: 999rpx;
  overflow: hidden;
  border: 2rpx solid #6b3b1e;
}

.timer-fill {
  height: 100%;
  background: linear-gradient(90deg, #f3c683 0%, #e6a85c 100%);
  transition: width 0.4s linear;
}

.level-pill {
  font-size: 22rpx;
  font-weight: 800;
  color: #fff8eb;
  background: #5c2c16;
  padding: 6rpx 14rpx;
  border-radius: 999rpx;
}

.board-frame {
  padding: 12rpx;
  border-radius: 16rpx;
  background: #a56737;
  box-shadow: inset 0 4rpx 10rpx rgba(30, 12, 4, 0.45);
}

.board {
  display: flex;
  flex-direction: column;
}

.grid-row {
  display: flex;
}

.cell {
  box-sizing: border-box;
}

.cell.wall {
  background: #b87a48;
  border: 1rpx solid rgba(120, 62, 24, 0.25);
}

.cell.cavity {
  background: #5a2815;
  border: 1rpx solid #3a170a;
  box-shadow: inset 0 3rpx 6rpx rgba(0, 0, 0, 0.45);
}

.cell.filled {
  background: linear-gradient(135deg, #f7e4bc 0%, #e3be7e 100%);
  border: 2rpx solid #c49654;
  box-shadow: inset 0 3rpx 4rpx rgba(255, 255, 255, 0.7), 0 3rpx 5rpx rgba(0, 0, 0, 0.35);
}

.cell.ghostValid {
  background: rgba(16, 185, 129, 0.65) !important;
  border-color: #10b981;
}

.cell.ghostInvalid {
  background: rgba(239, 68, 68, 0.65) !important;
  border-color: #ef4444;
}

.tray-grid {
  width: 100%;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 12rpx;
  padding: 8rpx 4rpx;
}

.tray-slot {
  min-width: 120rpx;
  min-height: 100rpx;
  padding: 10rpx;
  border-radius: 12rpx;
  background: rgba(92, 44, 22, 0.22);
  border: 2rpx solid transparent;
  display: flex;
  align-items: center;
  justify-content: center;
}

.tray-slot.selected {
  border-color: #fef08a;
  background: rgba(92, 44, 22, 0.42);
}

.tray-slot.used {
  opacity: 0.25;
}

.mini-piece {
  display: flex;
  flex-direction: column;
  gap: 2rpx;
}

.mini-row {
  display: flex;
  gap: 2rpx;
}

.mini-cell {
  width: 24rpx;
  height: 24rpx;
  border-radius: 3rpx;
}

.mini-cell.woodBlock {
  background: linear-gradient(135deg, #f8e8c6 0%, #dfc088 100%);
  border: 1rpx solid #b98948;
  box-shadow: 0 3rpx 4rpx rgba(43, 19, 6, 0.45);
}

.controls-bar {
  display: flex;
  gap: 12rpx;
  flex-wrap: wrap;
  justify-content: center;
}

.power-btn {
  font-size: 23rpx;
  font-weight: 700;
  color: #fff8eb;
  background: #5c2c16;
  border-radius: 12rpx;
  padding: 10rpx 20rpx;
  border: 2rpx solid #7c3f21;
}

.power-btn.secondary {
  background: #3f1d0d;
}

.status-card {
  width: 90%;
  padding: 22rpx;
  border-radius: 16rpx;
  background: #fff8eb;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14rpx;
  box-shadow: 0 8rpx 20rpx rgba(0, 0, 0, 0.35);
}

.status-title {
  font-size: 32rpx;
  font-weight: 900;
  color: #3f1d0d;
}

.status-actions {
  display: flex;
  gap: 12rpx;
}

.action-btn {
  background: #b45309;
  color: #ffffff;
  font-size: 25rpx;
  font-weight: 700;
  border-radius: 12rpx;
  padding: 12rpx 28rpx;
}

.secondary-btn {
  background: #5c2c16;
}

.level-modal-mask {
  position: fixed;
  inset: 0;
  background: rgba(20, 8, 2, 0.65);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 999;
}

.level-modal-card {
  width: 640rpx;
  max-height: 80vh;
  overflow-y: auto;
  background: #fff8eb;
  border-radius: 20rpx;
  padding: 24rpx;
  border: 4rpx solid #8c4b23;
  box-shadow: 0 12rpx 32rpx rgba(0, 0, 0, 0.45);
}

.level-modal-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 18rpx;
}

.level-modal-title {
  font-size: 30rpx;
  font-weight: 900;
  color: #3f1d0d;
}

.level-modal-close {
  font-size: 30rpx;
  font-weight: 800;
  color: #7c3f21;
  padding: 6rpx 14rpx;
}

.level-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12rpx;
}

.level-tile {
  background: #f5dfb5;
  border: 3rpx solid #c49654;
  border-radius: 14rpx;
  padding: 14rpx 16rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.level-tile.current {
  border-color: #b45309;
  background: #fde68a;
}

.level-tile.completed {
  background: #ecfccb;
  border-color: #65a30d;
}

.level-tile.locked {
  opacity: 0.48;
  background: #e7d8c3;
  border-color: #a89078;
}

.level-tile-num {
  font-size: 26rpx;
  font-weight: 900;
  color: #3f1d0d;
}

.level-tile-meta {
  font-size: 20rpx;
  color: #6b3b1e;
}

.level-tile-state {
  font-size: 24rpx;
}
</style>
