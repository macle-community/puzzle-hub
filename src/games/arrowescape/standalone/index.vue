<template>
  <view class="game-wrap">
    <view class="hud">
      <text class="score-label">Level {{ view.state.level }}</text>
      <text class="level-label">Hearts: {{ hearts }}</text>
      <text class="level-label">Hints: {{ hints }}</text>
    </view>

    <view
      id="ae-main"
      class="ae-main"
      scroll-x
      scroll-y
      :scroll-left="scrollLeft"
      :scroll-top="scrollTop"
    >
      <view class="ae-board-wrap">
        <view class="ae-board" :style="boardStyle">
          <template v-if="guides">
            <template v-for="a in view.state.arrows" :key="`g-${a.id}`">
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
                leaving: !view.state.arrows[i]?.alive,
              }"
            >
              <view
                v-for="(seg, sIdx) in visibleSegments(view.state.arrows[i], look.offset)"
                :key="sIdx"
                class="ae-seg"
                :style="{
                  left: `${seg.x}px`,
                  top: `${seg.y}px`,
                  width: `${seg.w}px`,
                  height: `${seg.h}px`,
                }"
              />
              <text class="ae-head" :style="headStyle(view.state.arrows[i], look.offset)">
                {{ ARROW_GLYPHS[view.state.arrows[i].dir] }}
              </text>
              <view
                v-if="view.state.arrows[i].alive"
                v-for="(cell, cIdx) in view.state.arrows[i].cells"
                :key="`hit-${cIdx}`"
                class="ae-hit"
                :style="cellHitStyle(cell[0], cell[1])"
                :data-id="i"
                @tap="onArrowTap(i)"
              />
            </view>
          </template>
        </view>
      </view>
    </view>

    <view class="ae-footer">
      <button class="ae-btn" :disabled="!hints" @tap="showHint">💡 {{ hints }}</button>
      <button class="ae-btn" @tap="zoom = Math.max(100, zoom - 25)">−</button>
      <button class="ae-btn" @tap="zoom = Math.min(300, zoom + 25)">+</button>
      <button class="ae-btn" :class="{ on: guides }" @tap="guides = !guides"># Lines</button>
    </view>

    <view v-if="menu || hearts === 0 || (won && settled)" class="ae-modal">
      <view class="ae-card">
        <template v-if="hearts === 0">
          <text class="ae-modal-title">Out of hearts 💔</text>
          <button class="ae-btn" @tap="restart">Retry this level</button>
          <button class="ae-btn" @tap="loadLevel(level)">New layout</button>
        </template>
        <template v-else-if="won">
          <text class="ae-modal-title">Level cleared! 🎉</text>
          <button class="ae-btn" @tap="loadLevel(level + 1)">Next level</button>
        </template>
        <template v-else>
          <text class="ae-modal-title">Settings</text>
          <button class="ae-btn" @tap="menu = false">Resume</button>
          <button class="ae-btn" @tap="restart">Restart level</button>
          <button class="ae-btn" @tap="loadLevel(level - 1)">Previous level</button>
          <button class="ae-btn" @tap="loadLevel(level + 1)">Skip level</button>
          <button class="ae-btn" @tap="loadLevel(1)">Start from level 1</button>
        </template>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { createViewGuard } from "@/games/view-guard";
import { useArrowEscapeGame } from "../useArrowEscapeGame";
import { arrowescapeStore } from "./store";
import { UniHaptics } from "@/infrastructure/uniAdapters";
import {
  onMounted,
  onUnmounted,
  ref,
  computed,
} from "vue";
import {
  blockedAt,
  generate,
  removeArrow,
  reset,
  sizeForLevel,
  tipAt,
  type Arrow,
  type Puzzle,
  type Point,
} from "../engine";

const { t } = useI18n();

const composable = useArrowEscapeGame({
  persistence: arrowescapeStore as any,
  haptics: new UniHaptics(),
});

const view = createViewGuard(composable, {
  allowedStateKeys: ["state"],
  allowedActions: ["tapArrow", "restart", "loadLevel", "showHint", "save"],
});

const hearts = ref(3);
const hints = ref(3);
const level = ref(view.state.level);
const guides = ref(false);
const dark = ref(false);
const zoom = ref(100);
const menu = ref(false);
const scrollLeft = ref(0);
const scrollTop = ref(0);

