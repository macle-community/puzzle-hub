<template>
  <view class="arena-page">
    <!-- 3D Board Shell -->
    <view class="board-frame">
      <view class="board" aria-label="Ludo board">
        <!-- Track & Home Stretch Cells -->
        <view
          v-for="cell in BOARD_CELLS"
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

        <!-- 4 Corner Player Bases -->
        <view
          v-for="base in BASE_CONFIGS"
          :key="base.color"
          class="base"
          :class="{
            active: phase !== 'menu' && turn === base.player,
            inactive: players[base.player] === 'off',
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
              borderColor: COLOR_THEMES[base.color].main,
            }"
          />
          <view v-if="players[base.player] !== 'off'" class="base-badge">
            <view
              class="mini-ava"
              :style="badgeAvaStyle(base.player)"
            >
              <image
                class="mini-ava-img"
                :src="players[base.player] === 'cpu' ? SVG_ICONS.cpu : SVG_ICONS.human"
                mode="aspectFit"
              />
            </view>
            <text class="base-badge-text">
              {{ players[base.player] === 'cpu' ? 'CPU' : base.name }}
            </text>
          </view>
        </view>

        <!-- Center Home Prism -->
        <view class="center">
          <view class="center-crown">
            <image class="center-crown-img" :src="SVG_ICONS.crown" mode="aspectFit" />
          </view>
        </view>

        <!-- Sculpted 3D Player Tokens -->
        <view
          v-for="token in tokens"
          :key="token.key"
          class="token"
          :class="{ movable: movableKeySet.has(token.key) }"
          :style="tokenOuterStyle(token)"
          @tap="onTokenTap(token)"
        >
          <view v-if="movableKeySet.has(token.key)" class="token-ripple" :style="{ borderColor: COLOR_THEMES[COLORS[token.player]].main }" />
          <view class="token-body" :style="tokenBodyStyle(token.player)">
            <image
              class="token-emblem"
              :src="SVG_ICONS.emblems[token.player]"
              mode="aspectFit"
            />
          </view>
        </view>
      </view>
    </view>

    <!-- Modern 3D Glass HUD Panel -->
    <view class="panel">
      <!-- Refined 3D Dice (glow/ring outside #cube so preserve-3d never flattens) -->
      <view
        class="dice-btn"
        :class="{
          ready: canHumanRoll,
          rolling: isDiceRolling,
          disabled: !canHumanRoll,
        }"
        @tap="onDiceTap"
      >
        <view class="dice-glow" :style="diceGlowStyle" />
        <view class="dice-ring" :style="diceRingStyle" />
        <view class="dice-shadow" />
        <view class="dice-stage">
          <view class="cube" :style="{ transform: cubeTransform }">
            <!-- Opaque inner core planes prevent gaps while tumbling -->
            <view class="core" />
            <view class="core core-y" />
            <view class="core core-x" />

            <!-- 6 Recessed Pip Faces -->
            <view
              v-for="face in DICE_FACES"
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

      <!-- Active Player Icon & Status -->
      <view class="turn-wrap">
        <view class="turn-icon" :style="turnIconStyle">
          <image
            class="turn-icon-img"
            :src="players[turn] === 'cpu' ? SVG_ICONS.cpu : SVG_ICONS.human"
            mode="aspectFit"
          />
        </view>
        <view class="status">
          <text class="turn-title" :style="{ color: activeTheme.text }">
            {{ phase === 'menu' ? 'Ludo Arena' : `${NAMES[turn]}'s turn` }}
          </text>
          <text class="turn-info">{{ statusInfo }}</text>
        </view>
      </view>

      <!-- Action Buttons -->
      <view class="controls">
        <view class="ghost-btn" @tap="toggleMute">
          <image
            class="ghost-icon"
            :src="muted ? SVG_ICONS.soundOff : SVG_ICONS.soundOn"
            mode="aspectFit"
          />
          <text class="ghost-label">{{ muted ? 'Muted' : 'Sound' }}</text>
        </view>
        <view class="ghost-btn" @tap="openMenu">
          <image class="ghost-icon" :src="SVG_ICONS.restart" mode="aspectFit" />
          <text class="ghost-label">New</text>
        </view>
      </view>
    </view>

    <!-- Setup / Winner Modal -->
    <view v-if="menuVisible" class="menu-overlay">
      <view class="card">
        <view class="card-head">
          <text class="card-title">Ludo Arena 3D</text>
          <text class="card-sub">Classic tabletop strategy, modernized</text>
        </view>

        <view v-if="resultsLines.length > 0" class="results-box">
          <text v-if="resultsTitle" class="results-title">{{ resultsTitle }}</text>
          <text v-for="(line, idx) in resultsLines" :key="idx" class="results-line">
            {{ line }}
          </text>
        </view>

        <view class="seats">
          <view v-for="(name, i) in NAMES" :key="name" class="seat-row">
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
              :range="SEAT_LABELS"
              :value="SEAT_VALUES.indexOf(seatDraft[i])"
              @change="onSeatChange(i, $event)"
            >
              <view class="seat-picker">
                <text class="seat-picker-text">{{ seatLabel(seatDraft[i]) }}</text>
                <text class="seat-caret">▾</text>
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
import { computed, onMounted, onUnmounted, ref } from 'vue';
import {
  BASE_CONFIGS,
  BOARD_CELLS,
  COLOR_THEMES,
  COLORS,
  DICE_FACES,
  DICE_SHOW,
  FINISH,
  NAMES,
  chooseBestMove,
  computeTokenLayouts,
  createInitialTokens,
  getMovableTokens,
  getNextActivePlayer,
  getRemainingPlayers,
  getVictims,
  gridPct,
  isPlayerFinished,
  rollDieValue,
  type BoardCell,
  type GamePhase,
  type SeatKind,
  type Token,
} from './engine';

