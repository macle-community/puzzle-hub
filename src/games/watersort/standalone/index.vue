<template>
  <view class="game-wrap">
    <view class="hud">
      <text class="score-label">Level: {{ view.state.level }}</text>
      <text class="level-label">Moves: {{ view.state.moves }}</text>
    </view>

    <view class="tubes-grid">
      <view
        v-for="(tube, idx) in view.state.tubes"
        :key="idx"
        class="tube-slot"
        @tap="view.actions.pour(selectedIdx, idx)"
      >
        <view class="tube-glass">
          <view class="tube-rim" />
          <view class="tube-inner">
            <view
              v-for="(color, cIdx) in tube"
              :key="`tube-${idx}-${cIdx}`"
              class="liquid-ball"
              :style="{ background: colorFor(color) }"
            />
          </view>
        </view>
      </view>
    </view>

    <view class="controls">
      <button class="ctrl-btn" @tap="view.actions.undo">↩ Undo</button>
      <button class="ctrl-btn" @tap="view.actions.extraTube">➕ Extra Tube</button>
      <button class="ctrl-btn" @tap="view.actions.restart">🔄 Restart</button>
      <button class="ctrl-btn" @tap="view.actions.nextLevel">⏭ Next Level</button>
    </view>

    <view v-if="view.state.solved" class="victory-card">
      <text class="victory-text">🎉 {{ t("common.victory") }}</text>
      <button class="next-btn" @tap="view.actions.nextLevel">{{ t("common.nextLevel") }}</button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { createViewGuard } from "@/games/view-guard";
import { useWaterSortGame } from "../useWaterSortGame";
import { watersortStore } from "./store";
import { UniHaptics } from "@/infrastructure/uniAdapters";
import { onUnmounted } from "vue";

const { t } = useI18n();

const composable = useWaterSortGame({
  persistence: watersortStore as any,
  haptics: new UniHaptics(),
});

const view = createViewGuard(composable, {
  allowedStateKeys: ["state"],
  allowedActions: ["pour", "undo", "extraTube", "restart", "nextLevel", "save"],
});

let selectedIdx: number | null = null;

const onTubeTap = (idx: number) => {
  if (selectedIdx === null) {
    selectedIdx = idx;
  } else if (selectedIdx === idx) {
    selectedIdx = null;
  } else {
    view.actions.pour(selectedIdx, idx);
    selectedIdx = null;
  }
};

const colorFor = (color: string) => {
  const colors: Record<string, string> = {
    R: "#EF4444",
    B: "#3B82F6",
    G: "#10B981",
    Y: "#F59E0B",
    P: "#8B5CF6",
    O: "#F97316",
  };
  return colors[color] || "#94A3B8";
};

onUnmounted(() => {
  view.actions.save();
});
</script>

<style scoped>
.game-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 24rpx;
  padding: 16rpx 0;
  width: 100%;
  min-height: 100vh;
  background: #f8fafc;
}

.hud {
  width: 100%;
  display: flex;
  justify-content: space-between;
  padding: 16rpx 24rpx;
  background: #ffffff;
  color: #0f172a;
  border-radius: 22rpx;
  margin-bottom: 20rpx;
  box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.1);
}

.score-label,
.level-label {
  font-size: 32rpx;
  font-weight: 800;
}

.tubes-grid {
  width: 640rpx;
  background: #ffffff;
  border: 2rpx solid #e2e8f0;
  border-radius: 22rpx;
  padding: 28rpx 16rpx;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 24rpx;
  min-height: 480rpx;
  align-items: center;
}

.tube-slot {
  padding: 8rpx;
  transition: transform 150ms ease;
}

.tube-glass {
  width: 92rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.tube-rim {
  width: 104rpx;
  height: 14rpx;
  border: 4rpx solid #64748b;
  border-radius: 999rpx;
  background: #f8fafc;
}

.tube-inner {
  width: 88rpx;
  height: 280rpx;
  border: 4rpx solid #64748b;
  border-top: none;
  border-bottom-left-radius: 44rpx;
  border-bottom-right-radius: 44rpx;
  background: #f8fafc;
  display: flex;
  flex-direction: column-reverse;
  align-items: center;
  gap: 6rpx;
  padding: 10rpx 0;
}

.liquid-ball {
  width: 60rpx;
  height: 60rpx;
  border-radius: 999rpx;
  box-shadow: 0 4rpx 10rpx rgba(0, 0, 0, 0.45);
}

.controls {
  width: 100%;
  padding: 20rpx;
  display: flex;
  gap: 12rpx;
  justify-content: center;
  flex-wrap: wrap;
}

.ctrl-btn {
  background: #8f7a66;
  color: #ffffff;
  font-size: 22rpx;
  font-weight: 700;
  border-radius: 999rpx;
  padding: 14rpx 8rpx;
  border: none;
  flex: 1;
  max-width: 150rpx;
}

.victory-card {
  width: 640rpx;
  background: #dcfce7;
  border-radius: 18rpx;
  padding: 20rpx 24rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.victory-text {
  font-size: 28rpx;
  font-weight: 800;
  color: #166534;
}

.next-btn {
  background: #16a34a;
  color: #ffffff;
  font-size: 24rpx;
  font-weight: 700;
  border-radius: 12rpx;
  padding: 10rpx 24rpx;
  border: none;
}
</style>
