<template>
  <view class="wp-wrap">
    <view id="wp-board" class="board">
      <view
        v-for="(row, rIdx) in state.grid"
        :key="`${state.level}-${rIdx}`"
        class="grid-row"
      >
        <view
          v-for="(char, cIdx) in row"
          :key="`${state.level}-${rIdx}-${cIdx}`"
          class="cell"
          :class="{ blocked: char === ' ', active: isInDraft(rIdx, cIdx) }"
          :style="cellStyle(rIdx, cIdx)"
          @tap="onCellTap(rIdx, cIdx)"
        >
          <text
            v-if="char !== ' '"
            class="letter"
            :style="{ color: isCellColored(rIdx, cIdx) ? '#FFFFFF' : '#18181B' }"
          >
            {{ char }}
          </text>
        </view>
      </view>
    </view>

    <!-- Live Traced Word Preview -->
    <view v-if="draftWord" class="draft-pill">
      <text class="draft-text">{{ draftWord }}</text>
    </view>

    <!-- Word Bank Chips (fill in when user selects/finds the word) -->
    <view class="word-bank">
      <view
        v-for="target in state.targets"
        :key="`${state.level}-${target.word}`"
        class="word-row"
      >
        <view
          v-for="(ch, idx) in target.word.split('')"
          :key="idx"
          class="word-chip"
          :class="{ found: state.foundWords.includes(target.word) }"
          :style="{
            backgroundColor: state.foundWords.includes(target.word)
              ? target.color
              : '#F1F5F9',
          }"
        >
          <text v-if="state.foundWords.includes(target.word)" class="chip-char">
            {{ ch }}
          </text>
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
import { computed, onMounted, onUnmounted, shallowRef } from "vue";
import { useI18n } from "vue-i18n";
import { POWERUP_COSTS } from "@/constants/catalog";
import { useProgressStore } from "@/stores/progressStore";
import { useWalletStore } from "@/stores/walletStore";
import { useUserStore } from "@/stores/userStore";
import { hapticCooldown } from "@/utils/perf";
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
const progressStore = useProgressStore();
const walletStore = useWalletStore();
const userStore = useUserStore();

const state = shallowRef<WordPathState>(createWordPathLevel(1));
const draftPath = ref<WordCoord[]>([]);
const draftWord = computed(() =>
  draftPath.value.map((p) => state.value.grid[p.row]?.[p.col] || "").join("")
);

function syncHud(): void {
  const score = (state.value.level - 1) * 100 + state.value.foundWords.length * 25;
  emit("hud-update", { score, level: state.value.level });
}

function syncHudAndSave(): void {
  syncHud();
  progressStore.saveGameState("wordpath", state.value, scoreForLevel(), state.value.level);
}

function scoreForLevel(): number {
  return (state.value.level - 1) * 100 + state.value.foundWords.length * 25;
}

onMounted(() => {
  const saved = progressStore.getRecord("wordpath").savedState as WordPathState | null;
  if (saved?.grid?.length) {
    state.value = saved;
  }
  syncHudAndSave();
});

onUnmounted(() => {
  progressStore.flushPersist();
});

function tryCommitDraft(): boolean {
  if (draftPath.value.length < 2) return false;
  const res = commitWordPath(state.value, draftPath.value);
  if (!res.matchedWord) return false;
  state.value = res.state;
  draftPath.value = [];
  hapticCooldown(userStore.hapticEnabled);
  syncHud();
  if (state.value.solved) {
    syncHudAndSave();
    emit("daily-complete");
  }
  return true;
}

function onCellTap(row: number, col: number): void {
  if (state.value.solved) return;
  const pt = { row, col };
  const existingIdx = draftPath.value.findIndex(
    (p) => p.row === row && p.col === col
  );
  if (existingIdx !== -1) {
    draftPath.value =
      existingIdx === draftPath.value.length - 1
        ? draftPath.value.slice(0, -1)
        : draftPath.value.slice(0, existingIdx + 1);
    return;
  }
  if (canExtendWordPath(state.value, draftPath.value, pt)) {
    draftPath.value = [...draftPath.value, pt];
    tryCommitDraft();
  } else if (canExtendWordPath(state.value, [], pt)) {
    draftPath.value = [pt];
  }
}

function isInDraft(r: number, c: number): boolean {
  return draftPath.value.some((p) => p.row === r && p.col === c);
}

function isCellColored(r: number, c: number): boolean {
  if (isInDraft(r, c)) return true;
  return state.value.targets.some(
    (target) =>
      state.value.foundWords.includes(target.word) &&
      target.path.some((p) => p.row === r && p.col === c)
  );
}

function cellStyle(r: number, c: number): Record<string, string> {
  if (state.value.grid[r][c] === " ") return { backgroundColor: "#E2E8F0" };
  if (isInDraft(r, c)) return { backgroundColor: "#3B82F6", color: "#FFFFFF" };
  for (const target of state.value.targets) {
    if (
      state.value.foundWords.includes(target.word) &&
      target.path.some((p) => p.row === r && p.col === c)
    ) {
      return { backgroundColor: target.color, color: "#FFFFFF" };
    }
  }
  return { backgroundColor: "#F1F5F9", color: "#18181B" };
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
    hapticCooldown(userStore.hapticEnabled);
    syncHud();
    if (state.value.solved) {
      syncHudAndSave();
      emit("daily-complete");
    }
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
}
</script>

<style scoped>
.wp-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20rpx;
  width: 100%;
}

.board {
  width: 640rpx;
  height: 640rpx;
  background: #ffffff;
  border: 2rpx solid #e2e8f0;
  border-radius: 22rpx;
  padding: 12rpx;
  display: flex;
  flex-direction: column;
  gap: 6rpx;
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
  color: inherit;
}

.draft-pill {
  background: #3b82f6;
  padding: 6rpx 24rpx;
  border-radius: 999rpx;
}

.draft-text {
  font-size: 26rpx;
  font-weight: 800;
  color: #ffffff;
  letter-spacing: 4rpx;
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
  border: 2rpx solid #cbd5e1;
  display: flex;
  align-items: center;
  justify-content: center;
}

.word-chip.found {
  border-color: transparent;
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