/* ---------- Cross-platform SVG Data-URI Icons (H5, Mini Program & App) ---------- */
function toSvgUri(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const SVG_ICONS = {
  emblems: [
    // Red: Diamond spark
    toSvgUri(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#ffffff"><path d="M12 2.5 18.8 12 12 21.5 5.2 12 12 2.5zm0 4.8L8.6 12 12 16.7 15.4 12 12 7.3z"/></svg>`,
    ),
    // Blue: Shield crest
    toSvgUri(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#ffffff"><path d="M12 2.5 4.5 5.8v5.5c0 4.9 3.2 9.4 7.5 10.7 4.3-1.3 7.5-5.8 7.5-10.7V5.8L12 2.5zm0 3.3 4.3 1.9v3.6c0 3.2-1.9 6.2-4.3 7.3-2.4-1.1-4.3-4.1-4.3-7.3V7.7L12 5.8z"/></svg>`,
    ),
    // Yellow: Four-point star
    toSvgUri(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#ffffff"><path d="M12 2.2 14.6 9.4 21.8 12 14.6 14.6 12 21.8 9.4 14.6 2.2 12 9.4 9.4 12 2.2z"/></svg>`,
    ),
    // Green: Hex jewel
    toSvgUri(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#ffffff"><path d="M12 2.5 20.2 7.2v9.6L12 21.5 3.8 16.8V7.2L12 2.5zm0 4.5L7.6 9.5v5L12 17l4.4-2.5v-5L12 7z"/></svg>`,
    ),
  ],
  human: toSvgUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="3.8"/><path d="M5 19.5c1.5-3.4 4.2-5 7-5s5.5 1.6 7 5"/></svg>`,
  ),
  cpu: toSvgUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4.5" y="7" width="15" height="11" rx="3.2"/><path d="M12 3.5V7"/><circle cx="12" cy="2.8" r="1" fill="#ffffff"/><circle cx="9.2" cy="12.5" r="1.2" fill="#ffffff"/><circle cx="14.8" cy="12.5" r="1.2" fill="#ffffff"/><path d="M9.5 15.5h5"/></svg>`,
  ),
  off: toSvgUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="8"/><path d="M7.5 16.5 16.5 7.5"/></svg>`,
  ),
  crown: toSvgUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#d97706"><path d="M3.5 18.5h17v-2h-17v2zm0-4 2-8 4.2 3.6L12 5l2.3 5.1 4.2-3.6 2 8h-17z"/></svg>`,
  ),
  soundOn: toSvgUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#f1f5f9" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.8 5.8a9 9 0 0 1 0 12.4"/></svg>`,
  ),
  soundOff: toSvgUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#f1f5f9" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/></svg>`,
  ),
  restart: toSvgUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#f1f5f9" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>`,
  ),
};

