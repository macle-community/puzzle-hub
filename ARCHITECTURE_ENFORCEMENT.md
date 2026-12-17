# ARCHITECTURE_ENFORCEMENT.md

> Enterprise architecture rules for Ethio Game Zone.
>
> **Dual-mode deployment:**
> - **Dev mode:** Game Zone shell — all 16 games in one uni-app project, shared Pinia stores, single `manifest.json`.
> - **Prod mode:** Each game is an independently deployed WeChat Mini Program with its own `manifest.json`, appid, local storage, and zero cross-game dependencies.
>
> This document is the binding contract for all contributors and AI agents.

---

## 1. Deployment Modes

### Mode A — Development (Game Zone Shell)

| Property | Value |
|----------|-------|
| Purpose | Local development, testing, AI agent iteration |
| Entry | `src/pages/play/` host + `src/subpackages/*` |
| Stores | Pinia (`progressStore`, `walletStore`, `userStore`) shared across games |
| Build | `npm run dev:weixin` / `npm run build:weixin` |
| `manifest.json` | One shared `src/manifest.json` |

### Mode B — Production (Standalone Per Game)

| Property | Value |
|----------|-------|
| Purpose | Independent WeChat Mini Program publication |
| Entry | `src/games/<gameid>/standalone/main.ts` |
| Stores | **None shared.** Each game uses its own local storage only |
| Build | `node scripts/build-game.js <gameid>` |
| `manifest.json` | One per game: `src/games/<gameid>/standalone/manifest.json` |
| appid | Unique per game |

**Rule:** Production games MUST NOT import `@/stores/*`, MUST NOT use `useProgressStore`/`useWalletStore`/`useUserStore`, and MUST NOT reference `src/pages/play/` or `src/components/common/` shell components.

---

## 2. Target Architecture (Clean Layers)

```
┌─────────────────────────────────────────────────────────────┐
│ Layer 4: Presentation (Vue Components)                      │
│   - Game Zone: src/pages/play/, src/components/common/*     │
│   - Standalone: src/games/<id>/standalone/index.vue         │
└─────────────────────────────────────────────────────────────┘
                              ▲ depends on
┌─────────────────────────────────────────────────────────────┐
│ Layer 3: Application (Composables + Local Store)            │
│   - Game Zone: use<Game>Game + Pinia stores                 │
│   - Standalone: use<Game>Game + local storage adapter       │
└─────────────────────────────────────────────────────────────┘
                              ▲ depends on
┌─────────────────────────────────────────────────────────────┐
│ Layer 2: Domain (Pure TypeScript Engines)                   │
│   - src/games/<id>/engine.ts — ZERO Vue/Pinia/uni imports   │
│   - src/games/<id>/types.ts                                 │
│   - src/games/contracts.ts                                  │
└─────────────────────────────────────────────────────────────┘
                              ▲ depends on
┌─────────────────────────────────────────────────────────────┐
│ Layer 1: Infrastructure (uni-app APIs + storage)            │
│   - src/infrastructure/uniAdapters.ts                       │
│   - src/utils/storage.ts (readStorage/writeStorage)         │
└─────────────────────────────────────────────────────────────┘
```

**Dependency Rule:** Dependencies point inward only. Layer N may depend on Layer N-1, never the reverse.

---

## 3. Layer Rules and Boundaries

### Layer 1 — Infrastructure (uni-app + storage)

**Allowed:**
- `uni.*` APIs
- `uni.getStorageSync` / `uni.setStorageSync` / `uni.removeStorageSync`
- `readStorage` / `writeStorage` from `src/utils/storage.ts`

**Forbidden:**
- Importing domain or application code
- Game-specific business logic
- Cross-game state sharing

### Layer 2 — Domain (Pure TypeScript)

**Allowed:**
- Interfaces, types, pure functions, pure classes
- Zero imports from `@dcloudio/uni-app`, `pinia`, `vue`

**Forbidden:**
- `import` from `@dcloudio/uni-app`
- `import` from `pinia` or `vue`
- `ref`, `reactive`, `defineStore`
- `uni.*` calls

### Layer 3 — Application (Composables)

**Allowed:**
- Vue composables (`use<Game>Game`)
- Store adapters
- Composition of domain engines with infrastructure adapters

**Forbidden:**
- Template/HTML
- Direct `uni.*` calls (delegate to Layer 1 adapters)

### Layer 4 — Presentation (Vue Components)

**Allowed:**
- `<template>` rendering
- `defineProps` / `defineEmits`
- Calling composables
- `uni-ui` components via easycom

**Forbidden (Standalone games):**
- Direct `uni.*` API calls
- Importing `@/stores/*` (Pinia)
- Importing `src/components/common/*` (Game Zone shell components)
- Importing `src/pages/play/*`

