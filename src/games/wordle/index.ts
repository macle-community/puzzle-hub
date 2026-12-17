/**
 * @fileoverview Game Zone plugin registration for wordle.
 */

import type { IGameComponentPlugin, IGameEngine, IGamePersistence, IHaptics } from "@/games/contracts";
import { WordleStandalone } from "./standalone/index.vue";
import { WordleEngineAdapter } from "./useWordleGame";
import { UniStoragePersistence } from "@/infrastructure/uniAdapters";
import { UniHaptics } from "@/infrastructure/uniAdapters";

export const gamePlugin: IGameComponentPlugin = {
  id: "wordle",
  component: WordleStandalone as unknown as typeof import("vue").DefineComponent,
  createEngine: () =>
    new WordleEngineAdapter() as IGameEngine<import("./types").WordleState>,
  createPersistence: () =>
    new UniStoragePersistence("wordle") as IGamePersistence,
  createHaptics: () => new UniHaptics() as IHaptics,
};