const SEAT_VALUES: SeatKind[] = ['human', 'cpu', 'off'];
const SEAT_LABELS = ['Player', 'Computer', 'Not playing'];

/* ---------- Reactive State ---------- */
const seatDraft = ref<SeatKind[]>(['human', 'cpu', 'cpu', 'cpu']);
const players = ref<SeatKind[]>(['human', 'cpu', 'cpu', 'cpu']);
const tokens = ref<Token[]>([]);
const turn = ref<number>(0);
const diceValue = ref<number>(1);
const sixes = ref<number>(0);
const winners = ref<number[]>([]);
const phase = ref<GamePhase>('menu');
const statusInfo = ref<string>('Choose players to begin');
const menuVisible = ref<boolean>(true);
const resultsTitle = ref<string>('');
const resultsLines = ref<string[]>([]);
const startButtonLabel = ref<string>('Start Game');
const muted = ref<boolean>(false);
const movableKeys = ref<string[]>([]);
const isDiceRolling = ref<boolean>(false);
const cubeTransform = ref<string>(
  'perspective(420px) translateZ(-22px) rotateX(-14deg) rotateY(18deg)',
);

let gameId = 0;
let spinX = 0;
let spinY = 0;
let audioCtx: AudioContext | null = null;

/* ---------- Computed ---------- */
const tokenLayouts = computed(() => computeTokenLayouts(tokens.value));
const movableKeySet = computed(() => new Set(movableKeys.value));
const activeTheme = computed(() => COLOR_THEMES[COLORS[turn.value]]);
const canHumanRoll = computed(
  () => phase.value === 'roll' && players.value[turn.value] === 'human',
);

const diceGlowStyle = computed(() => ({
  background: `radial-gradient(circle, ${activeTheme.value.main} 0%, transparent 72%)`,
}));

const diceRingStyle = computed(() =>
  canHumanRoll.value
    ? {
        borderColor: activeTheme.value.main,
        boxShadow: `inset 0 2px 6px rgba(0,0,0,0.35), 0 0 16px ${activeTheme.value.main}88`,
      }
    : {},
);

const turnIconStyle = computed(() => badgeAvaStyle(turn.value));

/* ---------- Style Helpers ---------- */
function cellStyle(cell: BoardCell): Record<string, string> {
  const style: Record<string, string> = {
    left: `${gridPct(cell.col)}%`,
    top: `${gridPct(cell.row)}%`,
  };
  if (cell.owner >= 0) {
    const t = COLOR_THEMES[COLORS[cell.owner]];
    style.background = `linear-gradient(145deg, ${t.light}, ${t.main} 55%, ${t.dark})`;
  }
  return style;
}

function baseStyle(player: number, col: number, row: number): Record<string, string> {
  const t = COLOR_THEMES[COLORS[player]];
  return {
    left: `${gridPct(col)}%`,
    top: `${gridPct(row)}%`,
    background: `linear-gradient(145deg, ${t.light} 0%, ${t.main} 45%, ${t.dark} 100%)`,
  };
}

function badgeAvaStyle(player: number): Record<string, string> {
  const t = COLOR_THEMES[COLORS[player]];
  return {
    background: `linear-gradient(145deg, ${t.light}, ${t.main} 55%, ${t.dark})`,
  };
}

