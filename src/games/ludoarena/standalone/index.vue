<template>
  <view class="game-wrap">
    <view class="hud">
      <text class="score-label">{{ view.state.phase }}</text>
      <text class="level-label">{{ view.state.statusInfo }}</text>
    </view>

    <view class="board-frame">
      <view class="board" aria-label="Ludo board">
        <view
          v-for="cell in view.state.boardCells"
          :key="cell.id"
          class="sq"
          :class="{
            'safe-tile': cell.kind === 'safe',
            'start-tile': cell.kind === 'start',
            'home-tile': cell.kind === 'home',
          }"
          :style="cellStyle(cell)"
        >
          <text v-if="cell.kind === 'start'" class="tile-glyph">★</text>
          <text v-else-if="cell.kind === 'safe'" class="tile-glyph">☆</text>
        </view>

        <view
          v-for="base in view.state.baseConfigs"
          :key="base.color"
          class="base"
          :class="{
            active: view.state.phase !== 'menu' && view.state.turn === base.player,
            inactive: view.state.players[base.player] === 'off',
          }"
          :style="baseStyle(base.player, base.col, base.row)"
        >
          <view class="base-well" />
          <view
            v-for="(spot, idx) in base.spots"
            :key="idx"
            class="spot"
            :style="{
              left: spot.leftPct + '%',
              top: spot.topPct + '%',
              borderColor: view.state.colorThemes[base.color].main,
            }"
          />
          <view
            v-if="view.state.players[base.player] !== 'off'"
            class="base-badge"
          >
            <view
              class="mini-ava"
              :style="badgeAvaStyle(base.player)"
            >
              <image
                class="mini-ava-img"
                :src="view.state.players[base.player] === 'cpu' ? SVG_ICONS.cpu : SVG_ICONS.human"
                mode="aspectFit"
              />
            </view>
            <text class="base-badge-text">
              {{ view.state.players[base.player] === 'cpu' ? 'CPU' : base.name }}
            </text>
          </view>
        </view>

        <view class="center">
          <view class="center-crown">
            <view class="center-crown-img">👑</view>
          </view>
        </view>

        <view
          v-for="token in view.state.tokens"
          :key="token.key"
          class="token"
          :class="{ movable: view.state.movableKeySet.has(token.key) }"
          :style="tokenOuterStyle(token)"
          @tap="onTokenTap(token)"
        >
          <view class="token-body" :style="tokenBodyStyle(token.player)">
            <text class="token-emblem">{{ tokenEmoji(token.player) }}</text>
          </view>
        </view>
      </view>
    </view>

    <view class="panel">
      <view
        class="dice-btn"
        :class="{
          ready: canHumanRoll,
          rolling: view.state.isDiceRolling,
          disabled: !canHumanRoll,
        }"
        @tap="onDiceTap"
      >
        <view class="dice-glow" :style="diceGlowStyle" />
        <view class="dice-ring" :style="diceRingStyle" />
        <view class="dice-shadow" />
        <view class="dice-stage">
          <view class="cube" :style="{ transform: view.state.cubeTransform }">
            <view class="core" />
            <view class="core core-y" />
            <view class="core core-x" />
            <view
              v-for="face in view.state.diceFaces"
              :key="face.value"
              class="face"
              :class="{ 'face-one': face.value === 1 }"
              :style="{ transform: face.transform }"
            >
              <view
                v-for="(pip, pIdx) in face.pips"
                :key="pIdx"
                class="pip"
                :class="{ 'pip-one': face.value === 1 }"
                :style="{ gridRow: pip.row, gridColumn: pip.col }"
              />
            </view>
          </view>
        </view>
      </view>

      <view class="turn-wrap">
        <view class="turn-icon">
          <text class="turn-icon-img">{{ playerEmoji(view.state.turn) }}</text>
        </view>
        <view class="status">
          <text class="turn-title" :style="{ color: view.state.colorThemes[view.state.colors[view.state.turn]].text }">
            {{
              view.state.phase === 'menu'
                ? 'Ludo Arena'
                : `${view.state.names[view.state.turn]}'s turn`
            }}
          </text>
          <text class="turn-info">{{ view.state.statusInfo }}</text>
        </view>
      </view>

      <view class="controls">
        <view class="ghost-btn" @tap="toggleMute">
          <text class="ghost-label">{{ muted ? 'Muted' : 'Sound' }}</text>
        </view>
        <view class="ghost-btn" @tap="openMenu">
          <text class="ghost-label">New</text>
        </view>
      </view>
    </view>

    <view v-if="menuVisible" class="menu-overlay">
      <view class="card">
        <view class="card-head">
          <text class="card-title">Ludo Arena 3D</text>
          <text class="card-sub">Classic tabletop strategy, modernized</text>
        </view>

        <view v-if="view.state.resultsLines.length > 0" class="results-box">
          <text v-if="view.state.resultsTitle" class="results-title">{{ view.state.resultsTitle }}</text>
          <text v-for="(line, idx) in view.state.resultsLines" :key="idx" class="results-line">
            {{ line }}
          </text>
        </view>

        <view class="seats">
          <view v-for="(name, i) in view.state.names" :key="name" class="seat-row">
            <view
              class="seat-icon"
              :style="[badgeAvaStyle(i), { opacity: seatDraft[i] === 'off' ? 0.4 : 1 }]"
            >
              <image
                class="seat-icon-img"
                :src="seatIconSrc(seatDraft[i])"
                mode="aspectFit"
              />
            </view>
            <text class="seat-name">{{ name }}</text>
            <picker
              mode="selector"
              :range="seatLabels"
              :value="seatValues.indexOf(seatDraft[i])"
              @change="onSeatChange(i, $event)"
            >
              <view class="seat-picker">
                <text class="seat-picker-text">{{ seatLabel(seatDraft[i]) }}</text>
              </view>
            </picker>
          </view>
        </view>

        <view class="start-btn" @tap="startGame">
          <text class="start-btn-text">{{ startButtonLabel }}</text>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { createViewGuard } from "@/games/view-guard";
