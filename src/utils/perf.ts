/**
 * Shared performance utilities for Ethio Game Zone games.
 *
 * These helpers reduce main-thread work on WeChat Mini Programs:
 * - throttle: cap touchmove / resize handlers to ~60Hz
 * - hapticCooldown: prevent vibration spam during rapid actions
 * - dirtySave: batch Pinia/storage writes instead of persisting on every move
 */

/** Call fn at most once per `ms` milliseconds. Returns a cancelable wrapper. */
export function throttle<T extends (...args: any[]) => void>(
  fn: T,
  ms: number
): T & { cancel: () => void; flush: () => void } {
  let last = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const wrapper = ((...args: any[]) => {
    const now = Date.now();
    if (now - last >= ms) {
      last = now;
      fn(...args);
    } else {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        last = Date.now();
        timer = null;
        fn(...args);
      }, ms - (now - last));
    }
  }) as T & { cancel: () => void; flush: () => void };
  wrapper.cancel = () => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  };
  wrapper.flush = () => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
      last = Date.now();
      fn();
    }
  };
  return wrapper;
}

/** Haptic feedback with cooldown to avoid blocking the UI thread. */
let lastHaptic = 0;
export function hapticCooldown(enabled: boolean, minMs = 100): void {
  if (!enabled) return;
  const now = Date.now();
  if (now - lastHaptic < minMs) return;
  lastHaptic = now;
  try {
    uni.vibrateShort({});
  } catch {
    // Ignore on platforms without vibration support (desktop H5)
  }
}

/** Dirty-save helper: batch progressStore writes instead of saving every move. */
export class DirtySaver {
  private dirty = false;
  private pending: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private save: () => void,
    private flushMs = 2000
  ) {}

  mark(): void {
    this.dirty = true;
  }

  flushNow(): void {
    if (!this.dirty) return;
    this.dirty = false;
    if (this.pending) {
      clearTimeout(this.pending);
      this.pending = null;
    }
    this.save();
  }

  schedule(): void {
    if (!this.dirty) return;
    if (this.pending) return;
    this.pending = setTimeout(() => {
      this.pending = null;
      this.flushNow();
    }, this.flushMs);
  }

  cancel(): void {
    if (this.pending) {
      clearTimeout(this.pending);
      this.pending = null;
    }
    this.dirty = false;
  }
}

/** RequestAnimationFrame polyfill for uni-app (WeChat Mini Program + H5). */
export function rafLoop(
  step: (timestamp: number) => void,
  start: boolean = true
): { cancel: () => void } {
  let running = start;
  let id: ReturnType<typeof requestAnimationFrame> | null = null;

  const loop = (timestamp: number) => {
    if (!running) return;
    step(timestamp);
    id = requestAnimationFrame(loop);
  };

  if (start) {
    id = requestAnimationFrame(loop);
  }

  return {
    cancel: () => {
      running = false;
      if (id !== null) {
        cancelAnimationFrame(id);
        id = null;
      }
    },
  };
}
