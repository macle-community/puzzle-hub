<template>
  <view class="ff-wrap">
    <view class="status-pill">
      <text v-if="activeColor" class="status-text">
        Selected: {{ COLOR_NAMES[activeColor] || activeColor }} · Tap adjacent cells
      </text>
      <text v-else class="status-text">
        {{ connectedCount }}/{{ totalPairs }} Pairs · Tap or drag from a dot
      </text>
    </view>

    <view
  id="ff-board"
  class="board"
  @touchstart="onTouchStart"
  @touchmove="onTouchMove"
  @touchend="onTouchEnd"
  @touchcancel="onTouchEnd"
>
      <view
        v-for="(row, rIdx) in boardCells"
        :key="`${state.size}-${rIdx}`"
        class="grid-row"
      >
        <view
          v-for="(cell, cIdx) in row"
          :key="`${state.size}-${rIdx}-${cIdx}`"
          class="cell"
          :class="cell.tintClass"
          :data-row="cell.row"
          :data-col="cell.col"
          @tap="onBoardCellTap"
        >
          <view
            v-if="cell.pipeColor && cell.hasUp"
            class="pipe-seg pipe-up"
            :class="`pipe-${cell.pipeColor}`"
          />
          <view
            v-if="cell.pipeColor && cell.hasDown"
            class="pipe-seg pipe-down"
            :class="`pipe-${cell.pipeColor}`"
          />
          <view
            v-if="cell.pipeColor && cell.hasLeft"
            class="pipe-seg pipe-left"
            :class="`pipe-${cell.pipeColor}`"
          />
          <view
            v-if="cell.pipeColor && cell.hasRight"
            class="pipe-seg pipe-right"
            :class="`pipe-${cell.pipeColor}`"
          />
          <view
            v-if="cell.pipeColor"
            class="pipe-seg pipe-joint"
            :class="`pipe-${cell.pipeColor}`"
          />
          <view
            v-if="cell.endpointColor"
            class="node-dot"
            :class="[
              `dot-${cell.endpointColor}`,
              { selectedNode: cell.isSelected },
            ]"
          />
        </view>
      </view>
    </view>

    <GameControls
      :show-undo="false"
      :hint-label="t('games.flowfree.hint')"
      @hint="useHint"
      @restart="restartLevel"
    />

    <view v-if="state.solved" class="victory-card">
      <text class="victory-text">🎉 {{ t("common.victory") }}</text>
      <button class="next-btn" @tap="nextLevel">{{ t("common.nextLevel") }}</button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, getCurrentInstance, onMounted, shallowRef } from "vue";
import { useI18n } from "vue-i18n";
import { POWERUP_COSTS } from "@/constants/catalog";
import { useProgressStore } from "@/stores/progressStore";
import { useWalletStore } from "@/stores/walletStore";
import { useUserStore } from "@/stores/userStore";
import { hapticCooldown } from "@/utils/perf";
import type { GameHudUpdate } from "@/types/game";
import GameControls from "@/components/common/GameControls.vue";
import {
  applyFlowHint,
  createFlowLevel,
  extendFlowPath,
  isPairConnected,
  startFlowPath,
  type FlowFreeState,
  type Point,
} from "./engine";

const COLOR_NAMES: Record<string, string> = {
  R: "🔴 Red",
  B: "🔵 Blue",
  G: "🟢 Green",
  Y: "🟡 Yellow",
  P: "🟣 Purple",
};

const emit = defineEmits<{
  (e: "hud-update", payload: GameHudUpdate): void;
  (e: "need-coins"): void;
  (e: "daily-complete"): void;
}>();

const { t } = useI18n();
const progressStore = useProgressStore();
const walletStore = useWalletStore();
const userStore = useUserStore();

const state = shallowRef<FlowFreeState>(createFlowLevel(1));
const activeColor = ref<string | null>(null);
const instance = getCurrentInstance();
let boardRect: { left: number; top: number; width: number; height: number } | null = null;
let dragMoved = false;
let lastDragEndAt = 0;
let pointerStartPoint: { x: number; y: number } | null = null;
let dragStarted = false;

