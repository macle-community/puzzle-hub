<template>
  <view v-if="visible" class="sheet-backdrop" @tap.self="emit('close')">
    <view class="sheet-card">
      <view class="sheet-header">
        <view>
          <text class="sheet-title">{{ t("shop.lowCoinsTitle") }}</text>
          <text class="sheet-desc">{{ t("shop.lowCoinsDesc") }}</text>
        </view>
        <view class="close-btn" @tap="emit('close')">
          <text class="close-text">✕</text>
        </view>
      </view>

      <view class="sku-list">
        <view
          v-for="sku in quickSkus"
          :key="sku.code"
          class="sku-row"
          @tap="onSelectSku(sku.code)"
        >
          <view>
            <text class="sku-name">{{ t(sku.nameKey) }}</text>
            <text class="sku-desc">{{ t(sku.descKey) }}</text>
          </view>
          <view class="price-pill">
            <text class="price-text">{{ sku.priceEtb.toFixed(2) }} {{ t("common.etb") }}</text>
          </view>
        </view>
      </view>

      <button class="store-btn" @tap="openFullStore">
        {{ t("shop.openFullStore") }}
      </button>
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

defineProps<{
  visible: boolean;
}>();

const emit = defineEmits<{
  (e: "close"): void;
}>();

const { t } = useI18n();
const walletStore = useWalletStore();
const userStore = useUserStore();

const quickSkus = computed(() => SKU_CATALOG.slice(0, 4));
const showPinModal = ref(false);
const pendingSku = ref<SkuCode | null>(null);

function onSelectSku(code: SkuCode): void {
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

  const result = walletStore.purchaseSku(pendingSku.value);
  pendingSku.value = null;

  if (!result.ok) {
    uni.showToast({
      title:
        result.error === "LIMIT_EXCEEDED"
          ? t("parental.limitExceeded")
          : result.error || "Error",
      icon: "none",
    });
    return;
  }

  uni.showToast({ title: t("shop.purchaseSuccess"), icon: "success" });
  emit("close");
}

function openFullStore(): void {
  emit("close");
  uni.navigateTo({ url: "/pages/shop/shop" });
}
</script>

<style scoped>
.sheet-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.65);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  z-index: 890;
}

.sheet-card {
  width: 100%;
  max-width: 750rpx;
  background: #ffffff;
  border-top-left-radius: 32rpx;
  border-top-right-radius: 32rpx;
  padding: 32rpx;
  padding-bottom: calc(32rpx + env(safe-area-inset-bottom));
}

.sheet-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 24rpx;
}

.sheet-title {
  display: block;
  font-size: 32rpx;
  font-weight: 800;
  color: #0f172a;
}

.sheet-desc {
  display: block;
  font-size: 24rpx;
  color: #64748b;
  margin-top: 4rpx;
}

.close-btn {
  width: 52rpx;
  height: 52rpx;
  border-radius: 26rpx;
  background: #f1f5f9;
  display: flex;
  align-items: center;
  justify-content: center;
}

.close-text {
  font-size: 24rpx;
  color: #475569;
  font-weight: 700;
}

.sku-list {
  display: flex;
  flex-direction: column;
  gap: 14rpx;
  margin-bottom: 24rpx;
}

.sku-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 18rpx;
  padding: 20rpx 24rpx;
}

.sku-name {
  display: block;
  font-size: 28rpx;
  font-weight: 700;
  color: #0f172a;
}

.sku-desc {
  display: block;
  font-size: 22rpx;
  color: #64748b;
}

.price-pill {
  background: #0f172a;
  padding: 10rpx 20rpx;
  border-radius: 999rpx;
}

.price-text {
  color: #ffffff;
  font-size: 24rpx;
  font-weight: 700;
}

.store-btn {
  width: 100%;
  background: #0ea5e9;
  color: #ffffff;
  font-size: 28rpx;
  font-weight: 700;
  border-radius: 18rpx;
  padding: 18rpx 0;
  border: none;
}
</style>
