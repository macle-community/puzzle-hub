<template>
  <view class="l22-wrap">
    <view v-if="chain.length >= 2" class="preview-pill">
      <text class="preview-text">⚡ {{ previewSum }}</text>
    </view>

    <view
      id="l22-board"
      class="board"
      @touchstart="onTouchStart"
      @touchmove="onTouchMove"
      @touchend="onTouchEnd"
    >
      <view v-for="(row, rIdx) in state.grid" :key="rIdx" class="grid-row">
        <view
          v-for="(val, cIdx) in row"
          :key="cIdx"
          class="tile"
          :class="{
            chained: isInChain(rIdx, cIdx),
            swapSelected: isSwapFirst(rIdx, cIdx),
          }"
          :style="{ backgroundColor: tileColor(val) }"
          @tap="onTileTap(rIdx, cIdx)"
        >
          <text class="tile-text">{{ val }}</text>
        </view>
      </view>
    </view>

    <text v-if="toolMode !== 'none'" class="hint-banner">
      {{
        toolMode === "swap"
          ? t("games.link2248.swapPrompt")
          : t("games.link2248.smashPrompt")
      }}
    </text>

    <GameControls
      theme="dark"
      :show-undo="false"
      :show-hint="false"
      @restart="restart"
    >
      <button
        class="extra-btn"
        :class="{ active: toolMode === 'swap' }"
        @tap="toggleTool('swap')"
      >
        🔀 {{ t("games.link2248.swap") }}
      </button>
      <button
        class="extra-btn"
        :class="{ active: toolMode === 'smash' }"
        @tap="toggleTool('smash')"
      >
        💥 {{ t("games.link2248.smash") }}
      </button>
    </GameControls>
  </view>
</template>

<script setup lang="ts">
import { computed, getCurrentInstance, onMounted, onUnmounted, shallowRef } from "vue";
import { useI18n } from "vue-i18n";
import { POWERUP_COSTS } from "@/constants/catalog";
import { useProgressStore } from "@/stores/progressStore";
import { useWalletStore } from "@/stores/walletStore";
import { useUserStore } from "@/stores/userStore";
import { hapticCooldown } from "@/utils/perf";
import type { GameHudUpdate } from "@/types/game";
import GameControls from "@/components/common/GameControls.vue";
import {
  canExtendChain,
  commitChain2248,
  createInitial2248State,
  LINK_COLS,
  LINK_ROWS,
  previewChainResult,
  smashTile2248,
  swapTiles2248,
  type Link2248State,
  type LinkCoord,
} from "./engine";

const emit = defineEmits<{
  (e: "hud-update", payload: GameHudUpdate): void;
  (e: "need-coins"): void;
  (e: "daily-complete"): void;
}>();

const { t } = useI18n();
const instance = getCurrentInstance();
const progressStore = useProgressStore();
const walletStore = useWalletStore();
const userStore = useUserStore();

const state = shallowRef<Link2248State>(createInitial2248State());
const chain = ref<LinkCoord[]>([]);
const toolMode = ref<"none" | "swap" | "smash">("none");
const swapFirst = ref<LinkCoord | null>(null);
let boardRect: { left: number; top: number; width: number; height: number } | null =
  null;
let dailyClaimed = false;

const previewSum = computed(() => previewChainResult(state.value.grid, chain.value));

const TILE_COLORS: Record<number, string> = {
  2: "#E24A4A",
  4: "#F5A623",
  8: "#2D9CDB",
  16: "#8BC34A",
  32: "#A16D58",
  64: "#6FCF97",
  128: "#7E57C2",
  256: "#C62828",
  512: "#FB8C00",
  1024: "#6366F1",
  2048: "#EAB308",
};

function tileColor(val: number): string {
  return TILE_COLORS[val] || "#0F172A";
}

function syncHud(): void {
  emit("hud-update", { score: state.value.score });
}

function syncHudAndSave(): void {
  syncHud();
  progressStore.saveGameState("link2248", state.value, state.value.score, 1);
}

function checkDailyComplete(): void {
  if (state.value.maxTile >= 256 && !dailyClaimed) {
    dailyClaimed = true;
    syncHudAndSave();
    emit("daily-complete");
  }
}

function measureBoard(): void {
  const query = uni.createSelectorQuery().in(instance?.proxy);
  query
    .select("#l22-board")
    .boundingClientRect((rect) => {
      if (rect && !Array.isArray(rect) && rect.width) {
        boardRect = {
          left: rect.left ?? 0,
          top: rect.top ?? 0,
          width: rect.width,
          height: rect.height ?? rect.width * 1.4,
        };
      }
    })
    .exec();
}

onMounted(() => {
  const saved = progressStore.getRecord("link2248").savedState as Link2248State | null;
  if (saved?.grid?.length === LINK_ROWS) {
    state.value = saved;
  }
  syncHudAndSave();
  setTimeout(measureBoard, 150);
});

onUnmounted(() => {
  progressStore.flushPersist();
});