function measureBoard(): void {
  const query = uni.createSelectorQuery().in(instance?.proxy);

  query
    .select("#ff-board")
    .boundingClientRect((rect) => {
      if (!rect || Array.isArray(rect) || !rect.width || !rect.height) {
        console.warn("[FlowFree] Board measurement failed");
        return;
      }

      boardRect = {
        left: rect.left ?? 0,
        top: rect.top ?? 0,
        width: rect.width,
        height: rect.height,
      };

      console.log("[FlowFree] Board measured:", boardRect);
    })
    .exec();
}

const boardCells = computed(() => {
  const size = state.value.size;
  return Array.from({ length: size }, (_, r) =>
    Array.from({ length: size }, (_, c) => {
      const conn = pipeConnectionsAt(r, c);
      const epColor = endpointColor(r, c);
      return {
        row: r,
        col: c,
        pipeColor: conn.color,
        hasUp: conn.up,
        hasDown: conn.down,
        hasLeft: conn.left,
        hasRight: conn.right,
        endpointColor: epColor,
        isSelected: Boolean(epColor && activeColor.value === epColor),
        tintClass: conn.color ? `tint-${conn.color}` : "",
      };
    })
  );
});

const totalPairs = computed(() => Object.keys(state.value.endpoints).length);
const connectedCount = computed(
  () =>
    Object.keys(state.value.endpoints).filter((c) =>
      isPairConnected(state.value, c)
    ).length
);

function syncHud(): void {
  const score = (state.value.level - 1) * 100 + (state.value.solved ? 100 : 0);
  emit("hud-update", { score, level: state.value.level });
}

function syncHudAndSave(): void {
  syncHud();
  progressStore.saveGameState("flowfree", state.value, scoreForLevel(), state.value.level);
}

function scoreForLevel(): number {
  return (state.value.level - 1) * 100 + (state.value.solved ? 100 : 0);
}

onMounted(() => {
  const saved = progressStore.getRecord("flowfree").savedState as FlowFreeState | null;
  if (saved?.size && saved?.endpoints) {
    state.value = saved;
  }
  syncHudAndSave();
  setTimeout(measureBoard, 150);
});

onUnmounted(() => {
  progressStore.flushPersist();
});

function coordFromPoint(clientX: number, clientY: number): Point | null {
  if (!boardRect) return null;
  const cellW = boardRect.width / state.value.size;
  const cellH = boardRect.height / state.value.size;
  const col = Math.floor((clientX - boardRect.left) / cellW);
  const row = Math.floor((clientY - boardRect.top) / cellH);
  if (row < 0 || row >= state.value.size || col < 0 || col >= state.value.size) {
    return null;
  }
  return { row, col };
}

function pointFromTouch(e: TouchEvent): { x: number; y: number } | null {
  const touch = e.touches?.[0] || e.changedTouches?.[0];
  if (!touch) return null;
  return { x: touch.clientX, y: touch.clientY };
}

function handlePointerStart(pt: { x: number; y: number } | null): void {
  if (!pt || state.value.solved) return;
  dragMoved = false;
  dragStarted = false;
  pointerStartPoint = pt;
}

function handlePointerMove(pt: { x: number; y: number } | null): void {
  if (!pt || state.value.solved) return;
  if (!dragStarted && pointerStartPoint) {
    const dx = pt.x - pointerStartPoint.x;
    const dy = pt.y - pointerStartPoint.y;
    if (Math.abs(dx) + Math.abs(dy) < 8) return;
    dragStarted = true;
    const startCell = coordFromPoint(pointerStartPoint.x, pointerStartPoint.y);
    if (startCell) {
      const res = startFlowPath(state.value, startCell);
      if (res.activeColor) {
        state.value = res.state;
        activeColor.value = res.activeColor;
      }
    }
  }
  if (!activeColor.value) return;
  const cell = coordFromPoint(pt.x, pt.y);
  if (!cell) return;
  if (stepAlongLine(activeColor.value, cell)) {
    dragMoved = true;
    if (isPairConnected(state.value, activeColor.value)) {
      activeColor.value = null;
    }
    if (state.value.solved) {
      hapticCooldown(userStore.hapticEnabled);
      syncHud();
      emit("daily-complete");
    }
  }
}

function handlePointerEnd(): void {
  const didStartOrMove = dragStarted || dragMoved;
  pointerStartPoint = null;
  dragStarted = false;
  if (didStartOrMove) {
    lastDragEndAt = Date.now();
    dragMoved = false;
    if (activeColor.value && isPairConnected(state.value, activeColor.value)) {
      activeColor.value = null;
    }
    syncHud();
  }
}

