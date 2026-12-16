<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";
import {
  blockedAt,
  generate,
  removeArrow,
  reset,
  sizeForLevel,
  tipAt,
  type Arrow,
  type Puzzle,
} from "./engine";
import { hapticCooldown } from "@/utils/perf";

interface Look {
  offset: number;
  busy: boolean;
  gone: boolean;
  bad: boolean;
  hint: boolean;
}

interface Segment {
  x: number;
  y: number;
  w: number;
  h: number;
}

const DIRS: readonly [number, number][] = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];

const ARROW_GLYPHS = ["▶", "▼", "◀", "▲"] as const;

const level = ref(62);
const puzzle = ref<Puzzle>({ w: 1, h: 1, grid: [], arrows: [] });
const looks = ref<Look[]>([]);
const hearts = ref(3);
const hints = ref(3);
const guides = ref(false);
const dark = ref(false);
const zoom = ref(100);
const menu = ref(false);
const areaSize = ref({ w: 340, h: 460 });
const scrollLeft = ref(0);
const scrollTop = ref(0);

let game = 0;
const timers: ReturnType<typeof setTimeout>[] = [];

function clearTimers(): void {
  while (timers.length) {
    const t = timers.pop();
    if (t !== undefined) clearTimeout(t);
  }
}

const won = computed(
  () => puzzle.value.arrows.length > 0 && puzzle.value.arrows.every((a) => !a.alive)
);
const settled = computed(() =>
  looks.value.every((l, i) => puzzle.value.arrows[i]?.alive || l.gone)
);

const unit = computed(() => {
  const { w, h } = puzzle.value;
  const base = Math.min(
    (areaSize.value.w - 24) / (w + 1),
    (areaSize.value.h - 24) / (h + 1)
  );
  return Math.max(10, (base * zoom.value) / 100);
});

const boardStyle = computed(() => {
  const { w, h } = puzzle.value;
  return {
    width: `${unit.value * (w + 1)}px`,
    height: `${unit.value * (h + 1)}px`,
  };
});

function visibleSegments(a: Arrow, offset: number): Segment[] {
  const segs: Segment[] = [];
  const u = unit.value;
  const thick = Math.max(2, u * 0.2);
  const tailToHead = [...a.cells].reverse();
  const len = a.cells.length - 1;
  const startS = Math.max(0, offset);
  const endS = offset + len;

  // Existing bent body segments (each unit length 1, arc-length [i, i + 1])
  const pushClipped = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    s0: number,
    segLen: number
  ) => {
    const lo = Math.max(s0, startS);
    const hi = Math.min(s0 + segLen, endS);
    if (hi <= lo + 0.001) return;
    const t0 = (lo - s0) / segLen;
    const t1 = (hi - s0) / segLen;
    const ax = x1 + (x2 - x1) * t0;
    const ay = y1 + (y2 - y1) * t0;
    const bx = x1 + (x2 - x1) * t1;
    const by = y1 + (y2 - y1) * t1;
    const minX = Math.min(ax, bx) + 1;
    const minY = Math.min(ay, by) + 1;
    const w = Math.abs(bx - ax) * u + thick;
    const h = Math.abs(by - ay) * u + thick;
    segs.push({
      x: minX * u - thick / 2,
      y: minY * u - thick / 2,
      w,
      h,
    });
  };

  for (let i = 0; i < tailToHead.length - 1; i++) {
    const [x1, y1] = tailToHead[i];
    const [x2, y2] = tailToHead[i + 1];
    pushClipped(x1, y1, x2, y2, i, 1);
  }

  // Forward ray extension from head [0, offset]
  if (offset > 0.001) {
    const [hx, hy] = a.cells[0];
    const [tx, ty] = tipAt(a, offset);
    pushClipped(hx, hy, tx, ty, len, offset);
  }

  return segs;
}

