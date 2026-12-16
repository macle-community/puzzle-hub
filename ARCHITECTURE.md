# Ethio Game Zone — Architecture & Development Guide

> For team members and AI agents building on the Ethio Game Zone uni-app project targeting WeChat Mini Program (`mp-weixin`) and H5.

---

## 1. Project Overview

**Ethio Game Zone** is a Vite CLI uni-app project (`@dcloudio/vite-plugin-uni`) building puzzle mini-games for WeChat Mini Program and H5.

- **Framework:** uni-app (Vue 3 + `<script setup>`)
- **Build tool:** Vite (`@dcloudio/vite-plugin-uni`)
- **Platforms:** WeChat Mini Program (`mp-weixin`), H5
- **State management:** Pinia
- **Internationalization:** vue-i18n
- **UI Framework:** `@dcloudio/uni-ui` (auto-imported via easycom)
- **Styling:** `rpx` for layout spacing, `px` for fonts
- **Package manager:** npm (`package-lock.json`)

**Core game loop:** Select game → play → earn coins → spend coins on power-ups / VIP → track high scores & daily challenges.

---

## 2. Directory Structure

```
src/
├── App.vue                 # App root
├── main.ts                 # App entry
├── manifest.json           # uni-app manifest
├── pages.json              # Pages config + easycom
├── pages/                  # Shell pages (index, play, shop, profile)
│   ├── index/
│   ├── play/
│   ├── shop/
│   └── profile/
├── subpackages/            # 16 game subpackages (g2048, watersort, ...)
│   └── <game>/
│       └── index.vue       # Game entry (routed via /subpackages/<game>/index)
├── games/                  # Shared game component implementations
│   ├── g2048/
│   ├── watersort/
│   ├── block1010/
│   ├── woodblock/
│   ├── flowfree/
│   ├── tencrush/
│   ├── link2248/
│   ├── nonogram/
│   ├── sumbreak/
│   ├── tango/
│   ├── wordpath/
│   ├── wordle/
│   ├── zip/
│   ├── arrowescape/
│   ├── roundabout/
│   └── ludoarena/
├── components/
│   ├── common/             # GameHUD, GameControls, TutorialModal, etc.
│   └── shop/               # CoinShopModal, etc.
├── stores/                 # Pinia stores (progress, wallet, user)
├── utils/                  # perf, storage, feedback, etc.
├── constants/              # games, catalog
├── locale/                 # i18n setup
└── types/                  # TypeScript types
```

---

## 3. Coding Standards (Mandatory)

These rules are enforced in `AGENTS.md` and must be followed by all contributors and AI agents.

### 3.1 uni-ui Components (Required)

- Always prefer `@dcloudio/uni-ui` components (`<uni-card>`, `<uni-forms>`, `<uni-easyinput>`, `<uni-list>`, `<uni-popup>`, `<uni-icons>`, …) over custom UI or standard HTML tags.
- **Standard HTML tags (`<div>`, `<span>`, `<button>`, etc.) are NOT valid in WeChat Mini Programs.** Use `<view>`, `<text>`, `<button>`, `<scroll-view>`, `<switch>`, etc.
- Rely on `easycom` auto-importing configured in `src/pages.json`. **Do not** manually import `uni-*` components in `<script setup>`.
- Use `rpx` for layout spacing. Fonts may use `px`.

### 3.2 Platform Conditionals

Wrap WeChat-only APIs or WXS blocks in `// #ifdef MP-WEIXIN`:

```html
<!-- #ifdef MP-WEIXIN -->
<wxs src="../../wxs/format.wxs" module="format" />
<!-- #endif -->
```

```ts
// #ifdef MP-WEIXIN
uni.vibrateShort({})
// #endif
```

### 3.3 Vue Version

- Vue 3 + `<script setup lang="ts">` only. No Vue 2 syntax.
- No manual `import` of `uni-*` components.

### 3.4 TypeScript