function coordFromTouch(e: TouchEvent): LinkCoord | null {
  const touch = e.touches?.[0];
  if (!touch || !boardRect) return null;
  const col = Math.floor(
    ((touch.clientX - boardRect.left) / boardRect.width) * LINK_COLS
  );
  const row = Math.floor(
    ((touch.clientY - boardRect.top) / boardRect.height) * LINK_ROWS
  );
  if (row < 0 || row >= LINK_ROWS || col < 0 || col >= LINK_COLS) return null;
  return { row, col };
}

function onTouchStart(e: TouchEvent): void {
  if (toolMode.value !== "none") return;
  measureBoard();
  const pt = coordFromTouch(e);
  if (pt) chain.value = [pt];
}

function onTouchMove(e: TouchEvent): void {
  if (toolMode.value !== "none" || chain.value.length === 0) return;
  const pt = coordFromTouch(e);
  if (!pt) return;

  // Allow backtracking to previous tile in chain
  if (chain.value.length >= 2) {
    const prev = chain.value[chain.value.length - 2];
    if (prev.row === pt.row && prev.col === pt.col) {
      chain.value = chain.value.slice(0, -1);
      return;
    }
  }

  if (canExtendChain(state.value.grid, chain.value, pt)) {
    chain.value = [...chain.value, pt];
    hapticCooldown(userStore.hapticEnabled);
  }
}

function onTouchEnd(): void {
  if (chain.value.length >= 2) {
    const { state: next } = commitChain2248(state.value, chain.value);
    state.value = next;
    hapticCooldown(userStore.hapticEnabled);
    syncHud();
    checkDailyComplete();
  }
  chain.value = [];
}

function isInChain(row: number, col: number): boolean {
  return chain.value.some((p) => p.row === row && p.col === col);
}

function isSwapFirst(row: number, col: number): boolean {
  return swapFirst.value?.row === row && swapFirst.value?.col === col;
}

function toggleTool(mode: "swap" | "smash"): void {
  swapFirst.value = null;
  toolMode.value = toolMode.value === mode ? "none" : mode;
}

function onTileTap(row: number, col: number): void {
  if (toolMode.value === "smash") {
    if (!walletStore.spendCoin(POWERUP_COSTS.LINK2248_SMASH, "HINT_2248_SMASH")) {
      toolMode.value = "none";
      emit("need-coins");
      return;
    }
    state.value = smashTile2248(state.value, { row, col });
    toolMode.value = "none";
    hapticCooldown(userStore.hapticEnabled);
    syncHud();
    return;
  }

  if (toolMode.value === "swap") {
    if (!swapFirst.value) {
      swapFirst.value = { row, col };
      return;
    }
    if (swapFirst.value.row === row && swapFirst.value.col === col) {
      swapFirst.value = null;
      return;
    }
    if (!walletStore.spendCoin(POWERUP_COSTS.LINK2248_SWAP, "HINT_2248_SWAP")) {
      toolMode.value = "none";
      swapFirst.value = null;
      emit("need-coins");
      return;
    }
    state.value = swapTiles2248(state.value, swapFirst.value, { row, col });
    swapFirst.value = null;
    toolMode.value = "none";
    hapticCooldown(userStore.hapticEnabled);
    syncHud();
  }
}

function restart(): void {
  chain.value = [];
  toolMode.value = "none";
  swapFirst.value = null;
  state.value = createInitial2248State();
  syncHudAndSave();
}
</script>

<style scoped>
.l22-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 18rpx;
  width: 100%;
}

.preview-pill {
  background: #f1f5f9;
  border: 1px solid #cbd5e1;
  color: #18181b;
  padding: 6rpx 24rpx;
  border-radius: 999rpx;
}

.preview-text {
  font-size: 28rpx;
  font-weight: 800;
  color: #18181b;
}

.board {
  width: 600rpx;
  height: 760rpx;
  background: #ffffff;
  border: 2rpx solid #e2e8f0;
  border-radius: 22rpx;
  padding: 14rpx;
  display: flex;
  flex-direction: column;
  gap: 8rpx;
  touch-action: none;
}

.grid-row {
  flex: 1;
  display: flex;
  gap: 8rpx;
}

.grid-row:nth-child(even) {
  padding-left: 20rpx;
}

.tile {
  flex: 1;
  clip-path: polygon(25% 4%, 75% 4%, 98% 50%, 75% 96%, 25% 96%, 2% 50%);
  display: flex;
  align-items: center;
  justify-content: center;
  transition: transform 100ms ease;
}

.tile.chained {
  transform: scale(1.12);
  filter: brightness(1.2);
}

.tile.swapSelected {
  border: 4rpx solid #fbbf24;
}

.tile-text {
  font-size: 30rpx;
  font-weight: 800;
  color: #ffffff;
}

.hint-banner {
  font-size: 24rpx;
  font-weight: 700;
  color: #dc2626;
  background: #fee2e2;
  padding: 8rpx 20rpx;
  border-radius: 999rpx;
}

.extra-btn {
  flex: 1;
  background: #262626;
  color: #ffffff;
  font-size: 22rpx;
  font-weight: 700;
  border-radius: 999rpx;
  padding: 14rpx 8rpx;
  border: none;
}

.extra-btn.active {
  background: #dc2626;
}
</style>
