<template>
  <view v-if="visible" class="modal-backdrop" @tap.self="emit('close')">
    <view class="modal-card">
      <view class="header-row">
        <text class="game-icon">{{ game.icon }}</text>
        <view>
          <text class="modal-title">{{ t("hud.howToPlay") }}</text>
          <text class="game-name">{{ t(game.titleKey) }}</text>
        </view>
      </view>

      <view class="steps-list">
        <view
          v-for="(key, idx) in game.tutorialKeys"
          :key="key"
          class="step-item"
        >
          <view class="step-num">
            <text class="step-num-text">{{ idx + 1 }}</text>
          </view>
          <text class="step-text">{{ t(key) }}</text>
        </view>
      </view>

      <button class="primary-btn" @tap="emit('close')">
        {{ t("common.close") }}
      </button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n";
import type { GameDescriptor } from "@/types/game";

defineProps<{
  visible: boolean;
  game: GameDescriptor;
}>();

const emit = defineEmits<{
  (e: "close"): void;
}>();

const { t } = useI18n();
</script>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.72);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 32rpx;
  z-index: 880;
}

.modal-card {
  width: 100%;
  max-width: 620rpx;
  background: #ffffff;
  border-radius: 28rpx;
  padding: 36rpx;
}

.header-row {
  display: flex;
  align-items: center;
  gap: 20rpx;
  margin-bottom: 24rpx;
}

.game-icon {
  font-size: 52rpx;
}

.modal-title {
  display: block;
  font-size: 32rpx;
  font-weight: 800;
  color: #0f172a;
}

.game-name {
  display: block;
  font-size: 24rpx;
  color: #64748b;
}

.steps-list {
  display: flex;
  flex-direction: column;
  gap: 18rpx;
  margin-bottom: 28rpx;
}

.step-item {
  display: flex;
  align-items: flex-start;
  gap: 16rpx;
  background: #f8fafc;
  padding: 18rpx;
  border-radius: 16rpx;
}

.step-num {
  width: 44rpx;
  height: 44rpx;
  border-radius: 22rpx;
  background: #0f172a;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.step-num-text {
  color: #ffffff;
  font-size: 24rpx;
  font-weight: 700;
}

.step-text {
  font-size: 26rpx;
  line-height: 1.45;
  color: #334155;
  flex: 1;
}

.primary-btn {
  width: 100%;
  background: #0f172a;
  color: #ffffff;
  font-size: 28rpx;
  font-weight: 700;
  border-radius: 16rpx;
  padding: 18rpx 0;
  border: none;
}
</style>
