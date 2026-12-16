<template>
  <view class="game-wrap">
    <!-- Template only renders state and calls actions -->
    <view v-for="(row, rIdx) in state.grid" :key="rIdx" class="grid-row">
      <view
        v-for="(val, cIdx) in row"
        :key="cIdx"
        class="cell"
        @tap="actions.onCellTap(rIdx, cIdx)"
      >
        <text v-if="val > 0" class="tile-text">{{ val }}</text>
      </view>
    </view>

    <GameControls @restart="actions.restart" />
  </view>
</template>

<script setup lang="ts">
import type { IGameEngine, IGamePersistence, IHaptics } from "@/games/contracts";
import { useExampleGame } from "./useExampleGame";

// Injected adapters (provided by game plugin registry, not imported directly)
const props = defineProps<{
  engine: IGameEngine<any>;
  persistence: IGamePersistence;
  haptics: IHaptics;
}>();

const { state, actions } = useExampleGame(props.engine, props.persistence, props.haptics);
</script>

<style scoped>
.game-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20rpx;
  width: 100%;
}
.grid-row {
  flex: 1;
  display: flex;
  gap: 8rpx;
}
.cell {
  flex: 1;
  border-radius: 14rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}
.tile-text {
  font-size: 40rpx;
  font-weight: 800;
}
</style>
