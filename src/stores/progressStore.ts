import { defineStore } from "pinia";
import { ref, computed } from "vue";
import { GAME_REGISTRY } from "@/constants/games";
import type { GameId } from "@/types/game";
import { readStorage, writeStorage } from "@/utils/storage";
import { useWalletStore } from "./walletStore";

export interface GameRecord {
  highScore: number;
  highestLevel: number;
  savedState: unknown | null;
  updatedAt: string;
}

interface PersistedProgress {
  records: Partial<Record<GameId, GameRecord>>;
  dailyCompletedDate: string | null;
}

const STORAGE_KEY = "ethio_puzzle_progress_v1";
const DAILY_REWARD_COINS = 15;

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Deterministic daily game selection based on current calendar date.
 */
function getDailyGameForDate(dateStr: string): GameId {
  let hash = 0;
  for (let i = 0; i < dateStr.length; i += 1) {
    hash = (hash * 31 + dateStr.charCodeAt(i)) >>> 0;
  }
  return GAME_REGISTRY[hash % GAME_REGISTRY.length].id;
}

/**
 * Manages per-game high scores, unlocked levels, offline auto-save state,
 * and Daily Challenge completion rewards.
 */
export const useProgressStore = defineStore("progress", () => {
  const initial = readStorage<PersistedProgress>(STORAGE_KEY, {
    records: {},
    dailyCompletedDate: null,
  });

  const records = ref<Partial<Record<GameId, GameRecord>>>(initial.records);
  const dailyCompletedDate = ref<string | null>(initial.dailyCompletedDate);

  function persist(): void {
    writeStorage<PersistedProgress>(STORAGE_KEY, {
      records: records.value,
      dailyCompletedDate: dailyCompletedDate.value,
    });
  }

  const dailyGameId = computed<GameId>(() => getDailyGameForDate(todayIsoDate()));

  const isDailyCompletedToday = computed(
    () => dailyCompletedDate.value === todayIsoDate()
  );

  function getRecord(gameId: GameId): GameRecord {
    return (
      records.value[gameId] ?? {
        highScore: 0,
        highestLevel: 1,
        savedState: null,
        updatedAt: new Date().toISOString(),
      }
    );
  }

  function saveGameState<T>(
    gameId: GameId,
    state: T,
    score: number,
    level = 1
  ): void {
    const prev = getRecord(gameId);
    records.value[gameId] = {
      highScore: Math.max(prev.highScore, score),
      highestLevel: Math.max(prev.highestLevel, level),
      savedState: state,
      updatedAt: new Date().toISOString(),
    };
    persist();
  }

  function clearSavedState(gameId: GameId): void {
    const prev = getRecord(gameId);
    records.value[gameId] = {
      ...prev,
      savedState: null,
      updatedAt: new Date().toISOString(),
    };
    persist();
  }

  function tryClaimDailyReward(gameId: GameId): boolean {
    const today = todayIsoDate();
    if (gameId !== dailyGameId.value || dailyCompletedDate.value === today) {
      return false;
    }
    dailyCompletedDate.value = today;
    persist();
    useWalletStore().addCoins(DAILY_REWARD_COINS, "DAILY_REWARD");
    return true;
  }

  return {
    records,
    dailyGameId,
    isDailyCompletedToday,
    getRecord,
    saveGameState,
    clearSavedState,
    tryClaimDailyReward,
  };
});
