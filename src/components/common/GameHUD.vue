<template>
  <view class="hud-container">
    <view class="hud-row">
      <view class="hud-left">
        <view class="icon-btn" @tap="confirmExit">
          <text class="icon-text">←</text>
        </view>
        <view class="title-wrap">
          <text class="game-title">{{ title }}</text>
          <text class="meta-text">
            {{ t("common.score") }}: {{ score }}
            <text v-if="level !== undefined"> · {{ t("common.level") }} {{ level }}</text>
          </text>
        </view>
      </view>

      <view class="hud-right">
        <view class="coin-pill" @tap="emit('open-shop')">
          <text class="coin-icon">🪙</text>
          <text class="coin-value">{{ walletStore.coinBalance }}</text>
          <text v-if="walletStore.isVipActive" class="vip-tag">VIP</text>
        </view>

        <view class="icon-btn" @tap="userStore.toggleHaptic()">
          <text class="icon-text">{{ userStore.hapticEnabled ? "📳" : "🔕" }}</text>
        </view>

        <view class="icon-btn" @tap="emit('open-tutorial')">
          <text class="icon-text">?</text>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { useWalletStore } from "@/stores/walletStore";
import { useUserStore } from "@/stores/userStore";

defineProps<{
  title: string;
  score: number;
  level?: number;
}>();

const emit = defineEmits<{
  (e: "open-tutorial"): void;
  (e: "open-shop"): void;
}>();

const { t } = useI18n();
const walletStore = useWalletStore();
const userStore = useUserStore();

function confirmExit(): void {
  uni.showModal({
    title: t("hud.exitTitle"),
    content: t("hud.exitMessage"),
    confirmText: t("common.confirm"),
    cancelText: t("common.cancel"),
    success: (res) => {
      if (res.confirm) {
        uni.navigateBack({
          fail: () => uni.reLaunch({ url: "/pages/index/index" }),
        });
      }
    },
  });
}
</script>

<style scoped>
.hud-container {
  background: #0f172a;
  color: #ffffff;
  padding: 20rpx 24rpx;
  padding-top: calc(20rpx + env(safe-area-inset-top));
}

.hud-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}

.hud-left {
  display: flex;
  align-items: center;
  gap: 14rpx;
  min-width: 0;
  flex: 1;
}

.title-wrap {
  min-width: 0;
}

.game-title {
  display: block;
  font-size: 28rpx;
  font-weight: 800;
  color: #ffffff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.meta-text {
  display: block;
  font-size: 22rpx;
  color: #cbd5e1;
}

.hud-right {
  display: flex;
  align-items: center;
  gap: 10rpx;
}

.coin-pill {
  display: flex;
  align-items: center;
  gap: 6rpx;
  background: #1e293b;
  border: 1px solid #334155;
  padding: 8rpx 16rpx;
  border-radius: 999rpx;
}

.coin-icon {
  font-size: 24rpx;
}

.coin-value {
  font-size: 24rpx;
  font-weight: 800;
  color: #fbbf24;
}

.vip-tag {
  font-size: 18rpx;
  font-weight: 800;
  background: #f59e0b;
  color: #0f172a;
  padding: 2rpx 8rpx;
  border-radius: 6rpx;
}

.icon-btn {
  width: 56rpx;
  height: 56rpx;
  border-radius: 16rpx;
  background: #1e293b;
  display: flex;
  align-items: center;
  justify-content: center;
}

.icon-text {
  font-size: 26rpx;
  font-weight: 700;
  color: #ffffff;
}
</style>
