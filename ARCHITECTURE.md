# Ethio Game Zone — Architecture & Development Guide

> For team members and AI agents building on the Ethio Game Zone uni-app project targeting WeChat Mini Program (`mp-weixin`) and H5.
>
> **Dual-mode deployment:** Game Zone shell for development; each game independently deployed for production.

---

## 1. Project Overview

**Ethio Game Zone** is a Vite CLI uni-app project (`@dcloudio/vite-plugin-uni`) building puzzle mini-games for WeChat Mini Program and H5.

- **Framework:** uni-app (Vue 3 + `<script setup>`)
- **Build tool:** Vite (`@dcloudio/vite-plugin-uni`)
- **Platforms:** WeChat Mini Program (`mp-weixin`), H5
- **State management:** Pinia (Dev shell only); Local storage (Standalone prod)
- **Internationalization:** vue-i18n
- **UI Framework:** `@dcloudio/uni-ui` (auto-imported via easycom)
- **Styling:** `rpx` for layout spacing, `px` for fonts
- **Package manager:** npm (`package-lock.json`)

### Dual Deployment Modes

| Mode | Purpose | Entry | Stores | Build Command |
|------|---------|-------|--------|---------------|
| **Dev (Game Zone Shell)** | Local dev & testing | `src/pages/play/` + `src/subpackages/*` | Pinia (shared) | `npm run dev:weixin` |
| **Prod (Standalone)** | Independent publication | `src/games/<id>/standalone/main.ts` | Local storage only | `node scripts/build-game.js <id>` |

**Core game loop:** Select game → play → earn coins → spend coins on power-ups / VIP → track high scores & daily challenges.

---

## 2. Directory Structure

```
src/
├── App.vue                 # Game Zone shell app root (dev only)
├── main.ts                 # Game Zone shell entry (dev only)
├── manifest.json           # Game Zone shared manifest (dev only)
├── pages.json              # Game Zone pages config + easycom (dev only)
├── pages/                  # Shell pages (index, play, shop, profile) — DEV ONLY
│   ├── index/
│   ├── play/
│   ├── shop/
│   └── profile/
├── subpackages/            # 16 game subpackages (routed via play host) — DEV ONLY
│   └── <game>/
│       └── index.vue
├── games/                  # All game implementations (shared engine + standalone)
│   ├── <gameid>/                 # Per-game directory
│   │   ├── engine.ts             # Layer 2: pure game rules (no Vue/uni imports)
│   │   ├── types.ts              # Layer 2: state and action types
│   │   ├── contracts.ts          # (optional) game-specific interfaces
│   │   ├── index.ts              # Exports IGameComponentPlugin for Game Zone
│   │   ├── __tests__/            # Unit tests for engine
│   │   └── standalone/           # Layer 4: production-ready standalone game
│   │       ├── main.ts           # Standalone entry point
│   │       ├── App.vue           # Standalone app root
│   │       ├── pages.json        # Standalone page config (own page only)
│   │       ├── manifest.json     # Standalone manifest (OWN appid, OWN name)
│   │       ├── index.vue         # Standalone game page (self-contained)
│   │       ├── store.ts          # Local storage wrapper (NOT Pinia)
│   │       └── components/       # Game-specific UI components only
├── components/             # Shell components — DEV ONLY
│   ├── common/             # GameHUD, GameControls, TutorialModal, etc.
│   └── shop/               # CoinShopModal, etc.
├── stores/                 # Pinia stores — DEV ONLY
│   ├── progressStore.ts
│   ├── walletStore.ts
│   └── userStore.ts
├── utils/                  # perf, storage, feedback, etc.
├── infrastructure/         # uni-app API adapters (haptics, audio, storage)
├── constants/              # games, catalog
├── locale/                 # i18n setup
└── types/                  # TypeScript types
```

Build output:
```
dist/
└── games/
    ├── g2048/          # Standalone build for g2048
    ├── watersort/      # Standalone build for watersort
    └── ...             # One folder per game
```

