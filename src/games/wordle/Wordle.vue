<template>
  <view class="wd-wrap">
    <!-- Language Switcher -->
    <view class="lang-row">
      <view
        class="lang-pill"
        :class="{ active: state.lang === 'en' }"
        @tap="switchLang('en')"
      >
        <text class="lang-text">US English</text>
      </view>
      <view
        class="lang-pill"
        :class="{ active: state.lang === 'am' }"
        @tap="switchLang('am')"
      >
        <text class="lang-text">ET አማርኛ</text>
      </view>
    </view>

    <!-- Guess Grid -->
    <view class="grid">
      <view v-for="r in state.maxGuesses" :key="`${state.lang}-${state.level}-${r}`" class="grid-row">
        <view
          v-for="c in state.wordLength"
          :key="`${state.lang}-${state.level}-${r}-${c}`"
          class="tile"
          :class="tileEvalClass(r - 1, c - 1)"
        >
          <text class="tile-char">{{ tileChar(r - 1, c - 1) }}</text>
        </view>
      </view>
    </view>

    <text v-if="hintInfo" class="hint-banner">
      💡 #{{ hintInfo.index + 1 }}: {{ hintInfo.char }}
    </text>

    <!-- On-Screen Keyboard -->
    <view class="keyboard">
      <view
        v-for="(row, rIdx) in keyboardRows"
        :key="rIdx"
        class="kb-row"
      >
        <view
          v-for="key in row"
          :key="key"
          class="kb-key"
          @tap="onKeyPress(key)"
        >
          <text class="kb-text">{{ key }}</text>
        </view>
      </view>
      <view class="kb-row">
        <view class="kb-key action" @tap="onSubmit">
          <text class="kb-text">{{ t("games.wordle.enter") }}</text>
        </view>
        <view class="kb-key action" @tap="onBackspace">
          <text class="kb-text">⌫</text>
        </view>
      </view>
    </view>

    <GameControls
      theme="dark"
      :show-undo="false"
      :hint-label="t('games.wordle.hint')"
      @hint="useHint"
      @restart="restartWordle"
    />

    <view v-if="state.won || state.gameOver" class="result-card">
      <text class="result-text">
        {{ state.won ? `🎉 ${t("common.victory")}` : `${t("common.gameOver")}: ${state.target}` }}
      </text>
      <button class="next-btn" @tap="nextLevel">
        {{ state.won ? t("common.nextLevel") : t("common.reset") }}
      </button>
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
  AM_KEYBOARD_ROWS,
  appendWordleChar,
  backspaceWordle,
  createWordleGame,
  EN_KEYBOARD_ROWS,
  evaluateWordleGuess,
  revealWordleHintLetter,
  submitWordleGuess,
  type WordleLang,
  type WordleState,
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

const state = shallowRef<WordleState>(createWordleGame("en", 1));
const hintInfo = ref<{ index: number; char: string } | null>(null);

const keyboardRows = computed(() =>
  state.value.lang === "am" ? AM_KEYBOARD_ROWS : EN_KEYBOARD_ROWS
);

function syncHud(): void {
  const score = (state.value.level - 1) * 100 + (state.value.won ? 100 : 0);
  emit("hud-update", { score, level: state.value.level });
}

function syncHudAndSave(): void {
  syncHud();
  progressStore.saveGameState("wordle", state.value, scoreForLevel(), state.value.level);
}

function scoreForLevel(): number {
  return (state.value.level - 1) * 100 + (state.value.won ? 100 : 0);
}

onMounted(() => {
  const saved = progressStore.getRecord("wordle").savedState as WordleState | null;
  if (saved?.target && saved?.guesses) {
    state.value = saved;
  }
  syncHudAndSave();
});

onUnmounted(() => {
  progressStore.flushPersist();
});

function switchLang(lang: WordleLang): void {
  if (state.value.lang === lang) return;
  hintInfo.value = null;
  state.value = createWordleGame(lang, 1);
  syncHudAndSave();
}

function tileChar(rowIdx: number, colIdx: number): string {
  if (rowIdx < state.value.guesses.length) {
    return Array.from(state.value.guesses[rowIdx])[colIdx] || "";
  }
  if (rowIdx === state.value.guesses.length) {
    return Array.from(state.value.currentGuess)[colIdx] || "";
  }
  return "";
}