- All `.vue` scripts use `<script setup lang="ts">`.
- Type definitions in `src/types/`.
- `tsconfig.json` includes `@uni-helper/uni-ui-types` for strict uni-ui prop autocomplete.

---

## 4. Performance Optimization Architecture

### 4.1 The Problem

WeChat Mini Games run on a single JS thread. Every reactive state change triggers a WXML diff and native view reconciliation. Our audit found these anti-patterns across all 16 games:

1. **Per-move persistence** — `progressStore.saveGameState()` was called on every tap/drag, writing to synchronous storage on every frame.
2. **Deep reactive state replacement** — `state.value = next` replaced entire game objects on every move, causing Vue to deep-watch large grids.
3. **Unthrottled touchmove** — `touchmove` fired at ~60Hz with reactive updates on every event.
4. **`setInterval` timers** — WoodBlock used `setInterval(..., 1000)` which drifts and keeps the main thread awake.
5. **Haptic spam** — `uni.vibrateShort()` called on every valid move, even during rapid drag sequences.

### 4.2 The Solution

#### 4.2.1 Shared Performance Utilities (`src/utils/perf.ts`)

```ts
// throttle: cap touchmove/resize to ~60Hz
export function throttle<T extends (...args: any[]) => void>(fn: T, ms: number)

// hapticCooldown: prevent vibration spam (default 100ms)
export function hapticCooldown(enabled: boolean, minMs?: number)

// DirtySaver: batch Pinia/storage writes (default 2s debounce)
export class DirtySaver { mark(), flushNow(), schedule(), cancel() }

// rafLoop: requestAnimationFrame loop wrapper
export function rafLoop(step: (t: number) => void)
```

#### 4.2.2 Store Changes (`src/stores/progressStore.ts`)

- **Debounced persistence:** `saveGameState()` now marks a dirty flag and schedules a write after 2s instead of writing immediately.
- **`flushPersist()`:** Forced immediate write. Call on game over, level complete, daily reward, and page `onHide`.
- **Immediate writes only when necessary:** `tryClaimDailyReward()` still flushes immediately because coin rewards must persist before credit.

#### 4.2.3 Game Component Pattern (Applied to All 16 Games)

Every game now follows this optimized structure:

```vue
<script setup lang="ts">
import { onMounted, onUnmounted, shallowRef } from "vue";
import { hapticCooldown } from "@/utils/perf";

const state = shallowRef<State>(createInitialState());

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
hapticCooldown(userStore.hapticEnabled); // cooldown prevents spam
syncHud(); // no save here
```

**Key changes per game:**

| Game | Specific Optimizations |
|------|----------------------|
| `g2048` | `shallowRef`, `hapticCooldown`, split `syncHud`/`syncHudAndSave`, `onUnmounted` flush |
| `watersort` | `shallowRef` for state + displayTubes, `onUnmounted` flush, haptic cooldown |
| `block1010` | `shallowRef`, `hapticCooldown`, `onUnmounted` flush |
| `woodblock` | `shallowRef`, **`setInterval` → timestamp-based `setTimeout(16)` loop**, `onUnmounted` stop timer + flush |
| `flowfree` | `shallowRef`, split sync/save, `onUnmounted` flush |
| `tencrush` | `shallowRef`, split sync/save, `onUnmounted` flush |
| `link2248` | `shallowRef`, haptic cooldown on chain extend, split sync/save |
| `nonogram` | `shallowRef`, haptic cooldown, split sync/save |
| `sumbreak` | `shallowRef`, haptic cooldown, split sync/save |
| `tango` | `shallowRef`, haptic cooldown, split sync/save |
| `wordpath` | `shallowRef`, haptic cooldown, split sync/save |
| `wordle` | `shallowRef`, haptic cooldown on submit, split sync/save |
| `zip` | `shallowRef`, haptic cooldown, split sync/save |
| `arrowescape` | `hapticCooldown` replaced inline `uni.vibrateShort` |
| `roundabout` | Already used `shallowRef`; added `hapticCooldown` on crash |
| `ludoarena` | No per-frame persistence; follows existing store pattern |

