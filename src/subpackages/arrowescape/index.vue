<template>
  <view class="play-page">
    <GameHUD
      :title="t(activeGame.titleKey)"
      :score="currentScore"
      :level="currentLevel"
      @open-tutorial="showTutorial = true"
      @open-shop="showShopModal = true"
    />

    <view class="game-stage">
      <ArrowEscape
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
import { onLoad } from "@dcloudio/uni-app";
import { useI18n } from "vue-i18n";
import { GAME_MAP } from "@/constants/games";
import type { GameHudUpdate, GameId } from "@/types/game";
import { useProgressStore } from "@/stores/progressStore";
import GameHUD from "@/components/common/GameHUD.vue";
import TutorialModal from "@/components/common/TutorialModal.vue";
import CoinShopModal from "@/components/shop/CoinShopModal.vue";
import ArrowEscape from "@/games/arrowescape/standalone/index.vue";

const { t } = useI18n();
const progressStore = useProgressStore();

const gameId = "arrowescape" as GameId;
const isDaily = ref(false);
const currentScore = ref(0);
const currentLevel = ref<number | undefined>(undefined);
const showTutorial = ref(false);
const showShopModal = ref(false);

const activeGame = computed(() => GAME_MAP[gameId]);

onLoad((query) => {
  const dailyParam = typeof query?.daily === "string" ? query.daily : "0";
  isDaily.value = dailyParam === "1";
});

function onHudUpdate(payload: GameHudUpdate): void {
  currentScore.value = payload.score;
  currentLevel.value = payload.level;
}

function onDailyComplete(): void {
  if (!isDaily.value) return;
  const claimed = progressStore.tryClaimDailyReward(gameId);
  if (claimed) {
    uni.showToast({
      title: t("lobby.dailyDone"),
      icon: "success",
    });
  }
}
</script>

<style scoped>
.play-page {
  min-height: 100vh;
  background: #f8fafc;
  display: flex;
  flex-direction: column;
}

.game-stage {
  flex: 1;
  padding: 20rpx 24rpx 40rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
}
</style>