function tokenOuterStyle(token: Token): Record<string, string> {
  const layout = tokenLayouts.value[token.key];
  if (!layout) return {};
  return {
    left: `${layout.leftPct}%`,
    top: `${layout.topPct}%`,
    width: `${layout.sizePct}%`,
    height: `${layout.sizePct}%`,
  };
}

function tokenBodyStyle(player: number): Record<string, string> {
  const t = COLOR_THEMES[COLORS[player]];
  return {
    background: `radial-gradient(circle at 32% 24%, rgba(255,255,255,0.85) 0%, rgba(255,255,255,0) 34%), linear-gradient(155deg, ${t.light} 0%, ${t.main} 48%, ${t.dark} 100%)`,
    boxShadow: `0 3px 0 ${t.dark}, 0 5px 7px rgba(15,23,42,0.48), inset 0 -2px 3px rgba(0,0,0,0.32), inset 0 1.5px 2px rgba(255,255,255,0.65)`,
  };
}

function seatLabel(kind: SeatKind): string {
  return SEAT_LABELS[SEAT_VALUES.indexOf(kind)] || 'Player';
}

function seatIconSrc(kind: SeatKind): string {
  return kind === 'cpu' ? SVG_ICONS.cpu : kind === 'human' ? SVG_ICONS.human : SVG_ICONS.off;
}

