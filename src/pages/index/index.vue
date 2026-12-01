<template>
  <view class="lobby-page">
    <!-- Top Profile & Wallet Bar -->
    <view class="top-bar">
      <view class="profile-pill" @tap="goProfile">
        <view class="avatar">
          <text class="avatar-text">{{ avatarInitial }}</text>
        </view>
        <view>
          <text class="welcome-label">{{ t("lobby.welcome") }}</text>
          <text class="player-name">{{ userStore.nickname }}</text>
        </view>
      </view>

      <view class="wallet-actions">
        <view class="coin-pill" @tap="goStore">
          <text>🪙</text>
          <text class="coin-count">{{ walletStore.coinBalance }}</text>
          <text v-if="walletStore.isVipActive" class="vip-badge">VIP</text>
          <text class="plus-badge">+</text>
        </view>
        <view class="settings-btn" @tap="goProfile">
          <text class="settings-icon">⚙️</text>
        </view>
      </view>
    </view>

    <!-- Daily Challenge Banner -->
    <view class="daily-card" @tap="launchGame(progressStore.dailyGameId, true)">
      <view class="daily-left">
        <view class="daily-tag-row">
          <text class="daily-tag">🌟 {{ t("lobby.dailyChallenge") }}</text>
          <text class="all-ages-tag">{{ t("app.allAges") }}</text>
        </view>
        <text class="daily-game-name">
          {{ dailyGame.icon }} {{ t(dailyGame.titleKey) }}
        </text>
        <text class="daily-desc">
          {{
            progressStore.isDailyCompletedToday
              ? t("lobby.dailyDone")
              : t("lobby.dailyDesc")
          }}
        </text>
      </view>
      <view
        class="daily-cta"
        :class="{ done: progressStore.isDailyCompletedToday }"
      >
        <text class="daily-cta-text">
          {{
            progressStore.isDailyCompletedToday
              ? t("common.completed")
              : t("lobby.dailyPlay")
          }}
        </text>
      </view>
    </view>

    <!-- 7-Game Grid -->
    <view class="section-header">
      <text class="section-title">{{ t("lobby.chooseGame") }}</text>
      <text class="section-sub">{{ t("app.subtitle") }}</text>
    </view>

    <view class="game-grid">
      <view
        v-for="game in GAME_REGISTRY"
        :key="game.id"
        class="game-card"
        @tap="launchGame(game.id, false)"
      >
        <view class="card-top">
          <view
            class="game-icon-box"
            :style="{ backgroundColor: game.badgeColor }"
          >
            <text class="game-icon">{{ game.icon }}</text>
          </view>
          <text class="game-tag" :style="{ color: game.accentColor }">
            {{ t(game.tagKey) }}
          </text>
        </view>

        <text class="game-title">{{ t(game.titleKey) }}</text>
        <text class="game-subtitle">{{ t(game.subtitleKey) }}</text>

        <view class="card-footer">
          <text class="best-text">
            {{ t("common.best") }}: {{ progressStore.getRecord(game.id).highScore }}
          </text>
          <view
            class="play-chip"
            :style="{ backgroundColor: game.accentColor }"
          >
            <text class="play-chip-text">{{ t("common.play") }}</text>
          </view>
        </view>
      </view>
    </view>

    <!-- Bottom Quick Navigation -->
    <view class="bottom-links">
      <view class="link-card" @tap="goStore">
        <text class="link-icon">🛒</text>
        <text class="link-text">{{ t("lobby.store") }}</text>
      </view>
      <view class="link-card" @tap="goProfile">
        <text class="link-icon">👤</text>
        <text class="link-text">{{ t("lobby.profile") }}</text>
      </view>
    </view>

    <ConsentModal
      :visible="!userStore.consentAccepted"
      @accept="userStore.acceptConsent()"
    />
  </view>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { GAME_MAP, GAME_REGISTRY } from "@/constants/games";
import type { GameId } from "@/types/game";
import { useUserStore } from "@/stores/userStore";
import { useWalletStore } from "@/stores/walletStore";
import { useProgressStore } from "@/stores/progressStore";
import ConsentModal from "@/components/common/ConsentModal.vue";

const { t } = useI18n();
const userStore = useUserStore();
const walletStore = useWalletStore();
const progressStore = useProgressStore();

const avatarInitial = computed(
  () => userStore.nickname.trim().charAt(0).toUpperCase() || "P"
);

const dailyGame = computed(() => GAME_MAP[progressStore.dailyGameId]);

function launchGame(gameId: GameId, isDaily: boolean): void {
  if (!userStore.consentAccepted) return;
  uni.navigateTo({
    url: `/pages/play/play?game=${gameId}&daily=${isDaily ? "1" : "0"}`,
  });
}

function goStore(): void {
  uni.navigateTo({ url: "/pages/shop/shop" });
}

