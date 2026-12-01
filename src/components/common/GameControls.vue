<template>
  <view class="controls-bar" :class="theme">
    <button
      v-if="showUndo"
      class="ctrl-btn"
      :disabled="undoDisabled"
      @tap="emit('undo')"
    >
      ↩️ {{ undoLabel || t("common.undo") }}
    </button>

    <button
      v-if="showHint"
      class="ctrl-btn"
      :class="{ active: hintActive }"
      :disabled="hintDisabled"
      @tap="emit('hint')"
    >
      💡 {{ hintLabel || t("common.hint") }}
    </button>

    <slot />

    <button
      v-if="showRestart"
      class="ctrl-btn secondary"
      @tap="emit('restart')"
    >
      🔄 {{ restartLabel || t("common.reset") }}
    </button>
  </view>
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n";

withDefaults(
  defineProps<{
    showUndo?: boolean;
    showHint?: boolean;
    showRestart?: boolean;
    undoDisabled?: boolean;
    hintDisabled?: boolean;
    hintActive?: boolean;
    undoLabel?: string;
    hintLabel?: string;
    restartLabel?: string;
    theme?: "light" | "dark";
  }>(),
  {
    showUndo: true,
    showHint: true,
    showRestart: true,
    undoDisabled: false,
    hintDisabled: false,
    hintActive: false,
    theme: "light",
  }
);

const emit = defineEmits<{
  (e: "undo"): void;
  (e: "hint"): void;
  (e: "restart"): void;
}>();

const { t } = useI18n();
</script>

<style scoped>
.controls-bar {
  width: 640rpx;
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
}

.ctrl-btn {
  flex: 1;
  min-width: 150rpx;
  background: #18181b;
  color: #ffffff;
  font-size: 22rpx;
  font-weight: 700;
  border-radius: 999rpx;
  padding: 14rpx 8rpx;
  border: none;
  line-height: 1.3;
}

.ctrl-btn[disabled] {
  opacity: 0.45;
}

.ctrl-btn.active {
  background: #dc2626;
}

.ctrl-btn.secondary {
  background: #e2e8f0;
  color: #18181b;
}

.controls-bar.dark .ctrl-btn {
  background: #27272a;
  color: #f8fafc;
  border: 1px solid #3f3f46;
  border-radius: 999rpx;
}

.controls-bar.dark .ctrl-btn.active {
  background: #d97706;
  border-color: #f59e0b;
}

.controls-bar.dark .ctrl-btn.secondary {
  background: #3f3f46;
  border-color: #52525b;
  color: #f8fafc;
}
</style>
