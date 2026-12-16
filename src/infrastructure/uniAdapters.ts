/**
 * @fileoverview Layer 1 infrastructure adapters.
 *
 * These wrap uni-app APIs so domain and application layers never call
 * uni.* directly. This makes H5/WeChat portability and unit testing possible.
 */

import type { IHaptics, IAudio, IGamePersistence } from "@/games/contracts";

/** ---------------------------------------------------------------------------
 *  Haptics Adapter
 * --------------------------------------------------------------------------*/

let lastVibrate = 0;

export class UniHaptics implements IHaptics {
  vibrate(minMs = 100): void {
    const now = Date.now();
    if (now - lastVibrate < minMs) return;
    lastVibrate = now;
    // #ifdef MP-WEIXIN
    try {
      uni.vibrateShort({});
    } catch {
      /* no-op */
    }
    // #endif
  }
}

/** ---------------------------------------------------------------------------
 *  Audio Adapter
 * --------------------------------------------------------------------------*/

export class UniAudio implements IAudio {
  play(event: string): void {
    // #ifdef MP-WEIXIN
    try {
      const audio = uni.createInnerAudioContext();
      audio.src = `/static/sounds/${event}.wav`;
      audio.play();
    } catch {
      /* no-op */
    }
    // #endif
  }
}

/** ---------------------------------------------------------------------------
 *  Persistence Adapter
 * --------------------------------------------------------------------------*/

import { readStorage, writeStorage } from "@/utils/storage";

export class UniStoragePersistence implements IGamePersistence {
  private readonly prefix: string;

  constructor(prefix = "ethio_game_") {
    this.prefix = prefix;
  }

  private key(gameId: string): string {
    return `${this.prefix}${gameId}`;
  }

  load<T>(gameId: string): T | null {
    try {
      const raw = readStorage(this.key(gameId), null);
      return raw ?? null;
    } catch {
      return null;
    }
  }

  save<T>(gameId: string, state: T, score: number, level?: number): void {
    try {
      writeStorage(this.key(gameId), {
        state,
        score,
        level,
        updatedAt: new Date().toISOString(),
      });
    } catch {
      /* storage quota errors are non-fatal */
    }
  }

  flush(): void {
    // uni.getStorageSync is synchronous; nothing to flush
  }

  clear(gameId: string): void {
    try {
      uni.removeStorageSync({ key: this.key(gameId) });
    } catch {
      /* no-op */
    }
  }
}