function goProfile(): void {
  uni.navigateTo({ url: "/pages/profile/profile" });
}
</script>

<style scoped>
.lobby-page {
  min-height: 100vh;
  background: #f8fafc;
  padding: 24rpx;
  padding-bottom: 48rpx;
}

.top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 24rpx;
}

.profile-pill {
  display: flex;
  align-items: center;
  gap: 14rpx;
}

.avatar {
  width: 72rpx;
  height: 72rpx;
  border-radius: 36rpx;
  background: #0f172a;
  display: flex;
  align-items: center;
  justify-content: center;
}

.avatar-text {
  color: #ffffff;
  font-size: 32rpx;
  font-weight: 800;
}

.welcome-label {
  display: block;
  font-size: 20rpx;
  color: #64748b;
}

.player-name {
  display: block;
  font-size: 28rpx;
  font-weight: 800;
  color: #0f172a;
}

.wallet-actions {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.coin-pill {
  display: flex;
  align-items: center;
  gap: 8rpx;
  background: #0f172a;
  color: #ffffff;
  padding: 10rpx 18rpx;
  border-radius: 999rpx;
}

.coin-count {
  font-size: 26rpx;
  font-weight: 800;
  color: #fbbf24;
}

.vip-badge {
  font-size: 18rpx;
  font-weight: 800;
  background: #f59e0b;
  color: #0f172a;
  padding: 2rpx 8rpx;
  border-radius: 6rpx;
}

.plus-badge {
  font-size: 24rpx;
  font-weight: 800;
  color: #38bdf8;
}

.settings-btn {
  width: 64rpx;
  height: 64rpx;
  border-radius: 20rpx;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.settings-icon {
  font-size: 30rpx;
}

.daily-card {
  background: linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%);
  border-radius: 24rpx;
  padding: 28rpx;
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  margin-bottom: 28rpx;
  box-shadow: 0 12rpx 28rpx rgba(15, 23, 42, 0.16);
}

.daily-left {
  flex: 1;
}

.daily-tag-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin-bottom: 8rpx;
}

.daily-tag {
  font-size: 22rpx;
  font-weight: 700;
  color: #fbbf24;
}

.all-ages-tag {
  font-size: 18rpx;
  background: rgba(255, 255, 255, 0.16);
  color: #e2e8f0;
  padding: 2rpx 10rpx;
  border-radius: 999rpx;
}

.daily-game-name {
  display: block;
  font-size: 34rpx;
  font-weight: 800;
  color: #ffffff;
  margin-bottom: 6rpx;
}

.daily-desc {
  display: block;
  font-size: 22rpx;
  color: #cbd5e1;
  line-height: 1.4;
}

.daily-cta {
  background: #fbbf24;
  padding: 14rpx 22rpx;
  border-radius: 16rpx;
  flex-shrink: 0;
}

.daily-cta.done {
  background: #10b981;
}

.daily-cta-text {
  font-size: 24rpx;
  font-weight: 800;
  color: #0f172a;
}

.section-header {
  margin-bottom: 18rpx;
}

.section-title {
  display: block;
  font-size: 32rpx;
  font-weight: 800;
  color: #0f172a;
}

.section-sub {
  display: block;
  font-size: 22rpx;
  color: #64748b;
}

.game-grid {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  justify-content: space-between;
}

.game-card {
  width: 48.5%;
  margin-bottom: 18rpx;
  box-sizing: border-box;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 22rpx;
  padding: 22rpx;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  box-shadow: 0 4rpx 14rpx rgba(15, 23, 42, 0.04);
}

.card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14rpx;
}

.game-icon-box {
  width: 68rpx;
  height: 68rpx;
  border-radius: 18rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.game-icon {
  font-size: 36rpx;
}

.game-tag {
  font-size: 20rpx;
  font-weight: 700;
}

.game-title {
  display: block;
  font-size: 28rpx;
  font-weight: 800;
  color: #0f172a;
  margin-bottom: 4rpx;
}

.game-subtitle {
  display: block;
  font-size: 22rpx;
  color: #64748b;
  line-height: 1.35;
  margin-bottom: 18rpx;
  min-height: 60rpx;
}

.card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.best-text {
  font-size: 20rpx;
  font-weight: 600;
  color: #64748b;
}

.play-chip {
  padding: 6rpx 18rpx;
  border-radius: 999rpx;
}

.play-chip-text {
  color: #ffffff;
  font-size: 22rpx;
  font-weight: 700;
}

.bottom-links {
  display: flex;
  gap: 16rpx;
  margin-top: 28rpx;
}

.link-card {
  flex: 1;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 18rpx;
  padding: 20rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
}

.link-icon {
  font-size: 28rpx;
}

.link-text {
  font-size: 24rpx;
  font-weight: 700;
  color: #0f172a;
}
</style>
