# ARCHITECTURE_ENFORCEMENT.md

> Enterprise architecture rules for Ethio Game Zone. This document defines the
> binding contract that every contributor and AI agent must follow when touching
> the codebase. It is derived from a full architectural audit of all 16 games,
> Pinia stores, shell pages, and shared components.

---

## Table of Contents

1. [Architectural Audit Findings](#1-architectural-audit-findings)
2. [SOLID Violations Found](#2-solid-violations-found)
3. [Coupling Issues](#3-coupling-issues)
4. [Target Architecture (Clean Architecture Layers)](#4-target-architecture)
5. [Layer Rules and Boundaries](#5-layer-rules-and-boundaries)
6. [Mandatory Patterns for New Games](#6-mandatory-patterns-for-new-games)
7. [Enforcement Guardrails (Automated)](#7-enforcement-guardrails-automated)
8. [Code Review Checklist](#8-code-review-checklist)
9. [Migration Path for Existing Games](#9-migration-path-for-existing-games)

---

## 1. Architectural Audit Findings

A full read-through of all 16 game components, their engines, Pinia stores,
shell pages, and shared components revealed the following systemic issues:

| # | Issue | Severity | Location |
|---|-------|----------|----------|
| A1 | **Game components import Pinia stores directly** — no abstraction boundary between UI and persistence layer | Critical | All 16 games |
| A2 | **Games call `saveGameState()` directly** — persistence logic leaked into presentation | Critical | All 16 games |
| A3 | **`useWalletStore` imports `useUserStore` internally** — hidden coupling, wallet depends on user | High | `src/stores/walletStore.ts` |
| A4 | **No interface/contract defines what a "game component" is** — games use ad-hoc `defineEmits` | High | All 16 games |
| A5 | **LudoArena is a God Component** — 3D rendering, game logic, audio, UI, and AudioContext in one file (~800 lines) | Critical | `src/games/ludoarena/LudoArena.vue` |
| A6 | **Inconsistent engine patterns** — most games use functional engines; Roundabout uses a mutable class | Medium | `src/games/roundabout/engine.ts` |
| A7 | **Direct `uni.*` API calls scattered in components** — no platform abstraction | High | All games |
| A8 | **`triggerHaptic()` duplicated across components** — no single haptics service | Medium | All games |
| A9 | **Game registry ID mismatch** — `games.ts` lists `arrowflow` but file is `arrowescape.vue` | Medium | `src/constants/games.ts` |
| A10 | **No error boundary** — a crash in one game can crash the whole play host | High | `src/pages/play/play.vue` |
| A11 | **Games manage both state and rendering** — violates Single Responsibility | High | All 16 games |
| A12 | **No dependency injection** — `useXxxStore()` called directly, unit testing impossible without Pinia mocking | High | All games |

---

## 2. SOLID Violations Found

### S — Single Responsibility Principle

**Violation:** Game Vue components handle:
- Game state management (reactive refs)
- Business rules (delegated to engine, but state mutation orchestrated in component)
- Persistence (`saveGameState` calls)
- Audio/Haptics (`uni.vibrateShort`, `uni.createInnerAudioContext`)
- Platform APIs (`uni.createSelectorQuery`, `uni.getSystemInfoSync`)
- Template rendering

**Example:** `src/games/woodblock/WoodBlock.vue` — ~300 lines handling timer logic, touch handling, ghost placement, power-ups, persistence, AND rendering.

**Fix:** Split into:
- `engine.ts` — pure game rules (already mostly done)
- `use<Game>Game.ts` — composable for state orchestration (NEW)
- `<Game>.vue` — presentation only (template + minimal wiring)

### O — Open/Closed Principle

**Violation:** Adding a new game requires modifying:
- `src/pages/play/play.vue` (add `v-else-if` branch + import)
- `src/constants/games.ts` (add to `GAME_REGISTRY`)
- `src/types/game.ts` (add to `GameId` union)

The play host is not closed to modification; it must be edited for every new game.

**Fix:** Implement a **Game Registry Pattern** where games auto-register via a plugin system. The play host iterates over registered games instead of hard-coded `v-else-if` chains.

### L — Liskov Substitution Principle

**Violation:** All games should be substitutable through a common interface, but they use inconsistent patterns:
- Most: functional `engine.ts` + Vue component with `defineEmits`
- Roundabout: mutable `RoundaboutEngine` class with event callback
- LudoArena: monolithic component with no engine separation

There is no `IGameEngine` or `IGameComponent` contract, so games are not Liskov-substitutable.

**Fix:** Define `IGameEngine<TState>` and `IGameComponent` interfaces. Every game must implement them.

### I — Interface Segregation Principle

**Violation:** `GameHudUpdate` interface forces all games to emit `score` and optional `level`, even when a game doesn't use levels meaningfully. The interface is fat for some consumers.

**Fix:** Split into smaller interfaces: `IScoreEmitter`, `ILevelEmitter`, `ILifeEmitter`, etc. Games implement only what they need.

### D — Dependency Inversion Principle

**Violation (Critical):** Games import concrete Pinia stores:
```ts
import { useProgressStore } from "@/stores/progressStore";
import { useWalletStore } from "@/stores/walletStore";
```

High-level game components depend on low-level concrete store implementations. There is no abstraction (interface) for "game persistence" or "wallet."

**Fix:** Define interfaces:
- `IGamePersistence` — save/load game state
- `ICoinWallet` — spend/add coins
- `IHaptics` — vibrate
- `IAudio` — play sound

Games depend on interfaces; concrete implementations are injected.

---

## 3. Coupling Issues

### 3.1 Tight Coupling: Games → Pinia Stores

Every game directly calls `useProgressStore()` and `useWalletStore()`. This means:
- A game cannot be unit-tested without initializing Pinia
- Changing the store API requires touching all 16 games
- The game host (`play.vue`) cannot swap persistence implementations

### 3.2 Hidden Coupling: Wallet → User

```ts
// src/stores/walletStore.ts
import { useUserStore } from "./userStore";
// ...
const userStore = useUserStore();
if (!userStore.canSpendEtb(sku.priceEtb)) { ... }
```

The wallet store secretly depends on the user store. This creates an implicit dependency graph that is not visible from the store's interface.

### 3.3 Tight Coupling: Play Host → Game Implementations

```vue
<!-- src/pages/play/play.vue -->
<Game2048 v-if="gameId === 'g2048'" ... />
<WaterSort v-else-if="gameId === 'watersort'" ... />
<!-- ... 16 branches ... -->
```

Adding a game requires editing this file. The host knows about every game implementation.

### 3.4 Coupling: Components → uni-app APIs

Direct calls to `uni.vibrateShort()`, `uni.createSelectorQuery()`, `uni.getSystemInfoSync()`, `uni.showToast()` are scattered across components. This makes H5/WeChat portability fragile and prevents mocking in tests.

---

## 4. Target Architecture (Clean Architecture Layers)

```
┌─────────────────────────────────────────────────────────┐
│ Layer 4: Presentation (Vue Components)                  │
│   - GameView.vue (template + minimal wiring)            │
│   - Shell pages, modals, HUD                            │
└─────────────────────────────────────────────────────────┘
                              ▲ depends on
┌─────────────────────────────────────────────────────────┐
│ Layer 3: Application (Composables / Use Cases)          │
│   - use<Game>Game.ts (state orchestration)              │
│   - useWallet, useProgress, useUser (adapters)          │
└─────────────────────────────────────────────────────────┘
                              ▲ depends on
┌─────────────────────────────────────────────────────────┐
│ Layer 2: Domain (Interfaces / Game Engines)             │
│   - IGameEngine<TState>                                 │
│   - IGamePersistence                                    │
│   - ICoinWallet, IHaptics, IAudio                       │
│   - engine.ts (pure rules, no Vue/uni)                  │
└─────────────────────────────────────────────────────────┘
                              ▲ depends on
┌─────────────────────────────────────────────────────────┐
│ Layer 1: Infrastructure (uni-app APIs, storage)         │
│   - uni.vibrateShort, uni.getStorageSync                │
│   - Pinia store implementations                         │
└─────────────────────────────────────────────────────────┘
```

**Dependency Rule:** Dependencies point inward only. Layer N may depend on Layer N-1, never the reverse.

---

## 5. Layer Rules and Boundaries

### 5.1 Layer 1 — Infrastructure (uni-app + Pinia)

**Allowed:**
- `uni.*` APIs
- `uni.getStorageSync` / `uni.setStorageSync`
- Pinia `defineStore`
- `vue-i18n` `useI18n`

**Forbidden:**
- Importing domain or application code
- Game-specific logic

### 5.2 Layer 2 — Domain (Pure TypeScript)

**Allowed:**
- Interfaces (`IGameEngine`, `IGamePersistence`, etc.)
- Pure functions and classes with zero dependencies on Vue/uni
- Types and type guards

**Forbidden:**
- `import` from `@dcloudio/uni-app`
- `import` from `pinia` or `vue`
- `ref`, `reactive`, `defineStore`
- `uni.*` calls

### 5.3 Layer 3 — Application (Composables)

**Allowed:**
- Vue composables (`use<Game>Game`)
- Store adapters implementing domain interfaces
- Composition of domain engines with infrastructure

**Forbidden:**
- Template/HTML
- Direct `uni.*` calls (delegate to infrastructure adapters)

### 5.4 Layer 4 — Presentation (Vue Components)

**Allowed:**
- `<template>` rendering
- `defineProps` / `defineEmits`
- Calling composables
- `uni-ui` components via easycom

**Forbidden:**
- Direct `uni.*` API calls
- Direct Pinia store imports (use composables instead)
- Business logic (delegate to engine/composable)

---

## 6. Mandatory Patterns for New Games

### 6.1 Required File Structure

```
src/games/<gameid>/
├── engine.ts              # Layer 2: pure game rules (no Vue/uni imports)
├── types.ts               # Layer 2: state and action types
├── use<Game>Game.ts       # Layer 3: composable (state + persistence)
├── <GameName>.vue         # Layer 4: presentation only
└── index.ts               # Layer 4: exports IGameComponent registration
```

### 6.2 Engine Contract (`IGameEngine`)

```ts
// src/games/<gameid>/engine.ts
export interface IGameEngine<TState> {
  readonly state: TState;
  initialize(saved?: Partial<TState>): TState;
  mutate(action: GameAction): { state: TState; events: GameEvent[] };
  toPersistable(state: TState): unknown;
  fromPersistable(data: unknown): TState;
}
```

All engines must:
- Be pure TypeScript (no `uni.*`, no `ref`, no `reactive`)
- Export a factory function `createEngine()`
- Be unit-testable without any mocking

### 6.3 Composable Contract (`use<Game>Game`)

```ts
// src/games/<gameid>/use<Game>Game.ts
export function use<Game>Game(options: { persistence: IGamePersistence }) {
  // Returns reactive state + action methods
  // Delegates persistence to injected IGamePersistence
}
```

### 6.4 Component Contract (`<GameName>.vue`)

```vue
<script setup lang="ts">
const { state, actions } = use<Game>Game({ persistence: gamePersistence });
// Template only calls actions, renders state
</script>
```

### 6.5 Game Registration

Games auto-register via `src/games/index.ts`:

```ts
// Each game's index.ts exports:
export const gamePlugin: IGamePlugin = {
  id: "g2048",
  component: Game2048,
  engine: create2048Engine,
  persistence: create2048Persistence(),
};
```

The play host iterates `gamePlugins` instead of using `v-else-if` chains.

---

## 7. Enforcement Guardrails (Automated)

### 7.1 ESLint Rules

Create `.eslintrc.cjs` or add to existing config:

```js
module.exports = {
  rules: {
    // Forbid uni.* imports in game components and engines
    "no-restricted-imports": [
      "error",
      {
        patterns: [
          {
            group: ["@dcloudio/uni-app"],
            message: "Use infrastructure adapters, not direct uni.* imports in game layers",
          },
          {
            group: ["pinia"],
            message: "Use domain interfaces and composables, not direct store imports",
          },
        ],
      },
    ],
    // Forbid direct store imports in game components
    "import/no-restricted-paths": [
      "error",
      {
        zones: [
          {
            target: "./src/games/**/*.vue",
            allow: ["../utils/perf", "../types/game"],
            message: "Game components must not import Pinia stores directly",
          },
        ],
      },
    ],
  },
};
```

### 7.2 Project Structure Guard

Add a `scripts/validate-architecture.js` script run in CI:

```js
// scripts/validate-architecture.js
import fs from "fs";
import path from "path";

const GAMES_DIR = path.resolve("src/games");
const REQUIRED_FILES = ["engine.ts", "types.ts", "index.ts"];

function validate() {
  const errors = [];
  const games = fs.readdirSync(GAMES_DIR);

  for (const game of games) {
    const gameDir = path.join(GAMES_DIR, game);
    if (!fs.statSync(gameDir).isDirectory()) continue;

    for (const required of REQUIRED_FILES) {
      if (!fs.existsSync(path.join(gameDir, required))) {
        errors.push(`${game}/ missing required file: ${required}`);
      }
    }

    // Check engine.ts has no uni.* imports
    const enginePath = path.join(gameDir, "engine.ts");
    if (fs.existsSync(enginePath)) {
      const content = fs.readFileSync(enginePath, "utf8");
      if (/from ["']@dcloudio\/uni-app["']/.test(content)) {
        errors.push(`${game}/engine.ts imports @dcloudio/uni-app (Layer 2 violation)`);
      }
      if (/from ["']pinia["']/.test(content)) {
        errors.push(`${game}/engine.ts imports pinia (Layer 2 violation)`);
      }
    }

    // Check Vue component doesn't import stores
    const vueFiles = fs.readdirSync(gameDir).filter(f => f.endsWith(".vue"));
    for (const vueFile of vueFiles) {
      const content = fs.readFileSync(path.join(gameDir, vueFile), "utf8");
      if (/from ["']@\/stores\//.test(content)) {
        errors.push(`${game}/${vueFile} imports Pinia stores directly (Layer 4 violation)`);
      }
      if (/uni\./g.test(content) && !content.includes("#ifdef")) {
        errors.push(`${game}/${vueFile} calls uni.* directly without platform guard`);
      }
    }
  }

  if (errors.length > 0) {
    console.error("ARCHITECTURE VIOLATIONS:");
    errors.forEach(e => console.error(`  - ${e}`));
    process.exit(1);
  }
  console.log("Architecture validation passed.");
}

validate();
```

Add to `package.json`:
```json
"scripts": {
  "validate:arch": "node scripts/validate-architecture.js"
}
```

### 7.3 TypeScript Project References

Split `tsconfig.json` into layer-specific configs:

```
tsconfig.json          # root
tsconfig.domain.json   # Layer 2: no Vue/uni libs
tsconfig.app.json      # Layer 3: Vue composables
tsconfig.app.json      # Layer 4: full Vue + uni
```

Layer 2 (`engine.ts` files) should be compiled with `@dcloudio/types` only, not full uni-app.

### 7.4 Pre-commit Hook

Add to `package.json`:
```json
"lint-staged": {
  "src/games/**/*.{ts,vue}": [
    "node scripts/validate-architecture.js",
    "eslint --fix"
  ]
}
```

---

## 8. Code Review Checklist

Every PR touching games must pass this checklist:

### Before Review (Author)
- [ ] New game follows `src/games/<id>/` structure (engine.ts, types.ts, index.ts, Component.vue)
- [ ] Engine file has zero imports from `@dcloudio/uni-app`, `pinia`, or `vue`
- [ ] Component file has zero imports from `@/stores/`
- [ ] Game registered in `src/games/index.ts` plugin registry
- [ ] No direct `uni.*` calls in component (use platform adapter)
- [ ] `hapticCooldown()` used instead of raw `uni.vibrateShort()`
- [ ] Persistence delegated to `IGamePersistence` interface
- [ ] `flushPersist()` called in `onUnmounted` / `onHide`

### During Review (Reviewer)
- [ ] Does this PR modify `src/pages/play/play.vue`? If yes, reject — games should auto-register.
- [ ] Does this PR add a direct store import in a game component? If yes, reject.
- [ ] Is the engine unit-testable without Pinia/uni mocking?
- [ ] Are interfaces defined before implementations?
- [ ] Does the change introduce a new hidden dependency between stores?

---

## 9. Migration Path for Existing Games

### Phase 1: Extract Interfaces (Week 1)

Create `src/games/contracts.ts`:

```ts
export interface IGameEngine<TState> { /* ... */ }
export interface IGamePersistence { /* ... */ }
export interface ICoinWallet { /* ... */ }
export interface IHaptics { vibrate(): void; }
export interface IGameComponent { /* ... */ }
```

### Phase 2: Adapt Stores (Week 2)

Wrap Pinia stores behind domain interfaces:

```ts
// src/games/adapters/progressPersistence.ts
export class ProgressPersistence implements IGamePersistence {
  constructor(private store = useProgressStore()) {}
  save(gameId, state, score, level) { /* ... */ }
  load(gameId) { /* ... */ }
}
```

### Phase 3: Refactor Games (Weeks 3-6)

Migrate one game at a time:
1. Create `engine.ts` (pure) if missing
2. Create `use<Game>Game.ts` composable
3. Refactor `.vue` to presentation-only
4. Register in `src/games/index.ts`

### Phase 4: Enforce (Week 7)

Enable ESLint rules + CI validation script.

---

## 10. Anti-Patterns to Reject in Code Review

| Anti-Pattern | Why Reject | Correct Pattern |
|-------------|-----------|-----------------|
| `import { useProgressStore } from "@/stores/progressStore"` in a game component | DIP violation | Inject `IGamePersistence` via composable |
| `uni.vibrateShort()` in component | Coupling to platform API | Call `haptics.vibrate()` through adapter |
| `saveGameState()` inside event handler | SRP violation | Composable handles persistence |
| `v-else-if` chain in `play.vue` for each game | OCP violation | Game plugin registry |
| Engine file importing `vue` or `pinia` | Layer violation | Pure TypeScript only |
| `triggerHaptic()` scattered in 10+ files | Duplication | Single `IHaptics` adapter |
| `useWalletStore` calling `useUserStore()` | Hidden coupling | Explicit dependency injection |

---

*This document is the binding architectural standard for Ethio Game Zone. Deviations require explicit architecture review approval.*
