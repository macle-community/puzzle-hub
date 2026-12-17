<template>
  <view class="game-wrap">
    <view class="hud">
      <text class="score-label">Level {{ view.state.level + 1 }}</text>
      <text class="level-label">Remaining: {{ view.state.remaining }}</text>
    </view>

    <view class="game" @touchstart="onTouch">
      <view class="board" :style="boardStyle">
        <view class="road road-exit" />
        <view class="road road-entry" />
        <view class="ring" />
        <view class="lane" />
        <view class="arrow" />
        <text class="count">{{ view.state.remaining }}</text>

        <view
          v-for="car in view.state.cars"
          :key="car.id"
          class="car"
          :style="carStyle(car)"
        >
          <view v-if="car.color === 'blue'" class="glow" />
          <view class="wheels" />
          <view class="body" :class="car.color">
            <view class="glass" />
            <view class="lamp lamp-a" />
            <view class="lamp lamp-b" />
          </view>
        </view>

        <view v-if="view.state.crash" class="boom" :style="{ left: view.state.crash.x - 20 + 'px', top: view.state.crash.y - 20 + 'px' }" />
      </view>

      <view class="badge">
        <text class="badge-text">Level {{ view.state.level + 1 }}</text>
      </view>

      <view class="sound" @touchstart.stop @click.stop="muted = !muted">
        <text class="sound-text">{{ muted ? '🔇' : '🔊' }}</text>
      </view>

      <view v-if="panel" class="overlay" @touchstart.stop>
        <text class="title">{{ panel.title }}</text>
        <text class="message">{{ panel.message }}</text>
        <view class="action" @click="play">
          <text class="action-text">{{ panel.button }}</text>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { createViewGuard } from "@/games/view-guard";
import { useRoundaboutGame } from "../useRoundaboutGame";
import { roundaboutStore } from "./store";
import { UniHaptics, UniAudio } from "@/infrastructure/uniAdapters";
import {
  onMounted,
  onUnmounted,
  ref,
  computed,
  ref as vueRef,
} from "vue";

const { t } = useI18n();

const composable = useRoundaboutGame({
  persistence: roundaboutStore as any,
  haptics: new UniHaptics(),
  audio: new UniAudio(),
});

const view = createViewGuard(composable, {
  allowedStateKeys: ["state"],
  allowedActions: ["send", "start", "tick", "restart", "save"],
});

const muted = ref(false);
const panel = ref<{ title: string; message: string; button: string } | null>({
  title: "Roundabout rush",
  message: "Tap to send the next car. Merge into a gap and get every car out through the green exit.",
  button: "Play",
});

const screen = ref({ width: 375, height: 667 });
const statusBar = ref(0);

const BOARD = { width: 362, height: 625 } as const;

onMounted(() => {
  // Initialize screen dimensions
  // #ifdef MP-WEIXIN
  try {
    const info = uni.getSystemInfoSync();
    screen.value = { width: info.windowWidth, height: info.windowHeight };
    statusBar.value = info.statusBarHeight || 0;
  } catch {}
  // #endif

  view.actions.start();

  // Animation loop - tick the engine every ~16ms (60fps)
  let last = Date.now();
  const tickLoop = () => {
    const now = Date.now();
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    view.actions.tick(dt);
    requestAnimationFrame(tickLoop);
  };
  requestAnimationFrame(tickLoop);
});

const boardStyle = computed(() => {
  const { width, height } = screen.value;
  const scale = Math.min(width / BOARD.width, height / BOARD.height);
  return {
    width: BOARD.width + "px",
    height: BOARD.height + "px",
    left: (width - BOARD.width * scale) / 2 + "px",
    top: (height - BOARD.height * scale) / 2 + "px",
    transform: `scale(${scale})`,
  };
});

const carStyle = (car: { x: number; y: number; angle: number }) => {
  return {
    transform: `translate3d(${car.x - 15}px, ${car.y - 7.5}px, 0) rotate(${car.angle}rad)`,
  };
};

const onTouch = () => {
  view.actions.send();
};

const play = () => {
  if (view.state.state === "cleared") {
    view.actions.tick(0); // will be handled by engine load in next tick
  }
  view.actions.start();
  panel.value = null;
};

