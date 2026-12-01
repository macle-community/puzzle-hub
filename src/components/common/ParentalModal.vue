<template>
  <view v-if="visible" class="modal-backdrop">
    <view class="modal-card">
      <text class="modal-title">
        {{ mode === "verify" ? t("parental.verifyTitle") : t("parental.title") }}
      </text>
      <text class="modal-subtitle">
        {{ mode === "verify" ? t("parental.verifyDesc") : t("parental.subtitle") }}
      </text>

      <template v-if="mode === 'setup'">
        <view class="field-row">
          <text class="field-label">{{ t("parental.enableLabel") }}</text>
          <switch :checked="enabledDraft" @change="onToggleEnabled" color="#0EA5E9" />
        </view>

        <view v-if="enabledDraft" class="field-block">
          <text class="field-label">{{ t("parental.pinLabel") }}</text>
          <input
            v-model="pinDraft"
            class="text-input"
            type="number"
            password
            maxlength="4"
            :placeholder="t('parental.pinPlaceholder')"
          />

          <text class="field-label mt-16">{{ t("parental.limitLabel") }}</text>
          <input
            v-model="limitDraft"
            class="text-input"
            type="digit"
            placeholder="100"
          />
        </view>
      </template>

      <template v-else>
        <view class="field-block">
          <text class="field-label">{{ t("parental.pinLabel") }}</text>
          <input
            v-model="verifyPinDraft"
            class="text-input"
            type="number"
            password
            maxlength="4"
            :placeholder="t('parental.pinPlaceholder')"
          />
        </view>
      </template>

      <text v-if="errorMsg" class="error-text">{{ errorMsg }}</text>

      <view class="btn-row">
        <button class="secondary-btn" @tap="emit('close')">
          {{ t("common.cancel") }}
        </button>
        <button class="primary-btn" @tap="onConfirm">
          {{ t("common.confirm") }}
        </button>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useUserStore } from "@/stores/userStore";

const props = defineProps<{
  visible: boolean;
  mode: "setup" | "verify";
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (e: "verified"): void;
  (e: "saved"): void;
}>();

const { t } = useI18n();
const userStore = useUserStore();

const enabledDraft = ref(userStore.parentalEnabled);
const pinDraft = ref(userStore.parentalPin);
const limitDraft = ref(String(userStore.dailySpendLimitEtb));
const verifyPinDraft = ref("");
const errorMsg = ref("");

watch(
  () => props.visible,
  (isOpen) => {
    if (!isOpen) return;
    errorMsg.value = "";
    verifyPinDraft.value = "";
    enabledDraft.value = userStore.parentalEnabled;
    pinDraft.value = userStore.parentalPin;
    limitDraft.value = String(userStore.dailySpendLimitEtb);
  }
);

function onToggleEnabled(e: Event): void {
  const detail = (e as unknown as { detail?: { value?: boolean } }).detail;
  enabledDraft.value = Boolean(detail?.value);
  errorMsg.value = "";
}

function onConfirm(): void {
  errorMsg.value = "";
  if (props.mode === "verify") {
    if (!userStore.verifyParentalPin(verifyPinDraft.value)) {
      errorMsg.value = t("parental.wrongPin");
      return;
    }
    emit("verified");
    return;
  }

  if (enabledDraft.value && !/^\d{4}$/.test(pinDraft.value)) {
    errorMsg.value = t("parental.invalidPin");
    return;
  }

  userStore.configureParental(
    enabledDraft.value,
    pinDraft.value,
    Number(limitDraft.value) || 100
  );
  emit("saved");
  emit("close");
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
  z-index: 920;
}

.modal-card {
  width: 100%;
  max-width: 620rpx;
  background: #ffffff;
  border-radius: 28rpx;
  padding: 36rpx;
}

.modal-title {
  display: block;
  font-size: 34rpx;
  font-weight: 800;
  color: #0f172a;
  margin-bottom: 8rpx;
}

.modal-subtitle {
  display: block;
  font-size: 24rpx;
  color: #64748b;
  margin-bottom: 24rpx;
  line-height: 1.5;
}

.field-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16rpx 0;
}

.field-block {
  margin-top: 12rpx;
}

.field-label {
  display: block;
  font-size: 26rpx;
  font-weight: 600;
  color: #334155;
  margin-bottom: 8rpx;
}

.mt-16 {
  margin-top: 20rpx;
}

.text-input {
  width: 100%;
  background: #f1f5f9;
  border-radius: 14rpx;
  padding: 18rpx 20rpx;
  font-size: 28rpx;
  color: #0f172a;
}

.error-text {
  display: block;
  margin-top: 16rpx;
  font-size: 24rpx;
  color: #dc2626;
  font-weight: 600;
}

.btn-row {
  display: flex;
  gap: 16rpx;
  margin-top: 28rpx;
}

.secondary-btn,
.primary-btn {
  flex: 1;
  border-radius: 16rpx;
  padding: 18rpx 0;
  font-size: 28rpx;
  font-weight: 700;
  border: none;
}

.secondary-btn {
  background: #e2e8f0;
  color: #334155;
}

.primary-btn {
  background: #0f172a;
  color: #ffffff;
}
</style>