function guideStyle(a: Arrow): Record<string, string> {
  const u = unit.value;
  const [x1, y1] = a.cells[0];
  const [x2, y2] = tipAt(a, puzzle.value.w + puzzle.value.h);
  const [dx, dy] = DIRS[a.dir];
  const len = Math.hypot(x2 - x1, y2 - y1) * u;
  const cx = (Math.min(x1, x2) + 1) * u;
  const cy = (Math.min(y1, y2) + 1) * u;
  if (dx !== 0) {
    return {
      left: `${cx}px`,
      top: `${(y1 + 1) * u}px`,
      width: `${len}px`,
      height: "1px",
    };
  }
  return {
    left: `${(x1 + 1) * u}px`,
    top: `${cy}px`,
    width: "1px",
    height: `${Math.abs(dy) * len}px`,
  };
}

function headStyle(a: Arrow, offset: number): Record<string, string> {
  const u = unit.value;
  const [hx, hy] = tipAt(a, offset);
  const [dx, dy] = DIRS[a.dir];
  const size = Math.max(10, u * 0.72);
  return {
    left: `${(hx + 1 + dx * 0.22) * u - size / 2}px`,
    top: `${(hy + 1 + dy * 0.22) * u - size / 2}px`,
    width: `${size}px`,
    height: `${size}px`,
    fontSize: `${size * 0.85}px`,
    lineHeight: `${size}px`,
  };
}

function cellHitStyle(x: number, y: number): Record<string, string> {
  const u = unit.value;
  const pad = u * 0.48;
  return {
    left: `${(x + 1) * u - pad}px`,
    top: `${(y + 1) * u - pad}px`,
    width: `${pad * 2}px`,
    height: `${pad * 2}px`,
  };
}

function animateOffset(ms: number, frame: (t: number) => void, done: () => void): void {
  const id = game;
  const start = Date.now();
  const step = () => {
    if (id !== game) return;
    const t = Math.min(1, Math.max(0, (Date.now() - start) / ms));
    frame(t);
    if (t < 1) {
      timers.push(setTimeout(step, 24));
    } else {
      done();
    }
  };
  step();
}

function measureArea(): void {
  try {
    const sys = uni.getSystemInfoSync();
    areaSize.value = {
      w: sys.windowWidth || 340,
      h: Math.max(240, (sys.windowHeight || 640) - 140),
    };
  } catch {}
  try {
    uni
      .createSelectorQuery()
      .select(".ae-main")
      .boundingClientRect((rect) => {
        if (rect && !Array.isArray(rect) && rect.width && rect.height) {
          areaSize.value = { w: rect.width, h: rect.height };
        }
      })
      .exec();
  } catch {}
}

function restart(): void {
  game++;
  clearTimers();
  reset(puzzle.value);
  looks.value = puzzle.value.arrows.map(() => ({
    offset: 0,
    busy: false,
    gone: false,
    bad: false,
    hint: false,
  }));
  hearts.value = 3;
  hints.value = 3;
  menu.value = false;
}

function load(n: number): void {
  level.value = Math.max(1, n);
  try {
    uni.setStorageSync("arrow-level", String(level.value));
  } catch {}
  const { w, h } = sizeForLevel(level.value);
  puzzle.value = generate(w, h);
  zoom.value = 100;
  restart();
}

function tapArrow(a: Arrow): void {
  const look = looks.value[a.id];
  if (!look || !a.alive || look.busy || hearts.value <= 0) return;
  const stop = blockedAt(puzzle.value, a);
  look.busy = true;
  look.hint = false;

  if (stop < 0) {
    removeArrow(puzzle.value, a);
    look.bad = false;
    const distance = a.ray.length + a.cells.length + 2;
    animateOffset(
      180 + distance * 18,
      (t) => {
        look.offset = distance * t * t;
      },
      () => {
        look.gone = true;
      }
    );
    return;
  }

  hearts.value--;
  look.bad = true;
  hapticCooldown(true, 150);
  animateOffset(
    320,
    (t) => {
      look.offset = (stop + 0.4) * Math.sin(Math.PI * t);
    },
    () => {
      look.offset = 0;
      look.busy = false;
    }
  );
}

