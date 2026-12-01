<template>
  <view v-if="visible" class="modal-backdrop">
    <view class="modal-card">
      <view class="badge-row">
        <text class="age-badge">{{ t("app.allAges") }}</text>
      </view>
      <text class="modal-title">{{ t("consent.title") }}</text>
      <text class="modal-body">{{ t("consent.body") }}</text>

      <view class="bullet-list">
        <text class="bullet-item">• {{ t("consent.bullet1") }}</text>
        <text class="bullet-item">• {{ t("consent.bullet2") }}</text>
        <text class="bullet-item">• {{ t("consent.bullet3") }}</text>
      </view>

      <button class="primary-btn" @tap="onAccept">
        {{ t("consent.accept") }}
      </button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n";

defineProps<{
  visible: boolean;
}>();

const emit = defineEmits<{
  (e: "accept"): void;
}>();

const { t } = useI18n();

function onAccept(): void {
  emit("accept");
}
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
  z-index: 900;
}

.modal-card {
  width: 100%;
  max-width: 640rpx;
  background: #ffffff;
  border-radius: 28rpx;
  padding: 40rpx;
  box-shadow: 0 20rpx 48rpx rgba(15, 23, 42, 0.2);
}

.badge-row {
  display: flex;
  margin-bottom: 16rpx;
}

.age-badge {
  background: #dcfce7;
  color: #166534;
  font-size: 22rpx;
  font-weight: 700;
  padding: 6rpx 16rpx;
  border-radius: 999rpx;
}

.modal-title {
  display: block;
  font-size: 36rpx;
  font-weight: 800;
  color: #0f172a;
  margin-bottom: 16rpx;
}

.modal-body {
  display: block;
  font-size: 26rpx;
  line-height: 1.55;
  color: #475569;
  margin-bottom: 24rpx;
}

.bullet-list {
  background: #f8fafc;
  border-radius: 16rpx;
  padding: 20rpx 24rpx;
  margin-bottom: 32rpx;
}

.bullet-item {
  display: block;
  font-size: 24rpx;
  color: #334155;
  line-height: 1.6;
}

.primary-btn {
  width: 100%;
  background: #0f172a;
  color: #ffffff;
  font-size: 28rpx;
  font-weight: 700;
  border-radius: 18rpx;
  padding: 20rpx 0;
  border: none;
}
</style>