function tileEvalClass(rowIdx: number, colIdx: number): string {
  if (rowIdx >= state.value.guesses.length) {
    return tileChar(rowIdx, colIdx) ? "filled-draft" : "empty";
  }
  const evals = evaluateWordleGuess(state.value.guesses[rowIdx], state.value.target);
  return evals[colIdx] || "empty";
}

function onKeyPress(char: string): void {
  state.value = appendWordleChar(state.value, char);
}

function onBackspace(): void {
  state.value = backspaceWordle(state.value);
}

function onSubmit(): void {
  const res = submitWordleGuess(state.value);
  if (!res.submitted) return;
  state.value = res.state;
  hintInfo.value = null;
  hapticCooldown(userStore.hapticEnabled);
  syncHud();
  if (state.value.won) {
    syncHudAndSave();
    emit("daily-complete");
  }
}

function useHint(): void {
  if (state.value.won || state.value.gameOver) return;
  if (!walletStore.spendCoin(POWERUP_COSTS.WORDLE_HINT, "HINT_WORDLE")) {
    emit("need-coins");
    return;
  }
  hintInfo.value = revealWordleHintLetter(state.value);
}

function restartWordle(): void {
  hintInfo.value = null;
  state.value = createWordleGame(state.value.lang, state.value.level);
  syncHudAndSave();
}

function nextLevel(): void {
  hintInfo.value = null;
  const nextLvl = state.value.won ? state.value.level + 1 : state.value.level;
  state.value = createWordleGame(state.value.lang, nextLvl);
  syncHudAndSave();
}
</script>

<style scoped>
.wd-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 18rpx;
  width: 100%;
}

.lang-row {
  display: flex;
  gap: 14rpx;
}

.lang-pill {
  padding: 10rpx 24rpx;
  border-radius: 999rpx;
  background: #e2e8f0;
  border: none;
}

.lang-pill.active {
  background: #538d4e;
}

.lang-text {
  font-size: 24rpx;
  font-weight: 700;
  color: #18181b;
}

.lang-pill.active .lang-text {
  color: #ffffff;
}

.grid {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}

.grid-row {
  display: flex;
  gap: 10rpx;
}

.tile {
  width: 88rpx;
  height: 88rpx;
  background: #ffffff;
  border: 2rpx solid #cbd5e1;
  border-radius: 12rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.tile.filled-draft {
  border-color: #64748b;
}

.tile.correct {
  background: #538d4e;
  border-color: #538d4e;
}

.tile.present {
  background: #b59f3b;
  border-color: #b59f3b;
}

.tile.absent {
  background: #787c7e;
  border-color: #787c7e;
}

.tile-char {
  font-size: 36rpx;
  font-weight: 800;
  color: #18181b;
}

.tile.correct .tile-char,
.tile.present .tile-char,
.tile.absent .tile-char {
  color: #ffffff;
}

.hint-banner {
  background: #fef3c7;
  color: #92400e;
  font-size: 24rpx;
  font-weight: 800;
  padding: 6rpx 20rpx;
  border-radius: 999rpx;
}

.keyboard {
  width: 680rpx;
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

.kb-row {
  display: flex;
  justify-content: center;
  gap: 6rpx;
}

.kb-key {
  flex: 1;
  max-width: 66rpx;
  height: 76rpx;
  background: #e2e8f0;
  border-radius: 10rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.kb-key.action {
  max-width: 140rpx;
  background: #538d4e;
}

.kb-text {
  font-size: 24rpx;
  font-weight: 700;
  color: #18181b;
}

.kb-key.action .kb-text {
  color: #ffffff;
}

.result-card {
  width: 640rpx;
  background: #ffffff;
  border: 2rpx solid #e2e8f0;
  border-radius: 18rpx;
  padding: 18rpx 24rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.result-text {
  font-size: 26rpx;
  font-weight: 800;
  color: #18181b;
}

.next-btn {
  background: #538d4e;
  color: #ffffff;
  font-size: 24rpx;
  font-weight: 700;
  border-radius: 12rpx;
  padding: 10rpx 24rpx;
  border: none;
}
</style>
