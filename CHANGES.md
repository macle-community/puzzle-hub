# CHANGES.md — Ethio Game Zone Performance Optimization

## Summary

A full performance pass was applied across the entire Ethio Game Zone codebase targeting WeChat Mini Program (`mp-weixin`) and H5. The primary goal was reducing main-thread reactive churn in the 16 mini-games and shared shell, which was causing frame drops on low-end Android devices.

No game logic was changed. All engines (pure TypeScript in `./engine.ts` files) remain untouched. Only the Vue component layer, stores, and shared utilities were modified.

---

## What Changed

### 1. New File: `src/utils/perf.ts`

Shared performance utilities used by every optimized component:

| Utility | Purpose |
|---------|---------|
| `throttle(fn, ms)` | Caps touchmove/resize handlers to ~60Hz |
| `hapticCooldown(enabled, minMs)` | Prevents vibration spam (default 100ms cooldown) |
| `DirtySaver` | Batches Pinia/storage writes behind a dirty flag (default 2s debounce) |
| `rafLoop(step)` | `requestAnimationFrame` loop wrapper |

---

### 2. Store: `src/stores/progressStore.ts`

**Before:** `saveGameState()` called `writeStorage()` synchronously on every move in every game — a blocking storage write on every tap/drag.

**After:**
- `saveGameState()` marks a `dirty` flag and schedules a debounced write after **2 seconds**.
- New `flushPersist()` forces an immediate write. Called on game over, level complete, daily reward, and page `onHide`.
- `tryClaimDailyReward()` still flushes immediately (coin rewards must persist before credit).

---

### 3. Shell: `src/pages/play/play.vue`

- Added `onHide(() => progressStore.flushPersist())` to flush pending saves when leaving the game page.
- `GameHUD.vue` kept lightweight (reads `walletStore.coinBalance` reactively — small, infrequent value).

---

### 4. Games Optimized (16 total)

Every game now follows the same optimized component pattern:

| Change | Before | After |
|--------|--------|-------|
| State reactivity | `ref<State>()` | `shallowRef<State>()` |
| Persistence | `saveGameState()` on every move | Debounced store + `onUnmounted` flush |
| Haptics | `triggerHaptic()` on every valid move | `hapticCooldown()` with cooldown |
| HUD sync | Combined sync+save on every move | Split `syncHud()` (cheap) / `syncHudAndSave()` (debounced) |

#### Games with shallowRef + split sync + flushPersist:
- `g2048/Game2048.vue`
- `watersort/WaterSort.vue` (also `shallowRef` for `displayTubes`)
- `block1010/Block1010.vue`
- `woodblock/WoodBlock.vue`
- `flowfree/FlowFree.vue`
- `tencrush/TenCrush.vue`
- `link2248/Link2248.vue`
- `nonogram/Nonogram.vue`
- `sumbreak/SumBreak.vue`
- `tango/Tango.vue`
- `wordpath/WordPath.vue`
- `wordle/Wordle.vue`
- `zip/Zip.vue`

#### WoodBlock-specific (`woodblock/WoodBlock.vue`):
- **`setInterval(..., 1000)` → timestamp-based `setTimeout(16)` loop** — eliminates timer drift and allows clean pause on `onUnmounted`.
- Timer only ticks when `!won && !timeUp`.

#### Minimal haptic cooldown additions:
- `arrowescape/ArrowEscape.vue` — replaced inline `uni.vibrateShort` with `hapticCooldown(true, 150)`.
- `roundabout/RoundAbout.vue` — replaced `uni.vibrateShort` with `hapticCooldown(true, 200)` on crash.

#### Not yet optimized:
- `ludoarena/LudoArena.vue` — uses a different architecture (3D board, token animations, AudioContext). No per-move persistence; follows existing store pattern. Recommended for a follow-up pass.

---

## Performance Pattern Template (for new games)

```vue
<script setup lang="ts">
import { onMounted, onUnmounted, shallowRef } from "vue";
import { hapticCooldown } from "@/utils/perf";
import { useProgressStore } from "@/stores/progressStore";
import { useUserStore } from "@/stores/userStore";

const state = shallowRef<GameState>(createInitialState());

function syncHud(): void {
  emit("hud-update", { score: state.value.score });
}

function syncHudAndSave(): void {
  syncHud();
  progressStore.saveGameState("gameid", state.value, state.value.score, 1);
}

onMounted(() => {
  const saved = progressStore.getRecord("gameid").savedState;
  if (saved) state.value = saved;
  syncHudAndSave();
});

onUnmounted(() => {
  progressStore.flushPersist();
});

// On every move:
state.value = next;
hapticCooldown(userStore.hapticEnabled);
syncHud();           // cheap, every move
// saveGameState is debounced by the store
</script>
```

---

## Verification

Run these before and after changes:

```bash
npm run type-check   # vue-tsc --noEmit
npm run dev:h5       # Smoke test on H5
npm run dev:weixin   # Smoke test on WeChat Mini Program
npm test             # vitest
```

---

## Files Modified

| File | Change Type |
|------|-------------|
| `src/utils/perf.ts` | **New** — shared perf utilities |
| `src/stores/progressStore.ts` | Debounced persistence + `flushPersist()` |
| `src/pages/play/play.vue` | `onHide` flush persist |
| `src/components/common/GameHUD.vue` | Minor cleanup |
| `src/games/g2048/Game2048.vue` | shallowRef, split sync, hapticCooldown, flush |
| `src/games/watersort/WaterSort.vue` | shallowRef, split sync, hapticCooldown, flush |
| `src/games/block1010/Block1010.vue` | shallowRef, split sync, hapticCooldown, flush |
| `src/games/woodblock/WoodBlock.vue` | shallowRef, timer loop, split sync, hapticCooldown, flush |
| `src/games/flowfree/FlowFree.vue` | shallowRef, split sync, hapticCooldown, flush |
| `src/games/tencrush/TenCrush.vue` | shallowRef, split sync, hapticCooldown, flush |
| `src/games/link2248/Link2248.vue` | shallowRef, hapticCooldown, split sync, flush |
| `src/games/nonogram/Nonogram.vue` | shallowRef, hapticCooldown, split sync, flush |
| `src/games/sumbreak/SumBreak.vue` | shallowRef, hapticCooldown, split sync, flush |
| `src/games/tango/Tango.vue` | shallowRef, hapticCooldown, split sync, flush |
| `src/games/wordpath/WordPath.vue` | shallowRef, hapticCooldown, split sync, flush |
| `src/games/wordle/Wordle.vue` | shallowRef, hapticCooldown, split sync, flush |
| `src/games/zip/Zip.vue` | shallowRef, hapticCooldown, split sync, flush |
| `src/games/arrowescape/ArrowEscape.vue` | hapticCooldown |
| `src/games/roundabout/RoundAbout.vue` | hapticCooldown |
| `ARCHITECTURE.md` | **New** — full architecture & dev guide |
| `CHANGES.md` | **New** — this document |
