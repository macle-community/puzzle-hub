<template>
  <view class="shop-page">
    <!-- Wallet Summary -->
    <view class="summary-card">
      <view>
        <text class="summary-label">{{ t("shop.balance") }}</text>
        <text class="summary-coins">🪙 {{ walletStore.coinBalance }}</text>
      </view>
      <view class="vip-box">
        <text class="vip-status">
          {{ walletStore.isVipActive ? t("shop.vipActive") : t("shop.vipInactive") }}
        </text>
        <text v-if="walletStore.isVipActive" class="vip-sub">
          {{
            walletStore.isUnlimitedVip
              ? "∞"
              : `${walletStore.vipFreeHintsRemaining} ${t("common.free")}`
          }}
        </text>
      </view>
    </view>

    <!-- Coin Packages -->
    <text class="section-title">{{ t("shop.coinsSection") }}</text>
    <view class="sku-grid">
      <view
        v-for="sku in coinSkus"
        :key="sku.code"
        class="sku-card"
        @tap="onBuy(sku.code)"
      >
        <view class="sku-info">
          <view class="sku-title-row">
            <text class="sku-name">{{ t(sku.nameKey) }}</text>
            <text v-if="sku.bonusLabel" class="bonus-badge">{{ sku.bonusLabel }}</text>
          </view>
          <text class="sku-desc">{{ t(sku.descKey) }}</text>
        </view>
        <view class="buy-btn">
          <text class="buy-text">{{ sku.priceEtb.toFixed(2) }} {{ t("common.etb") }}</text>
        </view>
      </view>
    </view>

    <!-- VIP Passes -->
    <text class="section-title mt-24">{{ t("shop.vipSection") }}</text>
    <view class="sku-grid">
      <view
        v-for="sku in vipSkus"
        :key="sku.code"
        class="sku-card vip-card"
        @tap="onBuy(sku.code)"
      >
        <view class="sku-info">
          <text class="sku-name">👑 {{ t(sku.nameKey) }}</text>
          <text class="sku-desc">{{ t(sku.descKey) }}</text>
        </view>
        <view class="buy-btn vip-buy">
          <text class="buy-text">{{ sku.priceEtb.toFixed(2) }} {{ t("common.etb") }}</text>
        </view>
      </view>
    </view>

    <ParentalModal
      :visible="showPinModal"
      mode="verify"
      @close="showPinModal = false"
      @verified="executePendingPurchase"
    />
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { SKU_CATALOG } from "@/constants/catalog";
import type { SkuCode } from "@/types/game";
import { useWalletStore } from "@/stores/walletStore";
import { useUserStore } from "@/stores/userStore";
import ParentalModal from "@/components/common/ParentalModal.vue";

const { t } = useI18n();
const walletStore = useWalletStore();
const userStore = useUserStore();

const coinSkus = computed(() => SKU_CATALOG.filter((s) => s.kind === "coin"));
const vipSkus = computed(() => SKU_CATALOG.filter((s) => s.kind === "vip"));

const showPinModal = ref(false);
const pendingSku = ref<SkuCode | null>(null);

function onBuy(code: SkuCode): void {
  pendingSku.value = code;
  if (userStore.parentalEnabled) {
    showPinModal.value = true;
    return;
  }
  executePendingPurchase();
}

function executePendingPurchase(): void {
  showPinModal.value = false;
  if (!pendingSku.value) return;

  const res = walletStore.purchaseSku(pendingSku.value);
  pendingSku.value = null;

  if (!res.ok) {
    uni.showToast({
      title:
        res.error === "LIMIT_EXCEEDED"
          ? t("parental.limitExceeded")
          : res.error || "Error",
      icon: "none",
    });
    return;
  }

  uni.showToast({ title: t("shop.purchaseSuccess"), icon: "success" });
}
</script>

<style scoped>
.shop-page {
  min-height: 100vh;
  background: #f8fafc;
  padding: 24rpx;
}

.summary-card {
  background: #0f172a;
  color: #ffffff;
  border-radius: 24rpx;
  padding: 28rpx;
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 28rpx;
}

.summary-label {
  display: block;
  font-size: 22rpx;
  color: #94a3b8;
}

.summary-coins {
  display: block;
  font-size: 44rpx;
  font-weight: 800;
  color: #fbbf24;
}

.vip-box {
  text-align: right;
}

.vip-status {
  display: block;
  font-size: 24rpx;
  font-weight: 700;
  color: #e2e8f0;
}

.vip-sub {
  display: block;
  font-size: 22rpx;
  color: #fbbf24;
  margin-top: 4rpx;
}

.section-title {
  display: block;
  font-size: 28rpx;
  font-weight: 800;
  color: #0f172a;
  margin-bottom: 14rpx;
}

.mt-24 {
  margin-top: 28rpx;
}

.sku-grid {
  display: flex;
  flex-direction: column;
  gap: 14rpx;
}

.sku-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 20rpx;
  padding: 22rpx 24rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}

.vip-card {
  border-color: #fde68a;
  background: #fffbeb;
}

.sku-info {
  flex: 1;
}

.sku-title-row {
  display: flex;
  align-items: center;
  gap: 10rpx;
}

.sku-name {
  font-size: 28rpx;
  font-weight: 800;
  color: #0f172a;
}

.bonus-badge {
  font-size: 20rpx;
  font-weight: 800;
  background: #dcfce7;
  color: #166534;
  padding: 2rpx 10rpx;
  border-radius: 999rpx;
}

.sku-desc {
  display: block;
  font-size: 22rpx;
  color: #64748b;
  margin-top: 4rpx;
}

.buy-btn {
  background: #0f172a;
  padding: 12rpx 22rpx;
  border-radius: 14rpx;
}

.vip-buy {
  background: #d97706;
}

.buy-text {
  color: #ffffff;
  font-size: 24rpx;
  font-weight: 700;
}
</style>