function onTouchStart(e: TouchEvent): void {
  const touch = e.touches?.[0];
  if (!touch) return;

  if (!boardRect) {
    measureBoard();
  }

  handlePointerStart({
    x: touch.clientX,
    y: touch.clientY,
  });
}

function onTouchMove(e: TouchEvent): void {
  const touch = e.touches?.[0];
  if (!touch) return;

  handlePointerMove({
    x: touch.clientX,
    y: touch.clientY,
  });
}

function onTouchEnd(): void {
  handlePointerEnd();
}
function stepAlongLine(color: string, target: Point): boolean {
  const path = state.value.paths[color] || [];
  if (path.length === 0) return false;
  const head = path[path.length - 1];
  const dr = target.row - head.row;
  const dc = target.col - head.col;

  // Single orthogonal step or retrace
  if (Math.abs(dr) + Math.abs(dc) <= 1 || path.some((p) => p.row === target.row && p.col === target.col)) {
    const next = extendFlowPath(state.value, color, target);
    if (next !== state.value) {
      state.value = next;
      return true;
    }
    return false;
  }

  // Straight-line multi-cell step in same row or column
  if (dr !== 0 && dc !== 0) return false;
  const stepR = Math.sign(dr);
  const stepC = Math.sign(dc);
  let cur = state.value;
  let r = head.row + stepR;
  let c = head.col + stepC;
  let moved = false;

  while (r !== target.row + stepR || c !== target.col + stepC) {
    const next = extendFlowPath(cur, color, { row: r, col: c });
    if (next === cur) break;
    cur = next;
    moved = true;
    r += stepR;
    c += stepC;
  }

  if (moved) {
    state.value = cur;
  }
  return moved;
}

function onBoardCellTap(e: { currentTarget?: { dataset?: { row?: unknown; col?: unknown } } }): void {
  const row = Number(e?.currentTarget?.dataset?.row);
  const col = Number(e?.currentTarget?.dataset?.col);
  if (!Number.isFinite(row) || !Number.isFinite(col)) return;
  onCellTap(row, col);
}

function onCellTap(row: number, col: number): void {
  if (state.value.solved || Date.now() - lastDragEndAt < 300) {
    return;
  }
  const pt = { row, col };

  if (activeColor.value) {
    if (stepAlongLine(activeColor.value, pt)) {
      if (isPairConnected(state.value, activeColor.value)) {
        activeColor.value = null;
      }
      if (state.value.solved) {
        hapticCooldown(userStore.hapticEnabled);
        emit("daily-complete");
      }
      syncHud();
      return;
    }

    // Do not wipe an in-progress path when tapping its own endpoint (e.g., unreachable diagonal)
    // or an unreachable empty cell.
    const tappedEp = endpointColor(row, col);
    if (tappedEp === activeColor.value) {
      if ((state.value.paths[activeColor.value] || []).length <= 1) {
        activeColor.value = null;
      }
      return;
    }
    if (!tappedEp && !pipeConnectionsAt(row, col).color) {
      return;
    }
  }

  const res = startFlowPath(state.value, pt);
  state.value = res.state;
  activeColor.value = res.activeColor;
  syncHud();
}

function endpointColor(row: number, col: number): string | null {
  for (const [color, ends] of Object.entries(state.value.endpoints)) {
    if (
      (ends[0].row === row && ends[0].col === col) ||
      (ends[1].row === row && ends[1].col === col)
    ) {
      return color;
    }
  }
  return null;
}

function pipeConnectionsAt(
  row: number,
  col: number
): { color: string | null; up: boolean; down: boolean; left: boolean; right: boolean } {
  for (const [color, path] of Object.entries(state.value.paths)) {
    const idx = path.findIndex((p) => p.row === row && p.col === col);
    if (idx !== -1) {
      const neighbors = [path[idx - 1], path[idx + 1]].filter(Boolean) as Point[];
      return {
        color,
        up: neighbors.some((n) => n.row === row - 1 && n.col === col),
        down: neighbors.some((n) => n.row === row + 1 && n.col === col),
        left: neighbors.some((n) => n.row === row && n.col === col - 1),
        right: neighbors.some((n) => n.row === row && n.col === col + 1),
      };
    }
  }
  return { color: null, up: false, down: false, left: false, right: false };
}