**Forbidden (Game Zone shell):**
- Business logic in components (delegate to engines)

---

## 4. Game Directory Structure (Mandatory)

Every game MUST follow this structure:

```
src/games/<gameid>/
├── engine.ts              # Layer 2: pure game rules (no Vue/uni imports)
├── types.ts               # Layer 2: state and action types
├── contracts.ts           # (optional) game-specific interfaces
├── standalone/            # Layer 4: production-ready standalone game
│   ├── main.ts            # Entry point (creates SSR app)
│   ├── App.vue            # App root
│   ├── pages.json         # Page config (only this game's page)
│   ├── manifest.json      # App config (OWN appid, OWN name)
│   ├── index.vue          # Game page (self-contained, no shell deps)
│   ├── store.ts           # Local storage wrapper (NOT Pinia)
│   └── components/        # Game-specific UI components only
├── index.ts               # Exports IGameComponentPlugin for Game Zone
└── __tests__/             # Unit tests for engine (pure, no mocking)
```

### Example: `src/games/g2048/standalone/`

```
src/games/g2048/standalone/
├── main.ts
├── App.vue
├── pages.json
├── manifest.json          # appid: "g2048-xxx", name: "2048 Classic"
├── index.vue              # Self-contained: engine + local storage + UI
├── store.ts               # Local: read/write g2048 progress only
└── components/
    └── GameHUD.vue        # Local copy, NOT from src/components/common/
```

---

## 5. Store Pattern for Standalone Games (No Shared Pinia)

**CRITICAL:** Production games MUST NOT use Pinia stores from `src/stores/`. Each game manages its own persistence via `src/utils/storage.ts`.

### Standalone Store Pattern (`src/games/<gameid>/standalone/store.ts`)

```ts
import { readStorage, writeStorage } from "@/utils/storage";

const STORAGE_KEY = `ethio_${gameId}_v1`;

interface GameState {
  score: number;
  level: number;
  savedState: unknown;
  updatedAt: string;
}

export class GameStore {
  private key: string;

  constructor(gameId: string) {
    this.key = `ethio_${gameId}_v1`;
  }

  load<T>(): T | null {
    try {
      return readStorage(this.key, null);
    } catch {
      return null;
    }
  }

  save<T>(data: T): void {
    try {
      writeStorage(this.key, { ...data, updatedAt: new Date().toISOString() });
    } catch {
      // Storage quota errors are non-fatal
    }
  }

  clear(): void {
    try {
      uni.removeStorageSync({ key: this.key });
    } catch {
      /* no-op */
    }
  }
}
```

### Usage in Standalone Component

```vue
<script setup lang="ts">
import { shallowRef, onMounted, onUnmounted } from "vue";
import { GameStore } from "./store";
import { createExampleEngine } from "../engine";

const store = new GameStore("g2048");
const engine = createExampleEngine();

const state = shallowRef(engine.initialize(store.load()));

onMounted(() => {
  // No Pinia, no shared store
});

onUnmounted(() => {
  store.save(state.value);
});
</script>
```

---

## 6. Game Zone Shell (Dev Only)

The Game Zone (`src/pages/play/`, `src/components/common/`, `src/stores/`) is **dev-only infrastructure**.

| File | Status |
|------|--------|
| `src/stores/progressStore.ts` | Dev only — shared progress across games |
| `src/stores/walletStore.ts` | Dev only — shared coin wallet |
| `src/stores/userStore.ts` | Dev only — shared user profile |
| `src/components/common/GameHUD.vue` | Dev only — shared HUD |
| `src/components/common/CoinShopModal.vue` | Dev only — shared shop |
| `src/pages/play/play.vue` | Dev only — game host |

**Rule:** Standalone production games MUST NOT import any of the above.

---

## 7. SOLID Compliance for Dual Mode

### S — Single Responsibility

- Engine: pure game rules only
- Standalone store: persistence only
- Standalone component: rendering only
- Game Zone shell: orchestration only (dev)

### O — Open/Closed

- New games added by creating `src/games/<id>/` — no modification to existing games
- Game Zone shell auto-registers games via plugin registry (no `v-else-if` chains)

### L — Liskov Substitution

- Every game implements `IGameEngine<TState>` and `IGameComponentPlugin`
- Standalone and Zone versions are interchangeable through the plugin contract

### I — Interface Segregation

- `IGameEngine` — game rules
- `IGamePersistence` — save/load
- `ICoinWallet` — coins (Zone only)
- `IHaptics` — vibration
- Games implement only what they need

### D — Dependency Inversion

- Games depend on `IGamePersistence`, not `useProgressStore`
- Zone provides `ProgressPersistence` adapter; standalone provides `UniStoragePersistence`