import { useLudoArenaGame } from "../useLudoArenaGame";
import { ludoarenaStore } from "./store";
import { UniHaptics, UniAudio } from "@/infrastructure/uniAdapters";
import {
  onMounted,
  onUnmounted,
  ref,
  computed,
} from "vue";
import {
  COLORS,
  NAMES,
  COLOR_THEMES,
  BOARD_CELLS,
  BASE_CONFIGS,
  DICE_FACES,
  SEAT_VALUES,
  SEAT_LABELS,
  type SeatKind,
} from "../engine";

const { t } = useI18n();

const composable = useLudoArenaGame({
  persistence: ludoarenaStore as any,
  haptics: new UniHaptics(),
  audio: new UniAudio(),
});

const view = createViewGuard(composable, {
  allowedStateKeys: ["state"],
  allowedActions: ["roll", "moveToken", "startGame", "restart", "save"],
});

const players = ref<SeatKind[]>(['human', 'cpu', 'cpu', 'cpu']);
const tokens = ref([]);
const turn = ref(0);
const diceValue = ref(1);
const sixes = ref(0);
const winners = ref([]);
const phase = ref<'menu' | 'roll' | 'busy' | 'choose'>('menu');
const statusInfo = ref('Choose players to begin');
const menuVisible = ref(true);
const resultsTitle = ref('');
const resultsLines = ref([]);
const startButtonLabel = ref('Start Game');
const muted = ref(false);
const movableKeys = ref<string[]>([]);
const isDiceRolling = ref(false);
const cubeTransform = ref('perspective(420px) translateZ(-22px) rotateX(-14deg) rotateY(18deg)');

const SVG_ICONS = {
  emblems: ['🔴', '🔵', '🟡', '🟢'],
  human: '👤',
  cpu: '🤖',
  crown: '👑',
};

const playerEmoji = (player: number) => SVG_ICONS.emblems[player] || '⚪';
const tokenEmoji = (player: number) => SVG_ICONS.emblems[player] || '⚪';

const cellStyle = (cell: any) => {
  return {
    left: `${(cell.col / 15) * 100}%`,
    top: `${(cell.row / 15) * 100}%`,
  };
};

const baseStyle = (player: number, col: number, row: number) => {
  const theme = COLOR_THEMES[COLORS[player]];
  return {
    left: `${(col / 15) * 100}%`,
    top: `${(row / 15) * 100}%`,
    background: `linear-gradient(145deg, ${theme.light} 0%, ${theme.main} 45%, ${theme.dark} 100%)`,
  };
};

const tokenOuterStyle = (token: any) => {
  return {
    left: '50%',
    top: '50%',
    width: '5%',
    height: '5%',
  };
};

const tokenBodyStyle = (player: number) => {
  const theme = COLOR_THEMES[COLORS[player]];
  return {
    background: `radial-gradient(circle at 32% 24%, rgba(255,255,255,0.85) 0%, rgba(255,255,255,0) 34%), linear-gradient(155deg, ${theme.light} 0%, ${theme.main} 48%, ${theme.dark} 100%)`,
  };
};

const seatLabel = (kind: SeatKind) => {
  const labels = ['Player', 'Computer', 'Not playing'];
  return labels[SEAT_VALUES.indexOf(kind)] || 'Player';
};

const onDiceTap = () => {
  view.actions.roll();
};

const onTokenTap = (token: any) => {
  view.actions.moveToken(token.key);
};

const onSeatChange = (index: number, event: any) => {
  const pickedIndex = Number(event.detail.value);
  const next = [...seatDraft.value];
  next[index] = SEAT_VALUES[pickedIndex] ?? 'off';
  seatDraft.value = next;
};