function onArrowTap(e: { currentTarget?: { dataset?: { id?: unknown } } }): void {
  const id = Number(e?.currentTarget?.dataset?.id);
  if (!Number.isFinite(id)) return;
  const arrow = puzzle.value.arrows[id];
  if (arrow) tapArrow(arrow);
}

function showHint(): void {
  if (!hints.value || looks.value.some((l, i) => l.hint && puzzle.value.arrows[i]?.alive)) {
    return;
  }
  const a = puzzle.value.arrows.find((item) => item.alive && blockedAt(puzzle.value, item) < 0);
  if (!a) return;
  hints.value--;
  looks.value[a.id].hint = true;

  const [hx, hy] = a.cells[0];
  const u = unit.value;
  scrollLeft.value = Math.max(0, (hx + 1) * u - areaSize.value.w / 2);
  scrollTop.value = Math.max(0, (hy + 1) * u - areaSize.value.h / 2);
}

function onZoomChange(e: { detail?: { value?: number } }): void {
  const val = Number(e?.detail?.value);
  if (Number.isFinite(val)) zoom.value = val;
}

onMounted(() => {
  measureArea();
  let saved = 62;
  try {
    saved = Number(uni.getStorageSync("arrow-level")) || 62;
  } catch {}
  load(saved);
  timers.push(setTimeout(measureArea, 120));
});

onUnmounted(() => {
  game++;
  clearTimers();
});
</script>

<template>
  <view class="ae-game" :class="{ dark }">
    <view class="ae-header">
      <view class="ae-header-actions">
        <button class="ae-btn" @tap="menu = true">⚙️</button>
        <button class="ae-btn" @tap="dark = !dark">🌙</button>
      </view>
      <view class="ae-title">
        <text>Level {{ level }}</text>
        <text class="ae-hearts">{{ "♥".repeat(hearts) + "♡".repeat(3 - hearts) }}</text>
      </view>
      <view />
    </view>

    <scroll-view
      class="ae-main"
      scroll-x
      scroll-y
      :scroll-left="scrollLeft"
      :scroll-top="scrollTop"
    >
      <view class="ae-board-wrap">
        <view class="ae-board" :style="boardStyle">
          <template v-if="guides">
            <template v-for="a in puzzle.arrows" :key="`g-${a.id}`">
              <view v-if="a.alive" class="ae-guide" :style="guideStyle(a)" />
            </template>
          </template>

          <template v-for="(look, i) in looks" :key="`a-${i}`">
            <view
              v-if="!look.gone"
              class="ae-arrow"
              :class="{
                bad: look.bad,
                hint: look.hint,
                leaving: !puzzle.arrows[i].alive,
              }"
            >
              <view
                v-for="(seg, sIdx) in visibleSegments(puzzle.arrows[i], look.offset)"
                :key="sIdx"
                class="ae-seg"
                :style="{
                  left: `${seg.x}px`,
                  top: `${seg.y}px`,
                  width: `${seg.w}px`,
                  height: `${seg.h}px`,
                }"
              />
              <text class="ae-head" :style="headStyle(puzzle.arrows[i], look.offset)">
                {{ ARROW_GLYPHS[puzzle.arrows[i].dir] }}
              </text>
              <view
                v-if="puzzle.arrows[i].alive"
                v-for="(cell, cIdx) in puzzle.arrows[i].cells"
                :key="`hit-${cIdx}`"
                class="ae-hit"
                :style="cellHitStyle(cell[0], cell[1])"
                :data-id="i"
                @tap="onArrowTap"
              />
            </view>
          </template>
        </view>
      </view>
    </scroll-view>

    <view class="ae-footer">
      <button class="ae-btn" :disabled="!hints" @tap="showHint">💡 {{ hints }}</button>
      <button class="ae-btn" @tap="zoom = Math.max(100, zoom - 25)">−</button>
      <slider
        class="ae-slider"
        :value="zoom"
        :min="100"
        :max="300"
        :step="25"
        @change="onZoomChange"
        @changing="onZoomChange"
      />
      <button class="ae-btn" @tap="zoom = Math.min(300, zoom + 25)">+</button>
      <button class="ae-btn" :class="{ on: guides }" @tap="guides = !guides"># Lines</button>
    </view>

    <view v-if="menu || hearts === 0 || (won && settled)" class="ae-modal">
      <view class="ae-card">
        <template v-if="hearts === 0">
          <text class="ae-modal-title">Out of hearts 💔</text>
          <button class="ae-btn" @tap="restart">Retry this level</button>
          <button class="ae-btn" @tap="load(level)">New layout</button>
        </template>
        <template v-else-if="won">
          <text class="ae-modal-title">Level cleared! 🎉</text>
          <button class="ae-btn" @tap="load(level + 1)">Next level</button>
        </template>
        <template v-else>
          <text class="ae-modal-title">Settings</text>
          <button class="ae-btn" @tap="menu = false">Resume</button>
          <button class="ae-btn" @tap="restart">Restart level</button>
          <button class="ae-btn" @tap="load(level - 1)">Previous level</button>
          <button class="ae-btn" @tap="load(level + 1)">Skip level</button>
          <button class="ae-btn" @tap="load(1)">Start from level 1</button>
        </template>
      </view>
    </view>
  </view>