---

## 8. Build Configuration

### `scripts/build-game.js`

Builds a single game for production:

```bash
node scripts/build-game.js g2048          # Build g2048 standalone
node scripts/build-game.js watersort       # Build watersort standalone
node scripts/build-all-games.js            # Build all 16 games independently
```

Each build:
1. Copies `src/games/<id>/standalone/*` to a temp build dir
2. Injects the game's `manifest.json` (own appid)
3. Runs `vite build` with `--mode production`
4. Outputs to `dist/games/<gameid>/`

### `package.json` scripts

```json
{
  "scripts": {
    "dev:weixin": "uni -p mp-weixin",
    "build:weixin": "uni build -p mp-weixin",
    "build:game": "node scripts/build-game.js",
    "build:all-games": "node scripts/build-all-games.js"
  }
}
```

---

## 9. Manifest Configuration Per Game

Each standalone game needs its own `manifest.json`:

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
    "setting": {
      "urlCheck": false
    }
  },
  "uniStatistics": { "enable": false },
  "vueVersion": "3"
}
```

**Rule:** Never share an appid across games. Each game needs its own WeChat Mini Program registration.

---

## 10. Enforcement Guardrails (Automated)

### ESLint Rules (`.eslintrc.architecture.cjs`)

```js
// Forbid Pinia imports in standalone games
"import/no-restricted-paths": [
  "error",
  {
    zones: [
      {
        target: ["./src/games/**/standalone/**"],
        allow: ["../utils/storage", "../engine", "../types"],
        message: "Standalone games must not import Pinia stores or shell components",
      },
    ],
  },
],
```

### Validation Script (`scripts/validate-architecture.js`)

Checks:
- Standalone `engine.ts` has no Vue/Pinia/uni imports
- Standalone `index.vue` does not import `@/stores/*`
- Standalone `manifest.json` exists and has unique `appid`
- Game Zone shell does not import standalone-only code

Run in CI:
```bash
npm run validate:arch
```

---

## 11. Code Review Checklist

### For New Games

- [ ] `src/games/<id>/engine.ts` — pure TypeScript, zero uni/vue/pinia imports
- [ ] `src/games/<id>/types.ts` — state types
- [ ] `src/games/<id>/standalone/manifest.json` — own appid
- [ ] `src/games/<id>/standalone/pages.json` — own page config
- [ ] `src/games/<id>/standalone/index.vue` — self-contained, no shell imports
- [ ] `src/games/<id>/standalone/store.ts` — local storage (not Pinia)
- [ ] `src/games/<id>/index.ts` — exports `IGameComponentPlugin`
- [ ] Unit tests in `src/games/<id>/__tests__/` for engine

### For Game Zone Shell Changes

- [ ] Does NOT import standalone store or components
- [ ] Uses Pinia stores only (dev mode)
- [ ] Game registration via plugin registry (no `v-else-if` chains)

### For Any PR

- [ ] No `uni.*` calls in Layer 2 (engine)
- [ ] No Pinia imports in standalone Layer 4
- [ ] `hapticCooldown()` used instead of raw `uni.vibrateShort()`
- [ ] `flushPersist()` called in `onUnmounted` (Zone only)

---

## 12. Migration Path

### Phase 1: Extract Engines (Week 1)
- Ensure every game has pure `engine.ts` (Layer 2)
- Verify engines are unit-testable without Pinia/uni mocking

### Phase 2: Create Standalone Scaffold (Week 2)
- Create `src/games/<id>/standalone/` for each game
- Each standalone game manages its own storage via `GameStore`

### Phase 3: Build Script (Week 3)
- Implement `scripts/build-game.js` and `scripts/build-all-games.js`
- Verify each game builds and runs independently

### Phase 4: Enforce (Week 4)
- Enable ESLint rules + CI validation
- Game Zone shell remains for dev; prod builds use standalone only

---

## 13. Anti-Patterns to Reject

| Anti-Pattern | Why Reject | Correct Pattern |
|-------------|-----------|-----------------|
| Standalone game imports `useProgressStore` | Shared store couples games | Use `GameStore` with `readStorage/writeStorage` |
| Standalone game imports `src/components/common/GameHUD` | Shell coupling | Local `components/GameHUD.vue` copy |
| Two games share one `manifest.json`/`appid` | Cannot publish independently | Unique `manifest.json` + `appid` per game |
| `v-else-if` chain for each game in `play.vue` | OCP violation | Plugin registry auto-registration |
| Engine imports `vue` or `pinia` | Layer violation | Pure TypeScript only |

---

*This document is the binding architectural standard for Ethio Game Zone. Deviations require explicit architecture review approval.*