/* ---------- Cross-Platform Audio & Haptics ---------- */
function playTone(
  freq: number,
  duration = 0.09,
  type: OscillatorType = 'triangle',
  gainPeak = 0.11,
): void {
  if (muted.value) return;
  // #ifdef H5
  try {
    const AudioCtor =
      typeof window !== 'undefined'
        ? window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        : undefined;
    if (AudioCtor) {
      if (!audioCtx) audioCtx = new AudioCtor();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(gainPeak, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
      return;
    }
  } catch {
    // Ignore audio errors
  }
  // #endif
}

const wait = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

/* ---------- 3D Dice Animation ---------- */
function animateDice(val: number): void {
  spinX += 1 + Math.floor(Math.random() * 2);
  spinY += 1 + Math.floor(Math.random() * 2);
  const [x, y] = DICE_SHOW[val];
  isDiceRolling.value = false;
  setTimeout(() => {
    isDiceRolling.value = true;
    cubeTransform.value = `perspective(420px) translateZ(-22px) rotateX(${spinX * 360 + x}deg) rotateY(${spinY * 360 + y}deg)`;
  }, 16);
}

/* ---------- Game Flow ---------- */
function beginTurn(): void {
  phase.value = 'roll';
  movableKeys.value = [];
  const isCpu = players.value[turn.value] === 'cpu';
  statusInfo.value = isCpu ? 'Computer is rolling...' : 'Tap the dice to roll';
  if (isCpu) {
    const id = gameId;
    wait(580).then(() => {
      if (id === gameId) roll();
    });
  }
}

async function roll(forced?: number): Promise<void> {
  if (phase.value !== 'roll') return;
  phase.value = 'busy';
  const id = gameId;

  const rolled = rollDieValue(forced);
  diceValue.value = rolled;
  animateDice(rolled);
  playTone(260, 0.08, 'triangle', 0.1);
  setTimeout(() => {
    if (id === gameId) playTone(340, 0.06, 'triangle', 0.07);
  }, 110);

  await wait(700);
  if (id !== gameId) return;
  isDiceRolling.value = false;

  sixes.value = rolled === 6 ? sixes.value + 1 : 0;
  if (sixes.value === 3) {
    statusInfo.value = 'Three sixes in a row. Turn lost.';
    await endTurn(false);
    return;
  }

  const options = getMovableTokens(tokens.value, turn.value, rolled);
  if (options.length === 0) {
    statusInfo.value = `Rolled ${rolled}. No legal move.`;
    await endTurn(rolled === 6);
    return;
  }

  // Auto-move when every movable token yields the exact same position
  if (new Set(options.map((t) => t.progress)).size === 1) {
    await moveToken(options[0]);
    return;
  }

  if (players.value[turn.value] === 'cpu') {
    await wait(340);
    if (id === gameId) {
      await moveToken(chooseBestMove(tokens.value, options, rolled));
    }
    return;
  }

  phase.value = 'choose';
  statusInfo.value = `Rolled ${rolled}. Choose a token.`;
  movableKeys.value = options.map((t) => t.key);
}

async function moveToken(token: Token): Promise<void> {
  phase.value = 'busy';
  movableKeys.value = [];
  const id = gameId;
  statusInfo.value = `Rolled ${diceValue.value}. Moving...`;

  const target = token.progress < 0 ? 0 : token.progress + diceValue.value;
  while (token.progress < target) {
    token.progress++;
    playTone(430 + token.progress * 6, 0.055, 'sine', 0.09);
    await wait(155);
    if (id !== gameId) return;
  }

  const hit = getVictims(tokens.value, token, token.progress);
  if (hit.length > 0) {
    hit.forEach((o) => {
      o.progress = -1;
    });
    statusInfo.value = `${NAMES[turn.value]} captured ${NAMES[hit[0].player]}!`;
    playTone(150, 0.28, 'sawtooth', 0.09);
    await wait(480);
    if (id !== gameId) return;
  }

  const arrived = token.progress === FINISH;
  if (arrived) {
    playTone(660, 0.12, 'triangle', 0.11);
    setTimeout(() => {
      if (id === gameId) playTone(880, 0.22, 'triangle', 0.12);
    }, 110);
  }

  if (isPlayerFinished(tokens.value, turn.value)) {
    winners.value = [...winners.value, turn.value];
    const remaining = getRemainingPlayers(players.value, winners.value);
    if (remaining.length === 1) {
      finishGame(remaining[0]);
      return;
    }
    statusInfo.value = `${NAMES[turn.value]} finished #${winners.value.length}!`;
    await endTurn(false);
    return;
  }

  await endTurn(diceValue.value === 6 || hit.length > 0 || arrived);
}

async function endTurn(extraTurn: boolean): Promise<void> {
  const id = gameId;
  await wait(550);
  if (id !== gameId) return;
  if (!extraTurn) {
    sixes.value = 0;
    turn.value = getNextActivePlayer(players.value, winners.value, turn.value);
  }
  beginTurn();
}

function finishGame(lastPlayer: number): void {
  phase.value = 'menu';
  const order = [...winners.value, lastPlayer];
  const medals = ['1st', '2nd', '3rd', '4th'];
  resultsTitle.value = `${NAMES[order[0]]} wins!`;
  resultsLines.value = order.map((p, idx) => `${medals[idx]} · ${NAMES[p]}`);
  startButtonLabel.value = 'Play Again';
  menuVisible.value = true;
}

/* ---------- User Actions ---------- */
function onDiceTap(): void {
  if (canHumanRoll.value) {
    roll();
  }
}

function onTokenTap(token: Token): void {
  if (phase.value === 'choose' && movableKeySet.value.has(token.key)) {
    moveToken(token);
  }
}

function onSeatChange(index: number, event: { detail: { value: number | string } }): void {
  const pickedIndex = Number(event.detail.value);
  const next = [...seatDraft.value];
  next[index] = SEAT_VALUES[pickedIndex] ?? 'off';
  seatDraft.value = next;
}

function startGame(): void {
  const chosen = [...seatDraft.value];
  if (chosen.filter((k) => k !== 'off').length < 2) {
    resultsTitle.value = '';
    resultsLines.value = ['Choose at least two colours to start.'];
    return;
  }

  gameId++;
  players.value = chosen;
  tokens.value = createInitialTokens(chosen);
  winners.value = [];
  sixes.value = 0;
  movableKeys.value = [];
  resultsTitle.value = '';
  resultsLines.value = [];
  turn.value = chosen.findIndex((k) => k !== 'off');
  menuVisible.value = false;
  beginTurn();
}

function openMenu(): void {
  gameId++;
  phase.value = 'menu';
  movableKeys.value = [];
  isDiceRolling.value = false;
  resultsTitle.value = '';
  resultsLines.value = [];
  startButtonLabel.value = 'Start Game';
  menuVisible.value = true;
}

function toggleMute(): void {
  muted.value = !muted.value;
}

/* ---------- H5 Keyboard Spacebar Shortcut ---------- */
// #ifdef H5
function onKeyDown(e: KeyboardEvent): void {
  if (e.code !== 'Space') return;
  const tag = (e.target as HTMLElement | null)?.tagName;
  if (tag === 'BUTTON' || tag === 'SELECT' || tag === 'INPUT') return;
  if (canHumanRoll.value) {
    e.preventDefault();
    roll();
  }
}
// #endif

onMounted(() => {
  // #ifdef H5
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', onKeyDown);
  }
  // #endif
});