const startGame = () => {
  composable.actions.startGame(players.value);
  menuVisible.value = false;
};

const openMenu = () => {
  menuVisible.value = true;
};

const toggleMute = () => {
  muted.value = !muted.value;
};

const canHumanRoll = computed(() => view.state.phase === 'roll' && view.state.players[view.state.turn] === 'human');

// Sync from composable state
const syncState = () => {
  const s = view.state as any;
  seatDraft.value = s.seatDraft || ['human', 'cpu', 'cpu', 'cpu'];
  menuVisible.value = s.menuVisible ?? true;
  resultsTitle.value = s.resultsTitle ?? '';
  resultsLines.value = s.resultsLines ?? [];
  startButtonLabel.value = s.startButtonLabel ?? 'Start Game';
};

// Sync state from composable on mount
onMounted(() => {
  syncState();
  composable.events.on('*', syncState);
});

onUnmounted(() => {
  view.actions.save();
});
</script>

<style scoped>
.arena-page {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: radial-gradient(circle at 50% 18%, #1e2d56 0%, #0d152a 55%, #070b16 100%);
  color: #f1f5f9;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 20rpx;
  padding: 20rpx;
  box-sizing: border-box;
}

.board-frame {
  position: relative;
  transform: translateZ(0);
  padding: 16rpx;
  border-radius: 36rpx;
  background: linear-gradient(145deg, #2b3859 0%, #151e34 55%, #0c1222 100%);
  box-shadow: 0 22px 50px rgba(0, 0, 0, 0.65);
}

.board {
  position: relative;
  width: min(90vw, 72vh, 600px);
  height: min(90vw, 72vh, 600px);
  min-width: 272px;
  min-height: 272px;
  background: #eef2f7;
  border-radius: 24rpx;
  overflow: hidden;
}

.sq, .base, .center {
  position: absolute;
  box-sizing: border-box;
}

.sq {
  width: 6.6667%;
  height: 6.6667%;
  border: 0.5px solid rgba(15, 23, 42, 0.16);
  background: linear-gradient(155deg, #ffffff 0%, #e8edf5 100%);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.9);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #475569;
}

.sq.safe-tile {
  background: linear-gradient(155deg, #f8fafc 0%, #dbe4f0 100%);
  color: #64748b;
}

.tile-glyph {
  font-size: 24rpx;
  line-height: 1;
}

.base {
  width: 40%;
  height: 40%;
  border: 1px solid rgba(15, 23, 42, 0.22);
  box-shadow: inset 0 2px 4px rgba(255, 255, 255, 0.35);
}

.base.active {
  z-index: 1;
}

.base-well {
  position: absolute;
  top: 14%;
  right: 12%;
  bottom: 20%;
  left: 12%;
  border-radius: 16%;
  background: rgba(255, 255, 255, 0.95);
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.22);
}

.spot {
  position: absolute;
  width: 23%;
  height: 23%;
  border-radius: 50%;
  border: 1.5px solid #94a3b8;
  background: radial-gradient(circle at 60% 65%, #ffffff 0%, #e2e8f0 70%, #cbd5e1 100%);
  box-sizing: border-box;
}

.center {
  left: 40%;
  top: 40%;
  width: 20%;
  height: 20%;
  background: conic-gradient(from -45deg, #2563eb 0 90deg, #f59e0b 0 180deg, #10b981 0 270deg, #ef233c 0);
  box-shadow: inset 0 0 0 1.5px rgba(255, 255, 255, 0.65);
  display: flex;
  align-items: center;
  justify-content: center;
}

.center-crown {
  width: 44%;
  height: 44%;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, #ffffff 0%, #f1f5f9 55%, #cbd5e1 100%);
  display: flex;
  align-items: center;
  justify-content: center;
}

.center-crown-img {
  font-size: 30rpx;
}

.token {
  position: absolute;
  transform: translate(-50%, -50%);
  transition: left 0.14s ease-out, top 0.14s ease-out;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: center;
}

.token-body {
  position: relative;
  width: 100%;
  height: 100%;
  border-radius: 50%;
  border: 1.8px solid rgba(255, 255, 255, 0.92);
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
}

.token-emblem {
  font-size: 20rpx;
}

.panel {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 20rpx;
  width: min(92vw, 624px);
  height: 102px;
  padding: 10px 14px;
  border-radius: 32rpx;
  background: linear-gradient(145deg, rgba(30, 41, 74, 0.88), rgba(15, 23, 42, 0.92));
  border: 1px solid rgba(255, 255, 255, 0.14);
  box-sizing: border-box;
  overflow: hidden;
}

.dice-btn {
  position: relative;
  width: 82px;
  height: 82px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 18px;
  overflow: hidden;
}

.dice-btn.ready:active {
  opacity: 0.88;
}

.dice-glow {
  position: absolute;
  top: 4px;
  right: 4px;
  bottom: 4px;
  left: 4px;
  border-radius: 16px;
  opacity: 0.18;
  pointer-events: none;
}

.dice-btn.ready .dice-glow {
  opacity: 0.58;
}

.dice-ring {
  position: absolute;
  top: 3px;
  right: 3px;
  bottom: 3px;
  left: 3px;
  border-radius: 16px;
  border: 1.5px solid rgba(255, 255, 255, 0.14);
  background: linear-gradient(160deg, rgba(255, 255, 255, 0.09), rgba(0, 0, 0, 0.28));
  pointer-events: none;
}

.dice-shadow {
  position: absolute;
  bottom: 9px;
  width: 40px;
  height: 9px;
  border-radius: 50%;
  background: radial-gradient(ellipse, rgba(0, 0, 0, 0.62) 0%, transparent 72%);
  pointer-events: none;
}

.dice-stage {
  position: relative;
  width: 44px;
  height: 44px;
}

.cube {
  position: relative;
  width: 44px;
  height: 44px;
  transform-style: preserve-3d;
  will-change: transform;
  transition: transform 0.68s cubic-bezier(0.18, 0.85, 0.28, 1);
}

.core {
  position: absolute;
  top: 2px;
  right: 2px;
  bottom: 2px;
  left: 2px;
  border-radius: 6px;
  background: #d9e0ec;
  pointer-events: none;
}

.core.y { transform: rotateY(90deg); }
.core.x { transform: rotateX(90deg); }

.face {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  background: linear-gradient(145deg, #ffffff 0%, #f4f7fc 60%, #dde4f0 100%);
  border: 1px solid #cbd5e1;
  border-radius: 9px;
  box-shadow: inset 0 2px 3px rgba(255, 255, 255, 0.95);
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  grid-template-rows: repeat(3, 1fr);
  padding: 6px;
  box-sizing: border-box;
  backface-visibility: hidden;
}

.pip {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: radial-gradient(circle at 38% 35%, #334155 0%, #0f172a 75%);
  align-self: center;
  justify-self: center;
}

.turn-wrap {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 18rpx;
}

.turn-icon {
  width: 72rpx;
  height: 72rpx;
  flex-shrink: 0;
  border-radius: 22rpx;
  border: 1.5px solid rgba(255, 255, 255, 0.45);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.35);
  display: flex;
  align-items: center;
  justify-content: center;
}

.turn-icon-img {
  font-size: 40rpx;
}

.status {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4rpx;
}

.turn-title {
  font-size: 30rpx;
  font-weight: 800;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.turn-info {
  font-size: 24rpx;
  color: #94a3b8;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.controls {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 12rpx;
  flex-shrink: 0;
}

.ghost-btn {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8rpx;
  padding: 14rpx 18rpx;
  border-radius: 20rpx;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.13) 0%, rgba(255, 255, 255, 0.06) 100%);
  border: 1px solid rgba(255, 255, 255, 0.14);
  box-shadow: 0 3px 0 rgba(7, 11, 22, 0.65);
}

.ghost-label {
  font-size: 24rpx;
  font-weight: 600;
  color: #f1f5f9;
}

.menu-overlay {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  background: rgba(7, 11, 22, 0.82);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 20;
  padding: 32rpx;
}

.card {
  width: min(640rpx, 100%);
  background: linear-gradient(155deg, #1d2848 0%, #111930 100%);
  border-radius: 40rpx;
  border: 1px solid rgba(255, 255, 255, 0.16);
  padding: 40rpx;
  display: flex;
  flex-direction: column;
  gap: 24rpx;
  box-sizing: border-box;
}

.card-head {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6rpx;
}

.card-title {
  font-size: 44rpx;
  font-weight: 800;
  color: #ffffff;
}

.card-sub {
  font-size: 24rpx;
  color: #94a3b8;
}

.seats {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.seat-row {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 20rpx;
  padding: 14rpx 18rpx;
  border-radius: 24rpx;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.08);
}

.seat-name {
  flex: 1;
  font-size: 28rpx;
  font-weight: 600;
  color: #f1f5f9;
}

.seat-picker {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 10rpx;
  padding: 12rpx 18rpx;
  border-radius: 16rpx;
  background: #0f172a;
  border: 1px solid rgba(255, 255, 255, 0.18);
}

.seat-picker-text {
  font-size: 24rpx;
  font-weight: 600;
  color: #f1f5f9;
}

.start-btn {
  background: linear-gradient(180deg, #10b981 0%, #059669 100%);
  border-radius: 28rpx;
  padding: 24rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.start-btn-text {
  color: #ffffff;
  font-size: 30rpx;
  font-weight: 700;
}
</style>
