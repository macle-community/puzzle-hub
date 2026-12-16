<template>
  <view class="game" @touchstart="onTouch" @touchmove.stop.prevent>
    <view class="board" :style="boardStyle">
      <!-- roads -->
      <view class="road road-exit" />
      <view class="road road-entry" />
      <view class="ring" />
      <view class="lane" />
      <view class="arrow" />
      <text class="count">{{ view.remaining }}</text>

      <view v-for="car in view.cars" :key="car.id" class="car" :style="carStyle(car)">
        <view v-if="car.color === 'blue'" class="glow" />
        <view class="wheels" />
        <view class="body" :class="car.color">
          <view class="glass" />
          <view class="lamp lamp-a" />
          <view class="lamp lamp-b" />
        </view>
      </view>

      <view v-if="view.crash" class="boom" :style="{ left: view.crash.x - 20 + 'px', top: view.crash.y - 20 + 'px' }" />
    </view>

    <view class="badge" :style="{ top: statusBar + 12 + 'px' }">
      <text class="badge-text">Level {{ view.level + 1 }}</text>
    </view>

    <view class="sound" @touchstart.stop @click.stop="muted = !muted">
      <text class="sound-text">{{ muted ? '🔇' : '🔊' }}</text>
    </view>

    <view v-if="panel" class="overlay" @touchstart.stop>
      <text class="title">{{ panel.title }}</text>
      <text class="message">{{ panel.message }}</text>
      <view class="action" @click="play">
        <text class="action-text">{{ panel.button }}</text>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { hapticCooldown } from '@/utils/perf'
import { computed, onMounted, onUnmounted, ref, shallowRef } from 'vue'
import { onHide, onShow } from '@dcloudio/uni-app'
import { BOARD, LEVELS, RoundaboutEngine, type Car, type GameEvent } from './engine'

const emit = defineEmits<{
  (e: 'hud-update', payload: { score: number; level?: number }): void
  (e: 'need-coins'): void
  (e: 'daily-complete'): void
}>()

const STORE_KEY = 'roundabout-level'
const muted = ref(false)

/* ---------- sound and storage ---------- */
const sounds: Partial<Record<GameEvent, UniApp.InnerAudioContext>> = {}

function playSound(event: GameEvent) {
  const audio = sounds[event]
  if (muted.value || !audio) return
  try {
    if (typeof audio.stop === 'function') audio.stop()
    if (typeof audio.play === 'function') audio.play()
  } catch {}
}

function savedLevel(): number {
  try { return Number(uni.getStorageSync(STORE_KEY)) || 0 } catch { return 0 }
}

/* ---------- engine ---------- */
const engine = new RoundaboutEngine(savedLevel(), onGameEvent)
const panel = ref<{ title: string; message: string; button: string } | null>({
  title: 'Roundabout rush',
  message: 'Tap to send the next car. Merge into a gap and get every car out through the green exit.',
  button: 'Play'
})

function snapshot() {
  return {
    level: engine.level,
    remaining: engine.remaining,
    crash: engine.crashPoint,
    cars: engine.cars.map(({ id, x, y, angle, color }) => ({ id, x, y, angle, color }))
  }
}
// the engine is not reactive; the view gets a fresh copy once per frame
const view = shallowRef(snapshot())

let panelTimer: ReturnType<typeof setTimeout> | undefined
function showPanel(title: string, message: string, button: string) {
  // short delay so a late tap does not skip the message
  panelTimer = setTimeout(() => { panel.value = { title, message, button } }, 450)
}

function onGameEvent(event: GameEvent) {
  playSound(event)
  if (event === 'crash') {
    hapticCooldown(true, 200)
    const n = engine.remaining
    showPanel('Crash!', `${n} ${n === 1 ? 'car was' : 'cars were'} still waiting. Watch for a wider gap.`, 'Try again')
  }
  if (event === 'clear') {
    const last = engine.level === LEVELS.length - 1
    const next = last ? 0 : engine.level + 1
    try { uni.setStorageSync(STORE_KEY, next) } catch {}
    emit('hud-update', { score: (engine.level + 1) * 100, level: engine.level + 1 })
    emit('daily-complete')
    showPanel(
      last ? 'You beat every level!' : 'Level clear',
      last ? 'All five roundabouts are empty.' : 'Next one has faster or busier traffic.',
      last ? 'Play again' : 'Next level'
    )
  }
}

function play() {
  if (engine.state === 'cleared') engine.load((engine.level + 1) % LEVELS.length)
  engine.start()
  panel.value = null
  emit('hud-update', { score: engine.level * 100, level: engine.level + 1 })
}

/* ---------- loop: timers work on every platform ---------- */
let timer: ReturnType<typeof setTimeout> | undefined
let last = 0

function loop() {
  const now = Date.now()
  try {
    engine.tick((now - last) / 1000)
    last = now
    view.value = snapshot()
  } finally {
    timer = setTimeout(loop, 16)
  }
}
function resume() {
  if (timer !== undefined) return
  last = Date.now()
  loop()
}
function pause() {
  clearTimeout(timer)
  timer = undefined
}

/* ---------- layout ---------- */
const screen = ref({ width: 375, height: 667 })
const statusBar = ref(0)

function measure() {
  const info = uni.getSystemInfoSync()
  screen.value = { width: info.windowWidth, height: info.windowHeight }
  statusBar.value = info.statusBarHeight || 0
}
measure()