function useHint(): void {
  if (state.value.solved) return;
  if (!walletStore.spendCoin(POWERUP_COSTS.FLOWFREE_HINT, "HINT_FLOWFREE")) {
    emit("need-coins");
    return;
  }
  const res = applyFlowHint(state.value);
  if (res.applied) {
    state.value = res.state;
    hapticCooldown(userStore.hapticEnabled);
    syncHud();
    if (state.value.solved) {
      emit("daily-complete");
    }
  }
}

function restartLevel(): void {
  activeColor.value = null;
  state.value = createFlowLevel(state.value.level);
  syncHudAndSave();
  setTimeout(measureBoard, 150);
}

function nextLevel(): void {
  activeColor.value = null;
  state.value = createFlowLevel(state.value.level + 1);
  syncHudAndSave();
  setTimeout(measureBoard, 150);
}
</script>

<style scoped>
.ff-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16rpx;
  width: 100%;
}

.status-pill {
  background: #ffffff;
  border: 2rpx solid #e2e8f0;
  padding: 8rpx 24rpx;
  border-radius: 999rpx;
}

.status-text {
  font-size: 24rpx;
  font-weight: 700;
  color: #18181b;
}

.board {
  width: 640rpx;
  height: 640rpx;
  background: #ffffff;
  border: 2rpx solid #cbd5e1;
  border-radius: 22rpx;
  padding: 8rpx;
  display: flex;
  flex-direction: column;
  gap: 0;
  overflow: hidden;
}

.grid-row {
  flex: 1;
  display: flex;
  gap: 0;
}

.cell {
  flex: 1;
  background-color: #f8fafc;
  border: 1rpx solid #e2e8f0;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
}

.tint-R { background-color: rgba(239, 68, 68, 0.14); }
.tint-B { background-color: rgba(59, 130, 246, 0.14); }
.tint-G { background-color: rgba(16, 185, 129, 0.14); }
.tint-Y { background-color: rgba(245, 158, 11, 0.14); }
.tint-P { background-color: rgba(139, 92, 246, 0.14); }

.pipe-seg {
  position: absolute;
  z-index: 1;
}

.pipe-joint {
  left: 36%;
  top: 36%;
  width: 28%;
  height: 28%;
  border-radius: 999rpx;
}

.pipe-up {
  left: 36%;
  top: -2rpx;
  width: 28%;
  height: 54%;
}

.pipe-down {
  left: 36%;
  bottom: -2rpx;
  width: 28%;
  height: 54%;
}

.pipe-left {
  top: 36%;
  left: -2rpx;
  width: 54%;
  height: 28%;
}

.pipe-right {
  top: 36%;
  right: -2rpx;
  width: 54%;
  height: 28%;
}

.pipe-R { background-color: #ef4444; box-shadow: 0 0 10rpx rgba(239, 68, 68, 0.55); }
.pipe-B { background-color: #3b82f6; box-shadow: 0 0 10rpx rgba(59, 130, 246, 0.55); }
.pipe-G { background-color: #10b981; box-shadow: 0 0 10rpx rgba(16, 185, 129, 0.55); }
.pipe-Y { background-color: #f59e0b; box-shadow: 0 0 10rpx rgba(245, 158, 11, 0.55); }
.pipe-P { background-color: #8b5cf6; box-shadow: 0 0 10rpx rgba(139, 92, 246, 0.55); }

.dot-R { background-color: #ef4444; box-shadow: 0 4rpx 12rpx rgba(239, 68, 68, 0.45); }
.dot-B { background-color: #3b82f6; box-shadow: 0 4rpx 12rpx rgba(59, 130, 246, 0.45); }
.dot-G { background-color: #10b981; box-shadow: 0 4rpx 12rpx rgba(16, 185, 129, 0.45); }
.dot-Y { background-color: #f59e0b; box-shadow: 0 4rpx 12rpx rgba(245, 158, 11, 0.45); }
.dot-P { background-color: #8b5cf6; box-shadow: 0 4rpx 12rpx rgba(139, 92, 246, 0.45); }

.node-dot {
  width: 72%;
  height: 72%;
  border-radius: 999rpx;
  border: 4rpx solid rgba(255, 255, 255, 0.92);
  box-sizing: border-box;
  z-index: 3;
  transition: transform 120ms ease;
}

.node-dot.selectedNode {
  transform: scale(1.12);
  border: 5rpx solid #18181b;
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
