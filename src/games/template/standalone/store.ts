/**
 * @fileoverview Per-game local storage wrapper for standalone games.
 *
 * Standalone production games MUST NOT use Pinia stores from src/stores/.
 * Each game manages its own persistence via uni.getStorageSync/setStorageSync.
 *
 * Usage:
   import { GameStore } from "./store";
   const store = new GameStore("g2048");
   const data = store.load();
   store.save({ score: 100, level: 1 });
 */

import { readStorage, writeStorage } from "@/utils/storage";

export interface GameSaveData {
  score: number;
  level: number;
  savedState: unknown;
  updatedAt: string;
}

export class GameStore {
  private readonly key: string;

  /**
   * @param gameId - Unique game identifier (e.g., "g2048", "watersort").
   *                 Used as the storage key prefix to avoid collisions.
   */
  constructor(gameId: string) {
    this.key = `ethio_${gameId}_v1`;
  }

  /** Load persisted game data. Returns null if none exists. */
  load<T extends GameSaveData = GameSaveData>(): T | null {
    try {
      const raw = readStorage<T>(this.key, null);
      return raw ?? null;
    } catch {
      return null;
    }
  }

  /** Save game data. Storage quota errors are non-fatal. */
  save<T extends GameSaveData>(data: T): void {
    try {
      writeStorage(this.key, {
        ...data,
        updatedAt: new Date().toISOString(),
      });
    } catch {
      // Storage quota or sandbox errors are non-fatal for gameplay continuity
    }
  }

  /** Clear persisted data for this game. */
  clear(): void {
    try {
      uni.removeStorageSync({ key: this.key });
    } catch {
      // no-op
    }
  }

  /** Get the storage key used by this store (for debugging). */
  getKey(): string {
    return this.key;
  }
}
