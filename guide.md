# Macle MiniProgram (`view.js`) Runtime Guide & Limitations

Source reference:
`DevToolkit_26.6.0/DevToolkit_26.6.0-LG0001/Macle_26.6.0-LG0001_Engine_Runtime/framework/framework_es6/framework/framework/view/view.js`

---

## 1. `view.js` Event & Runtime Limitations

### Event System
- **No mouse or pointer events dispatched to components**:
  - `window` intercepts `mousedown`, `mousemove`, and `mouseup` and translates them into simulated `touchstart`, `touchmove`, and `touchend` (`simulateEventName`).
  - `bindmousedown`, `bindmousemove`, `bindmouseup`, `bindmouseleave`, `bindmouseover`, `bindwheel`, and `pointer*` events are never dispatched to MAML components.
- **One-way touch lock (`ae = !0`)**:
  - Once any real `touchstart` event fires, `ae` is set to `true` and never reset, disabling the mouse-to-touch fallback (`if (!ae && ...)`) for the remainder of the page's lifetime.
- **Single-touch gesture recognition & mouse emulation**:
  - The gesture recognizer (`pe`) only tracks `1 === e.touches.length`, ignoring multi-touch gestures (such as pinch/zoom).
  - `fe.setTouches` hardcodes a single touch point (`identifier: 0`).
- **Tap vs. drag threshold (`10px`) & longtap (`350ms`)**:
  - Moving `>= 10px` in `touchmove` sets `me = !0`, triggers `canceltap`, clears the `350ms` `longtap` timer, and prevents `tap` from firing on `touchend`.
  - Moving `< 10px` suppresses `canceltap` and still fires `tap` on `touchend`.
- **Target locked to initial `mousedown` element (`le.target`)**:
  - During simulated `mousemove` / `mouseup`, `o = "mousedown" === e.eventName ? n.target : le.target`, so `touchmove` / `touchend` always target the element where the press started rather than the element currently under the cursor.
- **Limited global DOM event forwarding**:
  - Only `touchstart`, `touchmove`, `touchend`, `touchcancel`, `mousedown`/`mousemove`/`mouseup` (translated to touch), `error`, `load`, `input`, `focus`, `blur`, `change`, and `scroll` are wired at `window` level.
  - Keyboard (`keydown`/`keyup`), drag-and-drop (`dragstart`/`drop`), and `contextmenu` events are not forwarded.
- **Window `blur` cancels active gestures**:
  - On `window` `blur`, `pe.touchend(null, 0, 0, !0)` runs, resetting gesture state and suppressing any pending `tap`.

### Registered Element Set
Only built-in `ma-*` custom elements/behaviors are registered in `view.js`:
`ma-base`, `ma-hover`, `ma-data-component`, `ma-label-bind`, `ma-position-record`, `ma-model-value`, `ma-disabled`, `ma-player`, `ma-selectCom`, `ma-icon`, `ma-text`, `ma-view`, `ma-picker-view-column`, `ma-picker-view`, `ma-image`, `ma-button`, `ma-scroll-view`, `ma-input`, `ma-swiper`, `ma-swiper-item`, `ma-navigator`, `ma-radio`, `ma-radio-group`, `ma-checkbox`, `ma-checkbox-group`, `ma-label`, `ma-switch`, `ma-slider`, `ma-form`, `ma-picker`, `ma-progress`, `ma-video`, `ma-camera`, `ma-cover-view`, `ma-cover-image`, `ma-web-view`, `ma-audio`, `ma-rich-text`, `ma-textarea`, `ma-page-meta`, `ma-map`.

---

## 2. How to Implement Drag + Tap in `uni-app` (`mp-macle`) Games

Because `view.js` translates mouse drags into touch events automatically, use **only touch events + `@tap`**:

1. **Bind touch events on the board container**:
   ```html
   <view
     id="board"
     @touchstart="onTouchStart"
     @touchmove.stop.prevent="onTouchMove"
     @touchend="onTouchEnd"
     @touchcancel="onTouchEnd"
   >
   ```
   - `@touchmove.stop.prevent` compiles to `catchtouchmove` and prevents page scrolling while dragging.
2. **Always use unique `:key` values in nested `v-for` grids**:
   - Use `:key="`${rIdx}-${cIdx}`"` (never `:key="cIdx"` alone). `uni-app`'s mini-program compiler uses `:key` as the event handler ID in `common_vendor.o(fn, key)`; duplicate keys across rows cause cells in the same column to collide onto the same `@tap` handler.
3. **Measure the board with `uni.createSelectorQuery()`**:
   - Call `.select("#board").boundingClientRect(...)` in `onMounted`, level changes, and `onTouchStart`, storing `left`, `top`, `width`, and `height`.
   - Map `touch.clientX` / `touch.clientY` to `(row, col)` using `rect.width / cols` and `rect.height / rows`.
4. **Separate tap from drag**:
   - In `onTouchStart`, only record the starting pointer coordinates (`x`, `y`).
   - In `onTouchMove`, only start dragging once `Math.abs(dx) + Math.abs(dy) >= 8` (matching `view.js`'s `10px` tap-cancel threshold), and record `lastDragEndAt = Date.now()` in `onTouchEnd`.
   - In `onCellTap(row, col)`, ignore synthetic taps within `300ms` of `lastDragEndAt`, so normal taps use the exact template `(row, col)` without relying on bounding-rect math.

---

## 3. Impact on Ethio Puzzle Hub Games

1. **Drag & swipe games must compute grid coordinates manually**:
   - Because `view.js` locks `touchmove` and `touchend` to the initial press target (`le.target`), dragging across cells cannot rely on per-cell `mouseover`/`touchmove` events.
   - Drag/swipe games (`FlowFree.vue`, `Zip.vue`, `Link2248.vue`, `WordPath.vue`, `Block1010.vue`, `WoodBlock.vue`, `Game2048.vue`, `SumBreak.vue`) must measure the board via `uni.createSelectorQuery()` and map `clientX`/`clientY` to `(row, col)`.
   - `Zip.vue`, `Link2248.vue`, `Block1010.vue`, and `WoodBlock.vue` should use `@touchmove.stop.prevent` (`catchtouchmove`) to prevent page scrolling during drags.

2. **Nested `v-for` grids with `:key="cIdx"` + `@tap` risk handler collisions**:
   - In `mp-macle`, `uni-app` keys `@tap` handlers by the loop `:key`. Nested `v-for` grids with `@tap` on cells must use `:key="`${rIdx}-${cIdx}`"` (as in `FlowFree.vue`).
   - `TenCrush.vue`, `Tango.vue`, `Link2248.vue`, `Block1010.vue`, and `WoodBlock.vue` currently still use `:key="cIdx"` on inner rows.

3. **No desktop keyboard or hover support**:
   - `view.js` does not forward `keydown`/`keyup` or `mousemove` hover events, so `Game2048`, `SumBreak`, and `Wordle` rely on on-screen buttons/swipes rather than physical keyboard shortcuts.

4. **One-way touch lock & `10px` tap threshold**:
   - Toggling Touch Emulation in the simulator sets `ae = !0`, disabling mouse-to-touch fallback until the page reloads.
   - Any drag shorter than `10px` still fires `@tap` on release, requiring a distance/cooldown guard (as in `FlowFree.vue`).

5. **Single-touch & DOM-only rendering**:
   - All 13 games avoid `<canvas>`/`<svg>` and multi-touch gestures (pinch/zoom), rendering purely with `<view>`, `<text>`, and `<button>`.