// Initialize looks from engine state
const looks = ref(composable.state.arrows.map(() => ({
  offset: 0,
  busy: false,
  gone: false,
  bad: false,
  hint: false,
})));

// Keep looks synced with engine state
composable.events.on("*", () => {
  const currentArrows = view.state.arrows;
  if (looks.value.length !== currentArrows.length) {
    looks.value = currentArrows.map(() => ({
      offset: 0,
      busy: false,
      gone: false,
      bad: false,
      hint: false,
    }));
  }
});

let boardRect: { left: number; top: number; width: number } | null = null;

const unit = computed(() => {
  const { w, h } = view.state;
  const base = Math.min(
    (areaSize.value.w - 24) / (w + 1),
    (areaSize.value.h - 24) / (h + 1)
  );
  return Math.max(10, (base * zoom.value) / 100);
});

const boardStyle = computed(() => {
  const { w, h } = view.state;
  return {
    width: `${unit.value * (w + 1)}px`,
    height: `${unit.value * (h + 1)}px`,
  };
});

const areaSize = ref({ w: 340, h: 460 });
const won = computed(() => view.state.arrows.length > 0 && view.state.arrows.every((a) => !a.alive));
const settled = computed(() => true);

const ARROW_GLYPHS = ["▶", "▼", "◀", "▲"] as const;
const DIRS: readonly [number, number][] = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];

const visibleSegments = (a: Arrow, offset: number) => {
  const segs: Array<{ x: number; y: number; w: number; h: number }> = [];
  const u = unit.value;
  const thick = Math.max(2, u * 0.2);
  const tailToHead = [...a.cells].reverse();
  const len = a.cells.length - 1;
  const startS = Math.max(0, offset);
  const endS = offset + len;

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

  if (offset > 0.001) {
    const [hx, hy] = a.cells[0];
    const [tx, ty] = tipAt(a, offset);
    pushClipped(hx, hy, tx, ty, len, offset);
  }

  return segs;
};

const guideStyle = (a: Arrow) => {
  const u = unit.value;
  const [x1, y1] = a.cells[0];
  const [x2, y2] = tipAt(a, view.state.w + view.state.h);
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
};

const headStyle = (a: Arrow, offset: number) => {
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
};

const cellHitStyle = (x: number, y: number) => {
  const u = unit.value;
  const pad = u * 0.48;
  return {
    left: `${(x + 1) * u - pad}px`,
    top: `${(y + 1) * u - pad}px`,
    width: `${pad * 2}px`,
    height: `${pad * 2}px`,
  };
};

const measureBoard = () => {
  // #ifdef MP-WEIXIN
  uni.createSelectorQuery()
    .select(".ae-main")
    .boundingClientRect((rect) => {
      if (rect && !Array.isArray(rect) && rect.width && rect.height) {
        areaSize.value = { w: rect.width, h: rect.height };
      }
    })
    .exec();
  // #endif
};

onMounted(() => {
  measureBoard();
});

const onArrowTap = (id: number) => {
  view.actions.tapArrow(id);
  // Sync looks after tap
  looks.value = view.state.arrows.map((_, i) => ({
    offset: looks.value[i]?.offset ?? 0,
    busy: looks.value[i]?.busy ?? false,
    gone: !view.state.arrows[i]?.alive,
    bad: looks.value[i]?.bad ?? false,
    hint: looks.value[i]?.hint ?? false,
  }));
};

const showHint = () => {
  view.actions.showHint();
  // Mark hinted arrows
  looks.value = looks.value.map((l, i) => ({
    ...l,
    hint: view.state.arrows[i]?.alive && blockedAt(view.state, view.state.arrows[i]) < 0,
  }));
};

const restart = () => {
  view.actions.restart();
  looks.value = view.state.arrows.map(() => ({
    offset: 0,
    busy: false,
    gone: false,
    bad: false,
    hint: false,
  }));
  hearts.value = 3;
  hints.value = 3;
};

const loadLevel = (n: number) => {
  level.value = Math.max(1, n);
  view.actions.loadLevel(n);
  zoom.value = 100;
  looks.value = view.state.arrows.map(() => ({
    offset: 0,
    busy: false,
    gone: false,
    bad: false,
    hint: false,
  }));
};

const onZoomChange = (e: { detail?: { value?: number } }) => {
  const val = Number(e?.detail?.value);
  if (Number.isFinite(val)) zoom.value = val;
};

onUnmounted(() => {
  view.actions.save();
});
</script>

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