#### 4.2.4 Shell Pages

- `play.vue`: Added `onHide(() => progressStore.flushPersist())` to flush pending saves when leaving the game page.
- `GameHUD.vue`: Kept lightweight; reads `walletStore.coinBalance` reactively (small value, infrequent change).

---

## 5. Game Development Pattern

### 5.1 Creating a New Game

1. Create `src/games/<gameid>/<GameName>.vue`
2. Create `src/games/<gameid>/engine.ts` with pure game logic (no Vue, no uni APIs)
3. Register the route in `src/pages/play/play.vue` (add `v-else-if` branch and import)
4. Add the game to `src/constants/games.ts` (`GAME_MAP`, `GAME_REGISTRY`)
5. Add power-up costs to `src/constants/catalog.ts` (`POWERUP_COSTS`)

### 5.2 Engine Responsibility

Engine files (`./engine.ts`) must be **pure TypeScript**:
- No `uni.*` calls
- No Vue reactivity
- No `emit()`
- Accept state, return new state + metadata

### 5.3 Component Responsibility

The `.vue` file handles:
- Vue reactive state (`shallowRef` for game state)
- Touch/mouse events
- `uni.*` APIs (haptics, toasts, navigation)
- Pinia store reads/writes
- Template rendering

### 5.4 State Shape

```ts
interface GameState {
  score: number;
  level: number;      // or stage
  grid: any[][];      // or board
  savedState?: any;   // for persistence
  [key: string]: any;
}
```

---

## 6. WeChat Mini Program Specifics

### 6.1 Build Commands

```bash
npm run dev:weixin    # Dev for WeChat Mini Program
npm run build:weixin  # Build for production
npm run dev:h5        # Dev for H5
npm run build:h5      # Build for H5
```

### 6.2 easycom Configuration (`src/pages.json`)

```json
{
  "easycom": {
    "autoscan": true,
    "custom": {
      "^uni-(.*)": "@dcloudio/uni-ui/lib/uni-$1/uni-$1.vue"
    }
  }
}
```

Do not manually import `uni-*` components.

### 6.3 WXS Usage

WXS (WeiXin Script) runs in a separate thread and is ideal for pure display formatting.

**Do:**
- Format currency, scores, timers, dates in templates
- Pass primitives as arguments
- Wrap in `<!-- #ifdef MP-WEIXIN -->`

**Don't:**
- Access Pinia stores or Vue refs inside WXS
- Call `uni.*` APIs or `emit()` from WXS
- Use `let`/`const`/arrow functions (use `var`/`function` for compatibility)

Example:
```html
<!-- #ifdef MP-WEIXIN -->
<wxs src="../../wxs/format.wxs" module="format" />
<!-- #endif -->

<text>{{ format.formatScore(score) }}</text>
```

### 6.4 Platform Conditionals

Always guard WeChat-only code:

```html
<!-- #ifdef MP-WEIXIN -->
<wxs ... />
<!-- #endif -->
```

```ts
// #ifdef MP-WEIXIN
uni.vibrateShort({})
// #endif
```

H5 fallbacks should be provided for any WeChat-only feature.

---

## 7. Store Architecture

### 7.1 Pinia Stores

| Store | Purpose | Key Persistence |
|-------|---------|-----------------|
| `progressStore` | Per-game high scores, levels, saved state, daily challenge | `ethio_puzzle_progress_v1` |
| `walletStore` | Coin balance, VIP status, purchase ledger | `ethio_puzzle_wallet_v1` |
| `userStore` | Nickname, consent, parental controls, haptics | `ethio_puzzle_user_v1` |

### 7.2 Persistence Rules

- **Never** call `writeStorage` / `persist()` on every reactive change.
- Use the debounced `saveGameState()` (2s debounce in progressStore).
- Call `flushPersist()` on: game over, level complete, daily reward, `onHide`.
- Wallet writes (`addCoins`, `spendCoin`, `purchaseSku`) persist immediately because they affect real-time balances.