onUnmounted(() => {
  gameId++;
  // #ifdef H5
  if (typeof window !== 'undefined') {
    window.removeEventListener('keydown', onKeyDown);
  }
  // #endif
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
  gap: 24rpx;
  padding: 20rpx;
  box-sizing: border-box;
}

/* ---------- 3D Board Shell ---------- */
.board-frame {
  position: relative;
  transform: translateZ(0);
  padding: 16rpx;
  border-radius: 36rpx;
  background: linear-gradient(145deg, #2b3859 0%, #151e34 55%, #0c1222 100%);
  box-shadow:
    0 22px 50px rgba(0, 0, 0, 0.65),
    0 8px 0 #090e1c,
    0 10px 18px rgba(0, 0, 0, 0.5),
    inset 0 1.5px 1px rgba(255, 255, 255, 0.22),
    inset 0 -2px 4px rgba(0, 0, 0, 0.5);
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
  box-shadow:
    inset 0 2px 6px rgba(15, 23, 42, 0.35),
    0 0 0 1px rgba(255, 255, 255, 0.08);
}

.sq,
.base,
.center {
  position: absolute;
  box-sizing: border-box;
}

.sq {
  width: 6.6667%;
  height: 6.6667%;
  border: 0.5px solid rgba(15, 23, 42, 0.16);
  background: linear-gradient(155deg, #ffffff 0%, #e8edf5 100%);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.9), inset 0 -1px 2px rgba(15, 23, 42, 0.06);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #475569;
}

.sq.safe-tile {
  background: linear-gradient(155deg, #f8fafc 0%, #dbe4f0 100%);
  color: #64748b;
}

.sq.start-tile,
.sq.home-tile {
  border-color: rgba(255, 255, 255, 0.28);
  box-shadow:
    inset 0 1.5px 2px rgba(255, 255, 255, 0.4),
    inset 0 -2px 3px rgba(0, 0, 0, 0.2);
  color: #ffffff;
}

.tile-glyph {
  font-size: 24rpx;
  line-height: 1;
}

/* ---------- 3D Player Bases ---------- */
.base {
  width: 40%;
  height: 40%;
  border: 1px solid rgba(15, 23, 42, 0.22);
  box-shadow:
    inset 0 2px 4px rgba(255, 255, 255, 0.35),
    inset 0 -3px 8px rgba(0, 0, 0, 0.28);
  transition: box-shadow 0.3s ease, opacity 0.3s ease;
}

.base.inactive {
  opacity: 0.42;
}

.base.active {
  z-index: 1;
  box-shadow:
    inset 0 0 0 3px rgba(255, 255, 255, 0.92),
    inset 0 0 18px rgba(255, 255, 255, 0.45);
}

@keyframes basePulse {
  from {
    box-shadow:
      inset 0 0 0 2.5px rgba(255, 255, 255, 0.72),
      inset 0 0 12px rgba(255, 255, 255, 0.35);
  }
  to {
    box-shadow:
      inset 0 0 0 3.5px rgba(255, 255, 255, 0.98),
      inset 0 0 24px rgba(255, 255, 255, 0.65);
  }
}

.base-well {
  position: absolute;
  top: 14%;
  right: 12%;
  bottom: 20%;
  left: 12%;
  border-radius: 16%;
  background: linear-gradient(155deg, rgba(255, 255, 255, 0.95) 0%, rgba(235, 241, 249, 0.92) 100%);
  box-shadow:
    0 4px 10px rgba(0, 0, 0, 0.22),
    inset 0 2px 3px rgba(255, 255, 255, 0.9),
    inset 0 -2px 5px rgba(15, 23, 42, 0.12);
}

.spot {
  position: absolute;
  width: 23%;
  height: 23%;
  border-radius: 50%;
  border: 1.5px solid #94a3b8;
  background: radial-gradient(circle at 60% 65%, #ffffff 0%, #e2e8f0 70%, #cbd5e1 100%);
  box-shadow:
    inset 0 2px 4px rgba(15, 23, 42, 0.24),
    0 1px 0 rgba(255, 255, 255, 0.9);
  box-sizing: border-box;
}

.base-badge {
  position: absolute;
  left: 50%;
  bottom: 4.5%;
  transform: translateX(-50%);
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8rpx;
  padding: 4rpx 14rpx 4rpx 6rpx;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.66);
  border: 1px solid rgba(255, 255, 255, 0.25);
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.3);
}

.mini-ava {
  width: 28rpx;
  height: 28rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.mini-ava-img {
  width: 18rpx;
  height: 18rpx;
}

.base-badge-text {
  color: #ffffff;
  font-weight: 700;
  font-size: 20rpx;
  white-space: nowrap;
}

/* ---------- Center Prism ---------- */
.center {
  left: 40%;
  top: 40%;
  width: 20%;
  height: 20%;
  background: conic-gradient(
    from -45deg,
    #2563eb 0 90deg,
    #f59e0b 0 180deg,
    #10b981 0 270deg,
    #ef233c 0
  );
  box-shadow:
    inset 0 0 0 1.5px rgba(255, 255, 255, 0.65),
    inset 0 0 16px rgba(0, 0, 0, 0.35);
  display: flex;
  align-items: center;
  justify-content: center;
}

.center-crown {
  width: 44%;
  height: 44%;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, #ffffff 0%, #f1f5f9 55%, #cbd5e1 100%);
  box-shadow: 0 3px 8px rgba(0, 0, 0, 0.38), inset 0 1px 2px #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
}

.center-crown-img {
  width: 62%;
  height: 62%;
}

/* ---------- Sculpted 3D Tokens ---------- */
.token {
  position: absolute;
  transform: translate(-50%, -50%);
  transition: left 0.14s ease-out, top 0.14s ease-out, width 0.14s, height 0.14s;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: center;
}

.token.movable {
  z-index: 6;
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

.token.movable .token-body {
  animation: tokenFloat 0.55s ease-in-out infinite alternate;
}

.token-emblem {
  width: 58%;
  height: 58%;
}

.token-ripple {
  position: absolute;
  top: -26%;
  right: -26%;
  bottom: -26%;
  left: -26%;
  border-radius: 50%;
  border: 2px solid #ffffff;
  animation: tokenRipple 1.1s ease-out infinite;
  pointer-events: none;
}

@keyframes tokenFloat {
  from {
    transform: translateY(0) scale(1.03);
  }
  to {
    transform: translateY(-20%) scale(1.12);
  }
}

@keyframes tokenRipple {
  0% {
    transform: scale(0.85);
    opacity: 0.95;
  }
  100% {
    transform: scale(1.42);
    opacity: 0;
  }
}

/* ---------- Modern 3D Glass HUD Panel ---------- */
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
  box-shadow:
    0 14px 32px rgba(0, 0, 0, 0.45),
    0 4px 0 rgba(7, 11, 22, 0.9),
    inset 0 1px 0 rgba(255, 255, 255, 0.16);
  box-sizing: border-box;
  overflow: hidden;
  contain: layout style;
}

/* ---------- Refined 3D Dice (Never Flattens/Hides) ---------- */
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
  isolation: isolate;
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
  transition: opacity 0.25s ease;
  pointer-events: none;
}

.dice-btn.ready .dice-glow {
  opacity: 0.58;
  animation: diceAura 1.15s ease-in-out infinite alternate;
}

@keyframes diceAura {
  from {
    opacity: 0.36;
  }
  to {
    opacity: 0.72;
  }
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
  box-shadow: inset 0 2px 6px rgba(0, 0, 0, 0.45);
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
  transition: opacity 0.35s ease;
}

.dice-btn.rolling .dice-shadow {
  opacity: 0.35;
}

.dice-stage {
  position: relative;
  width: 44px;
  height: 44px;
  pointer-events: none;
}

.cube {
  position: relative;
  width: 44px;
  height: 44px;
  transform-style: preserve-3d;
  -webkit-transform-style: preserve-3d;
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

.core-y {
  transform: rotateY(90deg);
}

.core-x {
  transform: rotateX(90deg);
}

.face {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  background: linear-gradient(145deg, #ffffff 0%, #f4f7fc 60%, #dde4f0 100%);
  border: 1px solid #cbd5e1;
  border-radius: 9px;
  box-shadow:
    inset 0 2px 3px rgba(255, 255, 255, 0.95),
    inset 0 -2px 4px rgba(100, 116, 139, 0.28);
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  grid-template-rows: repeat(3, 1fr);
  padding: 6px;
  box-sizing: border-box;
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
}

.pip {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: radial-gradient(circle at 38% 35%, #334155 0%, #0f172a 75%);
  box-shadow:
    inset 0 1.5px 2px rgba(0, 0, 0, 0.75),
    0 1px 0 rgba(255, 255, 255, 0.9);
  align-self: center;
  justify-self: center;
}

.pip-one {
  width: 13px;
  height: 13px;
  background: radial-gradient(circle at 38% 35%, #fb7185 0%, #dc2626 70%, #991b1b 100%);
}

/* ---------- Turn Status ---------- */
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
  box-shadow:
    0 4px 12px rgba(0, 0, 0, 0.35),
    inset 0 1.5px 2px rgba(255, 255, 255, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
}

.turn-icon-img {
  width: 40rpx;
  height: 40rpx;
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
  box-shadow: 0 3px 0 rgba(7, 11, 22, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.15);
}

.ghost-icon {
  width: 30rpx;
  height: 30rpx;
}

.ghost-label {
  font-size: 24rpx;
  font-weight: 600;
  color: #f1f5f9;
}

/* ---------- Setup / Results Modal ---------- */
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
  box-shadow:
    0 26px 60px rgba(0, 0, 0, 0.65),
    0 6px 0 #080d1a,
    inset 0 1px 0 rgba(255, 255, 255, 0.2);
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

.results-box {
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 24rpx;
  padding: 18rpx 24rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6rpx;
}

.results-title {
  font-size: 30rpx;
  font-weight: 800;
  color: #ffffff;
}

.results-line {
  font-size: 26rpx;
  color: #e2e8f0;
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

.seat-icon {
  width: 62rpx;
  height: 62rpx;
  border-radius: 18rpx;
  border: 1.5px solid rgba(255, 255, 255, 0.45);
  box-shadow: 0 3px 8px rgba(0, 0, 0, 0.3), inset 0 1px 1.5px rgba(255, 255, 255, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.seat-icon-img {
  width: 34rpx;
  height: 34rpx;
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

.seat-caret {
  font-size: 22rpx;
  color: #94a3b8;
}

.start-btn {
  background: linear-gradient(180deg, #10b981 0%, #059669 100%);
  border-radius: 28rpx;
  padding: 24rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow:
    0 5px 0 #047857,
    0 10px 20px rgba(16, 185, 129, 0.35),
    inset 0 1px 0 rgba(255, 255, 255, 0.35);
}

.start-btn-text {
  color: #ffffff;
  font-size: 30rpx;
  font-weight: 700;
}
</style>
