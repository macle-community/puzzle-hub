<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import {
  blockedAt, generate, headPoints, removeArrow, reset, sizeForLevel,
  tipAt, trackPoints, type Arrow, type Puzzle,
} from './engine'

interface Look { offset: number; busy: boolean; gone: boolean; bad: boolean; hint: boolean }

const level = ref(62)
const puzzle = ref<Puzzle>({ w: 1, h: 1, grid: [], arrows: [] })
const looks = ref<Look[]>([])
const hearts = ref(3)
const hints = ref(3)
const guides = ref(false)
const dark = ref(false)
const zoom = ref(100)
const menu = ref(false)
const view = ref<HTMLElement>()
const size = ref({ w: 300, h: 500 })
let game = 0 // cancels animations from an old board

const won = computed(() => puzzle.value.arrows.length > 0 && puzzle.value.arrows.every(a => !a.alive))
const settled = computed(() => looks.value.every((l, i) => puzzle.value.arrows[i].alive || l.gone))

const boardStyle = computed(() => {
  const { w, h } = puzzle.value
  const unit = Math.min((size.value.w - 24) / (w + 1), (size.value.h - 24) / (h + 1)) * zoom.value / 100
  return { width: `${unit * (w + 1)}px`, height: `${unit * (h + 1)}px` }
})

function restart() {
  game++
  reset(puzzle.value)
  looks.value = puzzle.value.arrows.map(() => ({ offset: 0, busy: false, gone: false, bad: false, hint: false }))
  hearts.value = 3
  hints.value = 3
  menu.value = false
}

function load(n: number) {
  level.value = Math.max(1, n)
  try { localStorage.setItem('arrow-level', String(level.value)) } catch {}
  const { w, h } = sizeForLevel(level.value)
  puzzle.value = generate(w, h)
  zoom.value = 100
  restart()
}

function animate(ms: number, frame: (t: number) => void, done: () => void) {
  const id = game
  const start = performance.now()
  const step = (now: number) => {
    if (id !== game) return
    const t = Math.min(1, Math.max(0, (now - start) / ms))
    frame(t)
    if (t < 1) requestAnimationFrame(step)
    else done()
  }
  requestAnimationFrame(step)
}

function tap(a: Arrow) {
  const look = looks.value[a.id]
  if (!a.alive || look.busy || hearts.value <= 0) return
  const stop = blockedAt(puzzle.value, a)
  look.busy = true
  look.hint = false

  if (stop < 0) {
    removeArrow(puzzle.value, a)
    look.bad = false
    const distance = a.ray.length + a.cells.length + 2
    animate(180 + distance * 18, t => (look.offset = distance * t * t), () => (look.gone = true))
    return
  }

  hearts.value--
  look.bad = true
  navigator.vibrate?.(80)
  animate(320, t => (look.offset = (stop + 0.4) * Math.sin(Math.PI * t)), () => {
    look.offset = 0
    look.busy = false
  })
}

async function showHint() {
  if (!hints.value || looks.value.some((l, i) => l.hint && puzzle.value.arrows[i].alive)) return
  const a = puzzle.value.arrows.find(a => a.alive && blockedAt(puzzle.value, a) < 0)
  if (!a) return
  hints.value--
  looks.value[a.id].hint = true
  await nextTick()
  view.value?.querySelector(`[data-id="${a.id}"]`)?.scrollIntoView({ block: 'center', inline: 'center' })
}

let observer: ResizeObserver | undefined

onMounted(() => {
  dark.value = matchMedia('(prefers-color-scheme: dark)').matches
  observer = new ResizeObserver(([entry]) => {
    const { inlineSize, blockSize } = entry.borderBoxSize[0]
    size.value = { w: inlineSize, h: blockSize }
  })
  observer.observe(view.value!)
  let saved = 62
  try { saved = Number(localStorage.getItem('arrow-level')) || 62 } catch {}
  load(saved)
})

onUnmounted(() => {
  game++
  observer?.disconnect()
})
</script>