onUnmounted(() => {
  view.actions.save();
});
</script>

<style scoped>
:host {
  width: 100%;
  height: 100%;
  flex: 1;
  display: flex;
  flex-direction: column;
}
.game {
  position: relative;
  width: 100%;
  flex: 1;
  min-height: calc(100vh - 48px);
  height: calc(100vh - 48px);
  overflow: hidden;
  background: #10182a;
  user-select: none;
}
.game {
  touch-action: none;
  cursor: pointer;
}
.board {
  position: absolute;
  transform-origin: 0 0;
}
.board view,
.board text {
  box-sizing: border-box;
}

.road {
  position: absolute;
  left: 125px;
  width: 43px;
  background: #334155;
}
.road-exit {
  top: -300px;
  height: 450px;
  border-left: 3px solid #2fd673;
  border-right: 3px solid #2fd673;
}
.road-entry {
  top: 386px;
  height: 540px;
}
.ring {
  position: absolute;
  left: 53px;
  top: 142px;
  width: 256px;
  height: 256px;
  border: 43px solid #334155;
  border-radius: 50%;
}
.lane {
  position: absolute;
  left: 73px;
  top: 162px;
  width: 216px;
  height: 216px;
  border: 2px dashed #64748b;
  border-radius: 50%;
  opacity: 0.7;
}
.arrow {
  position: absolute;
  left: 132px;
  top: 87px;
  width: 0;
  height: 0;
  border-left: 15px solid transparent;
  border-right: 15px solid transparent;
  border-bottom: 28px solid rgba(47, 214, 115, 0.55);
}
.count {
  position: absolute;
  left: 131px;
  top: 230px;
  width: 100px;
  height: 80px;
  line-height: 80px;
  text-align: center;
  font-size: 66px;
  font-weight: 800;
  color: #334155;
}

.car {
  position: absolute;
  left: 0;
  top: 0;
  width: 30px;
  height: 15px;
}
.glow {
  position: absolute;
  right: 24px;
  top: -2px;
  width: 34px;
  height: 19px;
  border-radius: 50%;
  background: linear-gradient(to left, rgba(96, 200, 255, 0.5), rgba(96, 200, 255, 0));
}
.wheels {
  position: absolute;
  left: 4px;
  top: -1.5px;
  width: 22px;
  height: 18px;
  border-left: 6px solid #05080f;
  border-right: 6px solid #05080f;
}
.body {
  position: absolute;
  left: 0;
  top: 0;
  width: 30px;
  height: 15px;
  border-radius: 4px;
}
.blue {
  background: #1e90ff;
}
.orange {
  background: #ffa514;
}
.green {
  background: #2fd673;
}
.glass {
  position: absolute;
  left: 8px;
  top: 2.5px;
  width: 13px;
  height: 10px;
  border-radius: 3px;
  background: #0b1222;
}
.lamp {
  position: absolute;
  right: 0;
  width: 3px;
  height: 3px;
  background: #fff;
}
.lamp-a {
  top: 1.5px;
}
.lamp-b {
  bottom: 1.5px;
}
.boom {
  position: absolute;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: #ffd166;
  border: 10px solid rgba(255, 77, 77, 0.8);
}

.badge {
  position: absolute;
  left: 16px;
  padding: 8px 14px;
  border-radius: 20px;
  background: rgba(255, 255, 255, 0.08);
}
.badge-text {
  color: #e8eef7;
  font-size: 14px;
  font-weight: 700;
}
.sound {
  position: absolute;
  right: 16px;
  bottom: 24px;
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.14);
  display: flex;
  align-items: center;
  justify-content: center;
}
.sound-text {
  font-size: 24px;
}
.overlay {
  position: absolute;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: rgba(16, 24, 42, 0.85);
  text-align: center;
}
.title {
  color: #e8eef7;
  font-size: 32px;
  font-weight: 800;
}
.message {
  margin: 14px 0 20px;
  max-width: 280px;
  color: #8fa0b8;
  font-size: 15px;
  line-height: 1.5;
}
.action {
  padding: 13px 40px;
  border-radius: 30px;
  background: #2fd673;
}
.action-text {
  color: #06210f;
  font-size: 17px;
  font-weight: 700;
}
</style>
