<template>
  <view class="wp-wrap">
    <view
      id="wp-board"
      class="board"
      @touchstart="onTouchStart"
      @touchmove.stop.prevent="onTouchMove"
      @touchend="onTouchEnd"
    >
      <view v-for="(row, rIdx) in state.grid" :key="rIdx" class="grid-row">
        <view
          v-for="(char, cIdx) in row"
          :key="cIdx"
          class="cell"
          :class="{ blocked: char === ' ', active: isInDraft(rIdx, cIdx) }"
          :style="cellStyle(rIdx, cIdx)"
          @tap="onCellTap(rIdx, cIdx)"
        >
          <text v-if="char !== ' '" class="letter">{{ char }}</text>
        </view>
      </view>
    </view>

    <!-- Word Bank Chips -->
    <view class="word-bank">
      <view
        v-for="target in state.targets"
        :key="target.word"
        class="word-row"
      >
        <view
          v-for="(ch, idx) in target.word.split('')"
          :key="idx"
          class="word-chip"
          :style="{
            backgroundColor: state.foundWords.includes(target.word)
              ? target.color
              : '#262626',
          }"
        >
          <text class="chip-char">{{ ch }}</text>
        </view>
        <text v-if="state.foundWords.includes(target.word)" class="check">✓</text>
      </view>
    </view>

    <GameControls
      theme="dark"
      :undo-label="t('games.wordpath.undo')"
      :hint-label="t('games.wordpath.hint')"
      @undo="clearDraft"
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
import { getCurrentInstance, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { POWERUP_COSTS } from "@/constants/catalog";
import { useProgressStore } from "@/stores/progressStore";
import { useWalletStore } from "@/stores/walletStore";
import { useUserStore } from "@/stores/userStore";
import { triggerHaptic } from "@/utils/feedback";
import type { GameHudUpdate } from "@/types/game";
import GameControls from "@/components/common/GameControls.vue";
import {
  applyWordPathHint,
  canExtendWordPath,
  commitWordPath,
  createWordPathLevel,
  type WordCoord,
  type WordPathState,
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

const state = ref<WordPathState>(createWordPathLevel(1));
const draftPath = ref<WordCoord[]>([]);
let boardRect: { left: number; top: number; width: number } | null = null;

function syncHudAndSave(): void {
  const score = (state.value.level - 1) * 100 + state.value.foundWords.length * 25;
  emit("hud-update", { score, level: state.value.level });
  progressStore.saveGameState("wordpath", state.value, score, state.value.level);
}

function measureBoard(): void {
  const query = uni.createSelectorQuery().in(instance?.proxy);
  query
    .select("#wp-board")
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
  const saved = progressStore.getRecord("wordpath").savedState as WordPathState | null;
  if (saved?.grid?.length) {
    state.value = saved;
  }
  syncHudAndSave();
  setTimeout(measureBoard, 150);
});

function coordFromTouch(e: TouchEvent): WordCoord | null {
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
  const pt = coordFromTouch(e);
  if (pt && canExtendWordPath(state.value, [], pt)) {
    draftPath.value = [pt];
  }
}

function onTouchMove(e: TouchEvent): void {
  if (state.value.solved || draftPath.value.length === 0) return;
  const pt = coordFromTouch(e);
  if (!pt) return;
  if (draftPath.value.length >= 2) {
    const prev = draftPath.value[draftPath.value.length - 2];
    if (prev.row === pt.row && prev.col === pt.col) {
      draftPath.value = draftPath.value.slice(0, -1);
      return;
    }
  }
  if (canExtendWordPath(state.value, draftPath.value, pt)) {
    draftPath.value = [...draftPath.value, pt];
  }
}

function onTouchEnd(): void {
  if (draftPath.value.length >= 2) {
    const res = commitWordPath(state.value, draftPath.value);
    if (res.matchedWord) {
      state.value = res.state;
      triggerHaptic(userStore.hapticEnabled);
      syncHudAndSave();
      if (state.value.solved) emit("daily-complete");
    }
  }
  draftPath.value = [];
}

function onCellTap(row: number, col: number): void {
  const pt = { row, col };
  if (canExtendWordPath(state.value, draftPath.value, pt)) {
    draftPath.value = [...draftPath.value, pt];
    const res = commitWordPath(state.value, draftPath.value);
    if (res.matchedWord) {
      state.value = res.state;
      draftPath.value = [];
      triggerHaptic(userStore.hapticEnabled);
      syncHudAndSave();
      if (state.value.solved) emit("daily-complete");
    }
  }
}

function isInDraft(r: number, c: number): boolean {
  return draftPath.value.some((p) => p.row === r && p.col === c);
}

function cellStyle(r: number, c: number): Record<string, string> {
  if (state.value.grid[r][c] === " ") return { backgroundColor: "#334155" };
  if (isInDraft(r, c)) return { backgroundColor: "#3B82F6" };
  for (const target of state.value.targets) {
    if (
      state.value.foundWords.includes(target.word) &&
      target.path.some((p) => p.row === r && p.col === c)
    ) {
      return { backgroundColor: target.color };
    }
  }
  return { backgroundColor: "#262626" };
}

function clearDraft(): void {
  draftPath.value = [];
}

function useHint(): void {
  if (state.value.solved) return;
  if (!walletStore.spendCoin(POWERUP_COSTS.WORDPATH_HINT, "HINT_WORDPATH")) {
    emit("need-coins");
    return;
  }
  const res = applyWordPathHint(state.value);
  if (res.revealedWord) {
    state.value = res.state;
    triggerHaptic(userStore.hapticEnabled);
    syncHudAndSave();
    if (state.value.solved) emit("daily-complete");
  }
}

function restartLevel(): void {
  draftPath.value = [];
  state.value = createWordPathLevel(state.value.level);
  syncHudAndSave();
}

function nextLevel(): void {
  draftPath.value = [];
  state.value = createWordPathLevel(state.value.level + 1);
  syncHudAndSave();
  setTimeout(measureBoard, 100);
}
</script>

<style scoped>
.wp-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20rpx;
  background: #111111;
  padding: 24rpx 16rpx;
  border-radius: 24rpx;
}

.board {
  width: 620rpx;
  height: 620rpx;
  background: #1c1917;
  border: 2rpx solid #44403c;
  border-radius: 18rpx;
  padding: 10rpx;
  display: flex;
  flex-direction: column;
  gap: 6rpx;
  touch-action: none;
}

.grid-row {
  flex: 1;
  display: flex;
  gap: 6rpx;
}

.cell {
  flex: 1;
  border-radius: 14rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.letter {
  font-size: 32rpx;
  font-weight: 800;
  color: #ffffff;
}

.word-bank {
  width: 620rpx;
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

.word-row {
  display: flex;
  align-items: center;
  gap: 6rpx;
}

.word-chip {
  width: 44rpx;
  height: 44rpx;
  border-radius: 8rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.chip-char {
  font-size: 24rpx;
  font-weight: 800;
  color: #ffffff;
}

.check {
  color: #10b981;
  font-size: 28rpx;
  font-weight: 800;
  margin-left: 8rpx;
}

.controls-bar {
  width: 620rpx;
  display: flex;
  gap: 12rpx;
}

.dark-btn {
  flex: 1;
  background: #262626;
  color: #ffffff;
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
  width: 620rpx;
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