<template>
  <div class="game" :class="{ dark }">
    <header>
      <div>
        <button aria-label="Settings" @click="menu = true">⚙️</button>
        <button aria-label="Toggle dark mode" @click="dark = !dark">🌙</button>
      </div>
      <div class="title">
        Level {{ level }}
        <div class="hearts">{{ '♥'.repeat(hearts) + '♡'.repeat(3 - hearts) }}</div>
      </div>
      <span />
    </header>

    <main ref="view">
      <svg :viewBox="`-1 -1 ${puzzle.w + 1} ${puzzle.h + 1}`" :style="boardStyle">
        <template v-if="guides">
          <template v-for="a in puzzle.arrows" :key="a.id">
            <line
              v-if="a.alive" class="guide"
              :x1="a.cells[0][0]" :y1="a.cells[0][1]"
              :x2="tipAt(a, puzzle.w + puzzle.h)[0]" :y2="tipAt(a, puzzle.w + puzzle.h)[1]"
            />
          </template>
        </template>

        <template v-for="(look, i) in looks" :key="i">
          <g
            v-if="!look.gone" :data-id="i"
            class="arrow" :class="{ bad: look.bad, hint: look.hint, leaving: !puzzle.arrows[i].alive }"
          >
            <polyline
              class="line"
              :points="trackPoints(puzzle.arrows[i], look.offset)"
              :stroke-dasharray="`${puzzle.arrows[i].cells.length - 1} 999`"
              :stroke-dashoffset="-look.offset"
            />
            <polygon :points="headPoints(puzzle.arrows[i], look.offset)" />
            <polyline class="hit" :points="trackPoints(puzzle.arrows[i], 0)" @click="tap(puzzle.arrows[i])" />
          </g>
        </template>
      </svg>
    </main>

    <footer>
      <button :disabled="!hints" @click="showHint">💡 {{ hints }}</button>
      <button aria-label="Zoom out" @click="zoom = Math.max(100, zoom - 25)">−</button>
      <input v-model.number="zoom" type="range" min="100" max="300" aria-label="Zoom">
      <button aria-label="Zoom in" @click="zoom = Math.min(300, zoom + 25)">+</button>
      <button :class="{ on: guides }" @click="guides = !guides">＃ Lines</button>
    </footer>

    <div v-if="menu || hearts === 0 || (won && settled)" class="modal">
      <div class="card">
        <template v-if="hearts === 0">
          <h2>Out of hearts 💔</h2>
          <button @click="restart">Retry this level</button>
          <button @click="load(level)">New layout</button>
        </template>
        <template v-else-if="won">
          <h2>Level cleared! 🎉</h2>
          <button @click="load(level + 1)">Next level</button>
        </template>
        <template v-else>
          <h2>Settings</h2>
          <button @click="menu = false">Resume</button>
          <button @click="restart">Restart level</button>
          <button @click="load(level - 1)">Previous level</button>
          <button @click="load(level + 1)">Skip level</button>
          <button @click="load(1)">Start from level 1</button>
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
.game {
  --bar: #bccbf5; --bg: #eef0f9; --ink: #14163a; --btn: #fff;
  display: flex; flex-direction: column; height: 100dvh;
  background: var(--bg); color: var(--ink);
  font-family: Fredoka, system-ui, sans-serif; user-select: none;
}
.game.dark { --bar: #252c4d; --bg: #12142a; --ink: #dfe3ff; --btn: #353d66; }
header, footer { background: var(--bar); padding: 10px 14px; display: flex; align-items: center; gap: 10px; }
header { display: grid; grid-template-columns: 1fr auto 1fr; }
.title { text-align: center; font-size: 22px; font-weight: 700; }
.hearts { color: #f86358; font-size: 26px; letter-spacing: 3px; }
button { font: inherit; color: var(--ink); background: var(--btn); border: 0; border-radius: 12px; min-width: 44px; height: 44px; cursor: pointer; }
button:disabled { opacity: .45; }
button.on { background: #2fbf68; color: #fff; }
main { flex: 1; min-height: 0; overflow: auto; display: flex; padding: 12px; }
svg { margin: auto; flex: none; }
input { flex: 1; min-width: 0; }
.arrow { cursor: pointer; color: var(--ink); }
.line { fill: none; stroke: currentColor; stroke-width: .2; stroke-linejoin: round; }
.hit { fill: none; stroke: transparent; stroke-width: .95; pointer-events: stroke; }
polygon { fill: currentColor; }
.bad { color: #f86358; }
.hint { color: #2fbf68; animation: pulse .6s infinite alternate; }
.leaving { pointer-events: none; }
.leaving .hit { display: none; }
.guide { stroke: #7a86a8; stroke-width: .05; stroke-dasharray: .2 .2; opacity: .6; pointer-events: none; }
.modal { position: fixed; inset: 0; display: grid; place-items: center; background: #0008; }
.card { display: grid; gap: 10px; width: min(280px, 85vw); padding: 24px; border-radius: 20px; background: var(--bg); text-align: center; }
h2 { margin: 0; }
@keyframes pulse { to { opacity: .35; } }
</style>
