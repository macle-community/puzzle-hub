<template>
  <view class="play-page">
    <GameHUD
      :title="t(activeGame.titleKey)"
      :score="currentScore"
      :level="currentLevel"
      @open-tutorial="showTutorial = true"
      @open-shop="showShopModal = true"
    />

    <view class="game-stage" :class="{ 'game-stage--full': gameId === 'roundabout' || gameId === 'ludoarena' }">
      <Game2048
        v-if="gameId === 'g2048'"
        :is-daily="isDaily"
        @hud-update="onHudUpdate"
        @need-coins="showShopModal = true"
        @daily-complete="onDailyComplete"
      />
      <WaterSort
        v-else-if="gameId === 'watersort'"
        :is-daily="isDaily"
        @hud-update="onHudUpdate"
        @need-coins="showShopModal = true"
        @daily-complete="onDailyComplete"
      />
      <Block1010
        v-else-if="gameId === 'block1010'"
        :is-daily="isDaily"
        @hud-update="onHudUpdate"
        @need-coins="showShopModal = true"
        @daily-complete="onDailyComplete"
      />
      <WoodBlock
        v-else-if="gameId === 'woodblock'"
        :is-daily="isDaily"
        @hud-update="onHudUpdate"
        @need-coins="showShopModal = true"
        @daily-complete="onDailyComplete"
      />
      <FlowFree
        v-else-if="gameId === 'flowfree'"
        :is-daily="isDaily"
        @hud-update="onHudUpdate"
        @need-coins="showShopModal = true"
        @daily-complete="onDailyComplete"
      />
      <TenCrush
        v-else-if="gameId === 'tencrush'"
        :is-daily="isDaily"
        @hud-update="onHudUpdate"
        @need-coins="showShopModal = true"
        @daily-complete="onDailyComplete"
      />
      <Link2248
        v-else-if="gameId === 'link2248'"
        :is-daily="isDaily"
        @hud-update="onHudUpdate"
        @need-coins="showShopModal = true"
        @daily-complete="onDailyComplete"
      />
      <Nonogram
        v-else-if="gameId === 'nonogram'"
        :is-daily="isDaily"
        @hud-update="onHudUpdate"
        @need-coins="showShopModal = true"
        @daily-complete="onDailyComplete"
      />
      <SumBreak
        v-else-if="gameId === 'sumbreak'"
        :is-daily="isDaily"
        @hud-update="onHudUpdate"
        @need-coins="showShopModal = true"
        @daily-complete="onDailyComplete"
      />
      <Tango
        v-else-if="gameId === 'tango'"
        :is-daily="isDaily"
        @hud-update="onHudUpdate"
        @need-coins="showShopModal = true"
        @daily-complete="onDailyComplete"
      />
      <WordPath
        v-else-if="gameId === 'wordpath'"
        :is-daily="isDaily"
        @hud-update="onHudUpdate"
        @need-coins="showShopModal = true"
        @daily-complete="onDailyComplete"
      />
      <Wordle
        v-else-if="gameId === 'wordle'"
        :is-daily="isDaily"
        @hud-update="onHudUpdate"
        @need-coins="showShopModal = true"
        @daily-complete="onDailyComplete"
      />
      <Zip
        v-else-if="gameId === 'zip'"
        :is-daily="isDaily"
        @hud-update="onHudUpdate"
        @need-coins="showShopModal = true"
        @daily-complete="onDailyComplete"
      />
      <ArrowEscape
        v-else-if="gameId === 'arrowescape'"
        :is-daily="isDaily"
        @hud-update="onHudUpdate"
        @need-coins="showShopModal = true"
        @daily-complete="onDailyComplete"
      />
      <RoundAbout
        v-else-if="gameId === 'roundabout'"
        :is-daily="isDaily"
        @hud-update="onHudUpdate"
        @need-coins="showShopModal = true"
        @daily-complete="onDailyComplete"
      />
      <LudoArena
        v-else-if="gameId === 'ludoarena'"
        :is-daily="isDaily"
        @hud-update="onHudUpdate"
        @need-coins="showShopModal = true"
        @daily-complete="onDailyComplete"
      />
    </view>

    <TutorialModal
      :visible="showTutorial"
      :icon="activeGame.icon"
      :title="t(activeGame.titleKey)"
      :subtitle="t(activeGame.subtitleKey)"
      :steps="activeGame.tutorialKeys.map((key) => t(key))"
      @close="showTutorial = false"
    />

    <CoinShopModal
      :visible="showShopModal"
      @close="showShopModal = false"
    />
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { onLoad, onHide } from "@dcloudio/uni-app";
import { useI18n } from "vue-i18n";
import { GAME_MAP, isValidGameId } from "@/constants/games";
import type { GameHudUpdate, GameId } from "@/types/game";
import { useProgressStore } from "@/stores/progressStore";
import GameHUD from "@/components/common/GameHUD.vue";
import TutorialModal from "@/components/common/TutorialModal.vue";
import CoinShopModal from "@/components/shop/CoinShopModal.vue";

import Game2048 from "@/games/g2048/standalone/index.vue";
import WaterSort from "@/games/watersort/standalone/index.vue";
import Block1010 from "@/games/block1010/standalone/index.vue";
import WoodBlock from "@/games/woodblock/standalone/index.vue";
import FlowFree from "@/games/flowfree/standalone/index.vue";
import TenCrush from "@/games/tencrush/standalone/index.vue";
import Link2248 from "@/games/link2248/standalone/index.vue";
import Nonogram from "@/games/nonogram/standalone/index.vue";
import SumBreak from "@/games/sumbreak/standalone/index.vue";
import Tango from "@/games/tango/standalone/index.vue";
import WordPath from "@/games/wordpath/standalone/index.vue";
import Wordle from "@/games/wordle/standalone/index.vue";
import Zip from "@/games/zip/standalone/index.vue";
import ArrowEscape from "@/games/arrowescape/standalone/index.vue";
import RoundAbout from "@/games/roundabout/standalone/index.vue";
import LudoArena from "@/games/ludoarena/standalone/index.vue";

const { t } = useI18n();
const progressStore = useProgressStore();
const gameId = ref<GameId>("g2048");
const isDaily = ref(false);
const currentScore = ref(0);
const currentLevel = ref<number | undefined>(undefined);
const showTutorial = ref(false);
const showShopModal = ref(false);

const activeGame = computed(() => GAME_MAP[gameId.value]);

onLoad((query) => {
  const param = typeof query?.game === "string" ? query.game : "g2048";
  gameId.value = isValidGameId(param) ? param : "g2048";
  isDaily.value = query?.daily === "1";
});

function onHudUpdate(payload: GameHudUpdate): void {
  currentScore.value = payload.score;
  currentLevel.value = payload.level;
}

function onDailyComplete(): void {
  if (!isDaily.value) return;
  const claimed = progressStore.tryClaimDailyReward(gameId.value);
  if (claimed) {
    uni.showToast({
      title: t("lobby.dailyDone"),
      icon: "success",
    });
  }
}

onHide(() => {
  progressStore.flushPersist();
});
</script>

<style scoped>
.play-page {
  height: 100vh;
  min-height: 100vh;
  background: #f8fafc;
  display: flex;
  flex-direction: column;
}

.game-stage {
  flex: 1;
  min-height: 0;
  padding: 20rpx 24rpx 40rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.game-stage--full {
  padding: 0;
  align-items: stretch;
}
</style>