---

## 3. Coding Standards (Mandatory)

### 3.1 uni-ui Components (Required — Game Zone Shell Only)

- Always prefer `@dcloudio/uni-ui` components (`<uni-card>`, `<uni-forms>`, `<uni-easyinput>`, `<uni-list>`, `<uni-popup>`, `<uni-icons>`, …) over custom UI or standard HTML tags.
- **Standard HTML tags (`<div>`, `<span>`, `<button>`, etc.) are NOT valid in WeChat Mini Programs.** Use `<view>`, `<text>`, `<button>`, `<scroll-view>`, `<switch>`, etc.
- Rely on `easycom` auto-importing configured in `src/pages.json`. **Do not** manually import `uni-*` components in `<script setup>`.
- Use `rpx` for layout spacing. Fonts may use `px`.

**Standalone games** may use plain uni-app components without easycom (they have their own `pages.json` and `manifest.json`).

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

#### 4.2.2 Game Zone Store Changes (`src/stores/progressStore.ts`)

- **Debounced persistence:** `saveGameState()` now marks a dirty flag and schedules a write after 2s instead of writing immediately.
- **`flushPersist()`:** Forced immediate write. Call on game over, level complete, daily reward, and page `onHide`.
- **Dev shell only:** Standalone games do NOT use Pinia stores.

#### 4.2.3 Game Component Pattern (Applied to All 16 Games)

**Game Zone Shell version:**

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
hapticCooldown(userStore.hapticEnabled);
syncHud();
</script>
```

**Standalone version:**

```vue
<script setup lang="ts">
import { onMounted, onUnmounted, shallowRef } from "vue";
import { hapticCooldown } from "@/utils/perf";
import { GameStore } from "./store";

const store = new GameStore("g2048");
const state = shallowRef(engine.initialize(store.load()));

onUnmounted(() => {
  // Persist on unmount
  store.save(state.value);
});