const boardStyle = computed(() => {
  const { width, height } = screen.value
  const scale = Math.min(width / BOARD.width, height / BOARD.height)
  return {
    width: BOARD.width + 'px',
    height: BOARD.height + 'px',
    left: (width - BOARD.width * scale) / 2 + 'px',
    top: (height - BOARD.height * scale) / 2 + 'px',
    transform: `scale(${scale})`
  }
})

function carStyle(car: Pick<Car, 'x' | 'y' | 'angle'>) {
  return { transform: `translate3d(${car.x - 15}px, ${car.y - 7.5}px, 0) rotate(${car.angle}rad)` }
}

/* ---------- input ---------- */
function onTouch() {
  // #ifndef H5
  engine.send()
  // #endif
}

// #ifdef H5
// pointerdown covers mouse and touch with one event
function onPointer(e: PointerEvent) {
  if (!(e.target as HTMLElement).closest('.sound, .overlay')) engine.send()
}
function onKey(e: KeyboardEvent) {
  if (e.code !== 'Space') return
  e.preventDefault()
  if (!e.repeat) engine.send()
}
// #endif

onMounted(() => {
  emit('hud-update', { score: engine.level * 100, level: engine.level + 1 })
  const names: GameEvent[] = ['send', 'exit', 'crash', 'clear']
  for (const name of names) {
    try {
      const audio = uni.createInnerAudioContext()
      if (audio) {
        audio.src = `/static/roundabout/${name}.wav`
        sounds[name] = audio
      }
    } catch {}
  }
  // #ifdef H5
  window.addEventListener('pointerdown', onPointer)
  window.addEventListener('keydown', onKey)
  // #endif
  resume()
})

onUnmounted(() => {
  pause()
  clearTimeout(panelTimer)
  Object.values(sounds).forEach(a => {
    try {
      if (a && typeof a.destroy === 'function') a.destroy()
    } catch {}
  })
  // #ifdef H5
  window.removeEventListener('pointerdown', onPointer)
  window.removeEventListener('keydown', onKey)
  // #endif
})

onShow(resume)
onHide(pause)
</script>

<style scoped>
:host { width: 100%; height: 100%; flex: 1; display: flex; flex-direction: column; }
.game { position: relative; width: 100%; flex: 1; min-height: calc(100vh - 48px); height: calc(100vh - 48px); overflow: hidden; background: #10182a; user-select: none; }
/* #ifdef H5 */
.game { touch-action: none; cursor: pointer; }
/* #endif */
.board { position: absolute; transform-origin: 0 0; }
.board view, .board text { box-sizing: border-box; }

.road { position: absolute; left: 125px; width: 43px; background: #334155; }
.road-exit { top: -300px; height: 450px; border-left: 3px solid #2fd673; border-right: 3px solid #2fd673; }
.road-entry { top: 386px; height: 540px; }
.ring { position: absolute; left: 53px; top: 142px; width: 256px; height: 256px; border: 43px solid #334155; border-radius: 50%; }
.lane { position: absolute; left: 73px; top: 162px; width: 216px; height: 216px; border: 2px dashed #64748b; border-radius: 50%; opacity: .7; }
.arrow { position: absolute; left: 132px; top: 87px; width: 0; height: 0; border-left: 15px solid transparent; border-right: 15px solid transparent; border-bottom: 28px solid rgba(47, 214, 115, .55); }
.count { position: absolute; left: 131px; top: 230px; width: 100px; height: 80px; line-height: 80px; text-align: center; font-size: 66px; font-weight: 800; color: #334155; }

.car { position: absolute; left: 0; top: 0; width: 30px; height: 15px; }
.glow { position: absolute; right: 24px; top: -2px; width: 34px; height: 19px; border-radius: 50%; background: linear-gradient(to left, rgba(96, 200, 255, .5), rgba(96, 200, 255, 0)); }
.wheels { position: absolute; left: 4px; top: -1.5px; width: 22px; height: 18px; border-left: 6px solid #05080f; border-right: 6px solid #05080f; }
.body { position: absolute; left: 0; top: 0; width: 30px; height: 15px; border-radius: 4px; }
.blue { background: #1e90ff; }
.orange { background: #ffa514; }
.green { background: #2fd673; }
.glass { position: absolute; left: 8px; top: 2.5px; width: 13px; height: 10px; border-radius: 3px; background: #0b1222; }
.lamp { position: absolute; right: 0; width: 3px; height: 3px; background: #fff; }
.lamp-a { top: 1.5px; }
.lamp-b { bottom: 1.5px; }
.boom { position: absolute; width: 40px; height: 40px; border-radius: 50%; background: #ffd166; border: 10px solid rgba(255, 77, 77, .8); }

.badge { position: absolute; left: 16px; padding: 8px 14px; border-radius: 20px; background: rgba(255, 255, 255, .08); }
.badge-text { color: #e8eef7; font-size: 14px; font-weight: 700; }
.sound { position: absolute; right: 16px; bottom: 24px; width: 56px; height: 56px; border-radius: 50%; background: rgba(255, 255, 255, .14); display: flex; align-items: center; justify-content: center; }
.sound-text { font-size: 24px; }
.overlay { position: absolute; left: 0; top: 0; right: 0; bottom: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 24px; background: rgba(16, 24, 42, .85); text-align: center; }
.title { color: #e8eef7; font-size: 32px; font-weight: 800; }
.message { margin: 14px 0 20px; max-width: 280px; color: #8fa0b8; font-size: 15px; line-height: 1.5; }
.action { padding: 13px 40px; border-radius: 30px; background: #2fd673; }
.action-text { color: #06210f; font-size: 17px; font-weight: 700; }
</style>
