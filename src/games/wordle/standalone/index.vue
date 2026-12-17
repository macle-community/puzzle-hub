<template>
  <view class="game-wrap">
    <view class="lang-row">
      <view
        class="lang-pill"
        :class="{ active: view.state.lang === 'en' }"
        @tap="view.actions.switchLang('en')"
      >
        <text class="lang-text">US English</text>
      </view>
      <view
        class="lang-pill"
        :class="{ active: view.state.lang === 'am' }"
        @tap="view.actions.switchLang('am')"
      >
        <text class="lang-text">ET አማርኛ</text>
      </view>
    </view>

    <scroll-view scroll-y class="grid">
      <view v-for="r in view.state.maxGuesses" :key="`${view.state.lang}-${view.state.level}-${r}`" class="grid-row">
        <view
          v-for="c in view.state.wordLength"
          :key="`${view.state.lang}-${view.state.level}-${r}-${c}`"
          class="tile"
          :class="tileEvalClass(r - 1, c - 1)"
        >
          <text class="tile-char">{{ tileChar(r - 1, c - 1) }}</text>
        </view>
      </view>
    </scroll-view>

    <text v-if="view.state.won || view.state.gameOver" class="result-text">
      {{ view.state.won ? `🎉 ${t("common.victory")}` : `${t("common.gameOver")}: ${view.state.target}` }}
    </text>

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
          @tap="view.actions.appendChar(key)"
        >
          <text class="kb-text">{{ key }}</text>
        </view>
      </view>
      <view class="kb-row">
        <view class="kb-key action" @tap="view.actions.submit">
          <text class="kb-text">{{ t("games.wordle.enter") }}</text>
        </view>
        <view class="kb-key action" @tap="view.actions.backspace">
          <text class="kb-text">⌫</text>
        </view>
      </view>
    </view>

    <view class="controls">
      <button class="ctrl-btn" @tap="view.actions.hint">💡 Hint</button>
      <button class="ctrl-btn" @tap="view.actions.restart">🔄 Restart</button>
      <button class="ctrl-btn" @tap="view.actions.nextLevel">⏭ Next</button>
    </view>

    <view v-if="view.state.won || view.state.gameOver" class="result-card">
      <text class="result-text">
        {{ view.state.won ? `🎉 ${t("common.victory")}` : `${t("common.gameOver")}: ${view.state.target}` }}
      </text>
      <button class="next-btn" @tap="view.actions.nextLevel">
        {{ view.state.won ? t("common.nextLevel") : t("common.reset") }}
      </button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { createViewGuard } from "@/games/view-guard";
import { useWordleGame } from "../useWordleGame";
import { wordleStore } from "./store";
import { UniHaptics } from "@/infrastructure/uniAdapters";
import { onUnmounted, computed } from "vue";

const { t } = useI18n();

const composable = useWordleGame({
  persistence: wordleStore as any,
  haptics: new UniHaptics(),
});

const view = createViewGuard(composable, {
  allowedStateKeys: ["state"],
  allowedActions: ["appendChar", "backspace", "submit", "hint", "restart", "nextLevel", "switchLang", "save"],
});

const keyboardRows = computed(() =>
  view.state.lang === "am" ? [["ሰ", "ላ", "ም", "ታ", "ብ", "ር", "ሃ", "ሃ"], ["በ", "ረ", "ከ", "ት", "መ", "ል", "ካ", "ደ"], ["ስ", "ው", "ተ", "ራ", "ፍ", "ቅ", "ው", "በ"]] : [["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"], ["A", "S", "D", "F", "G", "H", "J", "K", "L"], ["Z", "X", "C", "V", "B", "N", "M"]]
);

const tileChar = (rowIdx: number, colIdx: number): string => {
  const state = view.state;
  if (rowIdx < state.guesses.length) {
    return Array.from(state.guesses[rowIdx])[colIdx] || "";
  }
  if (rowIdx === state.guesses.length) {
    return Array.from(state.currentGuess)[colIdx] || "";
  }
  return "";
};

const tileEvalClass = (rowIdx: number, colIdx: number): string => {
  const state = view.state;
  if (rowIdx >= state.guesses.length) {
    return tileChar(rowIdx, colIdx) ? "filled-draft" : "empty";
  }
  const guess = state.guesses[rowIdx];
  const target = state.target;
  const guessChar = guess[colIdx];
  const targetChar = target[colIdx];
  if (guessChar === targetChar) return "correct";
  if (target.includes(guessChar)) return "present";
  return "absent";
};

onUnmounted(() => {
  view.actions.save();
});
</script>

<style scoped>
.game-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 18rpx;
  width: 100%;
  min-height: 100vh;
  background: #f8fafc;
  padding: 20rpx;
  box-sizing: border-box;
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

.tile-char {
  font-size: 36rpx;
  font-weight: 800;
  color: #18181b;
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

.controls {
  width: 100%;
  padding: 20rpx;
  display: flex;
  gap: 12rpx;
  justify-content: center;
  flex-wrap: wrap;
}

.ctrl-btn {
  background: #18181b;
  color: #ffffff;
  font-size: 22rpx;
  font-weight: 700;
  border-radius: 999rpx;
  padding: 14rpx 8rpx;
  border: none;
  flex: 1;
  max-width: 150rpx;
}

.result-text {
  font-size: 26rpx;
  font-weight: 800;
  color: #18181b;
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