### 7.3 Store Access Pattern

```ts
const progressStore = useProgressStore();
const walletStore = useWalletStore();
const userStore = useUserStore();

// Read reactively in template
{{ walletStore.coinBalance }}

// Write in event handlers
walletStore.spendCoin(10, "HINT_GAME");
progressStore.saveGameState("g2048", state, score, 1);
```

---

## 8. Performance Checklist for AI Agents

When editing or adding code, verify each item:

### Templates
- [ ] No `<div>`, `<span>`, `<button>` — use `<view>`, `<text>`, `<button>` (uni)
- [ ] All `uni-*` components rely on easycom (no manual imports)
- [ ] Layout spacing uses `rpx`
- [ ] WeChat-only blocks wrapped in `// #ifdef MP-WEIXIN`
- [ ] `v-for` has stable `:key`
- [ ] Inline `:style` minimized in hot loops (use CSS classes/custom properties)
- [ ] No `box-shadow` on animated elements

### Scripts
- [ ] `<script setup lang="ts">`
- [ ] Game state uses `shallowRef` (not `ref`) for large grids/objects
- [ ] `hapticCooldown()` wraps `uni.vibrateShort()`
- [ ] `saveGameState()` not called on every move (use debounced store)
- [ ] `flushPersist()` called in `onUnmounted` / `onHide`
- [ ] `touchmove` throttled (use plain vars + `requestAnimationFrame` flush)
- [ ] `setInterval` replaced with timestamp-based loop (WoodBlock pattern)

### Stores
- [ ] Persistence debounced (2s)
- [ ] Immediate flush only for critical actions (daily reward, purchases)
- [ ] No direct `writeStorage` calls outside store `persistNow()`

---

## 9. Testing

```bash
npm test            # Run vitest
npm run type-check  # vue-tsc --noEmit
```

No game-specific test suite exists yet. Add vitest tests under `tests/` for engine logic (pure functions in `engine.ts` files are ideal candidates).

---

## 10. Skills & Documentation

- Skills are committed to `.agents/skills/uni-app/` and `.agents/skills/uni-helper/`
- Installed automatically on `npm install` via `postinstall` script
- Can be installed manually: `npx skills add uni-helper/skills --skill uni-app`
- MCP server for live docs: add `uniapp-docs` to your AI editor config
- `AGENTS.md` contains the uni-ui / WeChat Mini Program rules

---

## 11. Anti-Patterns to Avoid

| Anti-Pattern | Correct Pattern |
|-------------|----------------|
| `saveGameState()` on every move | Debounced store + `flushPersist()` on hide/complete |
| `ref()` for large game grids | `shallowRef()` |
| `uni.vibrateShort()` on every tap | `hapticCooldown()` with 100ms+ min interval |
| `setInterval(..., 1000)` for game timers | Timestamp-based `setTimeout(16)` loop |
| Reactive `:style` in every cell of a grid | CSS classes + CSS custom properties |
| Manual `import` of `uni-card` etc. | easycom auto-import |
| `<div>` / `<span>` in templates | `<view>` / `<text>` |
| WXS accessing Vue state | Pass primitives as arguments |

---

## 12. Onboarding Checklist for New Team Members

- [ ] Read `AGENTS.md` (uni-ui & WeChat rules)
- [ ] Read `src/utils/perf.ts` (shared performance utilities)
- [ ] Study one optimized game (e.g., `g2048/Game2048.vue`) as a template
- [ ] Run `npm run dev:h5` and verify games load
- [ ] Run `npm run type-check` and `npm test`
- [ ] Do not add standard HTML tags (`<div>`, `<span>`, `<button>`)
- [ ] Do not manually import `uni-*` components

---

*Last updated: Architecture pass covering all 16 games, stores, shell pages, and WeChat Mini Program optimization guidelines.*