// On every move:
state.value = next;
hapticCooldown(true);
store.save(state.value); // or debounced
</script>
```

---

## 5. Game Development Pattern

### 5.1 Creating a New Game

1. Create `src/games/<gameid>/engine.ts` — pure TypeScript game rules (no Vue/uni imports)
2. Create `src/games/<gameid>/types.ts` — state and action types
3. Create `src/games/<gameid>/standalone/` — production-ready standalone game
   - `main.ts`, `App.vue`, `pages.json`, `manifest.json` (own appid)
   - `index.vue` — self-contained page, NO shell imports
   - `store.ts` — local storage via `GameStore` (NOT Pinia)
   - `components/` — game-specific UI only
4. Create `src/games/<gameid>/index.ts` — exports `IGameComponentPlugin` for Game Zone
5. Add unit tests in `src/games/<gameid>/__tests__/`
6. Register the game in `src/games/index.ts` plugin registry (dev shell)
7. Add power-up costs to `src/constants/catalog.ts` (dev shell only)

### 5.2 Engine Responsibility (Layer 2 — Pure TypeScript)

Engine files (`./engine.ts`) must be **pure TypeScript**:
- No `uni.*` calls
- No Vue reactivity (`ref`, `reactive`)
- No Pinia (`defineStore`)
- No `emit()`
- Accept state, return new state + metadata
- Fully unit-testable without mocking

### 5.3 Standalone Store Pattern (Layer 3 — No Pinia)

Standalone games MUST NOT use `src/stores/*` Pinia stores. Each game uses `GameStore`:

```ts
import { GameStore } from "./store";

const store = new GameStore("g2048"); // storage key: ethio_g2048_v1
const data = store.load();            // returns saved state or null
store.save({ score: 100, level: 1 }); // persists with timestamp
store.clear();                        // removes saved data
```

### 5.4 Component Responsibility (Layer 4)

- **Game Zone shell:** Orchestration only; delegates to engines/composables
- **Standalone:** Self-contained rendering; no shell imports, no Pinia

### 5.5 State Shape

```ts
interface GameState {
  score: number;
  level: number;      // or stage
  grid: any[][];      // or board
  savedState?: any;
  [key: string]: any;
}
```

---

## 6. WeChat Mini Program Specifics

### 6.1 Build Commands

```bash
# Game Zone shell (dev only)
npm run dev:weixin    # Dev for WeChat Mini Program
npm run build:weixin  # Build shell for production

# H5
npm run dev:h5        # Dev for H5
npm run build:h5      # Build H5

# Standalone games (prod)
node scripts/build-game.js g2048      # Build single game
node scripts/build-all-games.js       # Build all 16 games independently
```

### 6.2 Standalone `manifest.json` Per Game

Each standalone game needs its own `manifest.json` with a unique `appid`:

```json
{
  "name": "2048 Classic",
  "appid": "wx_g2048_xxxxxx",
  "description": "2048 Classic Puzzle Game",
  "versionName": "1.0.0",
  "versionCode": "100",
  "h5": {
    "title": "2048 Classic",
    "router": { "mode": "hash" }
  },
  "mp-weixin": {
    "appid": "wx_g2048_xxxxxx",
    "setting": { "urlCheck": false }
  },
  "uniStatistics": { "enable": false },
  "vueVersion": "3"
}
```

**Rule:** Never share an `appid` across games. Each game needs its own WeChat Mini Program registration.

### 6.3 easycom Configuration (`src/pages.json` — Game Zone Shell Only)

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

Do not manually import `uni-*` components in the shell.

### 6.4 WXS Usage

WXS (WeiXin Script) runs in a separate thread and is ideal for pure display formatting.

**Do:**
- Format currency, scores, timers, dates in templates
- Pass primitives as arguments
- Wrap in `<!-- #ifdef MP-WEIXIN -->`

**Don't:**
- Access Pinia stores or Vue refs inside WXS
- Call `uni.*` APIs or `emit()` from WXS
- Use `let`/`const`/arrow functions (use `var`/`function` for compatibility)

### 6.5 Platform Conditionals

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

### 7.1 Game Zone Shell (Dev Only) — Pinia Stores

| Store | Purpose | Key Persistence |
|-------|---------|-----------------|
| `progressStore` | Per-game high scores, levels, saved state, daily challenge | `ethio_puzzle_progress_v1` |
| `walletStore` | Coin balance, VIP status, purchase ledger | `ethio_puzzle_wallet_v1` |
| `userStore` | Nickname, consent, parental controls, haptics | `ethio_puzzle_user_v1` |

**Rule:** Standalone production games MUST NOT import `@/stores/*`.

### 7.2 Standalone Games (Prod) — Local Storage Only

Each standalone game uses `GameStore` with `uni.getStorageSync`/`uni.setStorageSync`:

```ts
import { GameStore } from "./store";
const store = new GameStore("<gameid>");
store.save({ score, level, savedState });
store.load();
```

**Rule:** No cross-game state sharing. Each game's storage key is `ethio_<gameid>_v1`.

### 7.3 Persistence Rules

- **Never** call `writeStorage` / `persist()` on every reactive change.
- Game Zone: Use debounced `saveGameState()` (2s debounce); call `flushPersist()` on `onHide`/`onUnmounted`.
- Standalone: Save on `onUnmounted` or at natural pause points (level complete, game over).

---

## 8. SOLID Architecture Enforcement

Full rules are in `ARCHITECTURE_ENFORCEMENT.md`. Summary:

| Principle | Rule |
|-----------|------|
| **S** Single Responsibility | Engine = rules only; Store = persistence only; Component = rendering only |
| **O** Open/Closed | Add games via `src/games/<id>/` — no modification to `play.vue` or existing games |
| **L** Liskov Substitution | Every game implements `IGameEngine<TState>` and `IGameComponentPlugin` |
| **I** Interface Segregation | `IGameEngine`, `IGamePersistence`, `ICoinWallet`, `IHaptics`, `IAudio` — implement only what's needed |
| **D** Dependency Inversion | Games depend on interfaces, not concrete Pinia stores |

### Layer Rules

- **Layer 1 (Infrastructure):** `uni.*` APIs, `readStorage`/`writeStorage`. No domain imports.
- **Layer 2 (Domain):** Pure TypeScript engines. Zero Vue/Pinia/uni imports.
- **Layer 3 (Application):** Composables + store adapters. No direct `uni.*` calls.
- **Layer 4 (Presentation):** Vue templates. Standalone: no `@/stores/*` imports.

---

## 9. Build Scripts

| Script | Purpose |
|--------|---------|
| `node scripts/build-game.js <id>` | Build one game for standalone production |
| `node scripts/build-all-games.js` | Build all 16 games independently |
| `npm run validate:arch` | Run architecture validation (CI) |

### `scripts/validate-architecture.js`

Checks:
- Standalone `engine.ts` has no Vue/Pinia/uni imports
- Standalone `index.vue` does not import `@/stores/*`
- Standalone `manifest.json` exists with unique non-default `appid`
- Game Zone shell does not import standalone-only code

---

## 9. Testing

```bash
npm test            # Run vitest (game engine tests in src/games/*/__tests__/)
npm run type-check  # vue-tsc --noEmit
npm run validate:arch  # Architecture validation
```

Add vitest tests under `src/games/<id>/__tests__/` for engine logic (pure functions in `engine.ts` files are ideal candidates — no mocking needed).

---

## 10. Skills & Documentation

- Skills are committed to `.agents/skills/uni-app/` and `.agents/skills/uni-helper/`
- Installed automatically on `npm install` via `postinstall` script
- Can be installed manually: `npx skills add uni-helper/skills --skill uni-app`
- MCP server for live docs: add `uniapp-docs` to your AI editor config
- `AGENTS.md` contains the uni-ui / WeChat Mini Program rules
- `ARCHITECTURE_ENFORCEMENT.md` contains the binding architectural standard

---

## 11. Anti-Patterns to Avoid

| Anti-Pattern | Correct Pattern |
|-------------|----------------|
| Standalone game imports `useProgressStore` | Use `GameStore` with `readStorage/writeStorage` |
| Standalone game imports `src/components/common/GameHUD` | Local `components/GameHUD.vue` copy |
| Two games share one `manifest.json`/`appid` | Unique `manifest.json` + `appid` per game |
| `v-else-if` chain for each game in `play.vue` | Plugin registry auto-registration |
| Engine imports `vue` or `pinia` | Pure TypeScript only |
| `uni.vibrateShort()` on every tap | `hapticCooldown()` with 100ms+ min interval |
| `setInterval(..., 1000)` for game timers | Timestamp-based `setTimeout(16)` loop |
| Reactive `:style` in every cell of a grid | CSS classes + CSS custom properties |
| Manual `import` of `uni-card` etc. | easycom auto-import (shell only) |
| `<div>` / `<span>` in templates | `<view>` / `<text>` |
| WXS accessing Vue state | Pass primitives as arguments |

---

## 12. Onboarding Checklist for New Team Members

- [ ] Read `AGENTS.md` (uni-ui & WeChat rules)
- [ ] Read `ARCHITECTURE_ENFORCEMENT.md` (binding architectural standard)
- [ ] Read `src/utils/perf.ts` (shared performance utilities)
- [ ] Study the standalone template: `src/games/template/`
- [ ] Run `npm run dev:h5` and verify Game Zone shell loads
- [ ] Run `node scripts/build-game.js g2048` and verify standalone build
- [ ] Run `npm run type-check` and `npm test`
- [ ] Run `npm run validate:arch`
- [ ] Do not add standard HTML tags (`<div>`, `<span>`, `<button>`)
- [ ] Do not manually import `uni-*` components
- [ ] Standalone games: do NOT import `@/stores/*`

---

*Last updated: Dual-mode architecture — Game Zone shell for dev, independent per-game builds for production.*