</template>

<style scoped>
.ae-game {
  --bar: #bccbf5;
  --bg: #eef0f9;
  --ink: #14163a;
  --btn: #ffffff;
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: var(--bg);
  color: var(--ink);
  user-select: none;
}

.ae-game.dark {
  --bar: #252c4d;
  --bg: #12142a;
  --ink: #dfe3ff;
  --btn: #353d66;
}

.ae-header,
.ae-footer {
  background: var(--bar);
  padding: 10px 14px;
  display: flex;
  align-items: center;
  gap: 10px;
}

.ae-header {
  justify-content: space-between;
}

.ae-header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.ae-title {
  display: flex;
  flex-direction: column;
  align-items: center;
  font-size: 20px;
  font-weight: 700;
}

.ae-hearts {
  color: #f86358;
  font-size: 22px;
  letter-spacing: 3px;
}

.ae-btn {
  color: var(--ink);
  background: var(--btn);
  border: 0;
  border-radius: 12px;
  min-width: 44px;
  height: 44px;
  line-height: 44px;
  padding: 0 12px;
  font-size: 16px;
}

.ae-btn[disabled] {
  opacity: 0.45;
}

.ae-btn.on {
  background: #2fbf68;
  color: #ffffff;
}

.ae-main {
  flex: 1;
  min-height: 0;
  width: 100%;
}

.ae-board-wrap {
  min-width: 100%;
  min-height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 12px;
  box-sizing: border-box;
}

.ae-board {
  position: relative;
  overflow: hidden;
  flex: none;
}

.ae-slider {
  flex: 1;
  min-width: 0;
  margin: 0 4px;
}

.ae-arrow {
  position: absolute;
  inset: 0;
  color: var(--ink);
  pointer-events: none;
}

.ae-seg {
  position: absolute;
  background-color: currentColor;
  border-radius: 999px;
}

.ae-head {
  position: absolute;
  text-align: center;
  color: currentColor;
  font-weight: 700;
}

.ae-hit {
  position: absolute;
  pointer-events: auto;
}

.ae-arrow.bad {
  color: #f86358;
}

.ae-arrow.hint {
  color: #2fbf68;
  animation: pulse 0.6s infinite alternate;
}

.ae-guide {
  position: absolute;
  background-color: #7a86a8;
  opacity: 0.45;
  pointer-events: none;
}

.ae-modal {
  position: fixed;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.5);
  z-index: 20;
}

.ae-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 280px;
  padding: 24px;
  border-radius: 20px;
  background: var(--bg);
  text-align: center;
}

.ae-modal-title {
  font-size: 20px;
  font-weight: 700;
  margin-bottom: 4px;
}

@keyframes pulse {
  to {
    opacity: 0.35;
  }
}
</style>
