/**
 * @fileoverview Game Zone plugin registration for wordpath.
 */

import type { IGameComponentPlugin, IGameEngine, IGamePersistence, IHaptics } from "@/games/contracts";
import { WordPathStandalone } from "./standalone/index.vue";
import { WordPathEngineAdapter } from "./useWordPathGame";
import { UniStoragePersistence } from "@/infrastructure/uniAdapters";
import { UniHaptics } from "@/infrastructure/uniAdapters";

export const gamePlugin: IGameComponentPlugin = {
  id: "wordpath",
  component: WordPathStandalone as unknown as typeof import("vue").DefineComponent,
  createEngine: () =>
    new WordPathEngineAdapter() as IGameEngine<import("./types").WordPathState>,
  createPersistence: () =>
    new UniStoragePersistence("wordpath") as IGamePersistence,
  createHaptics: () => new UniHaptics() as IHaptics,
};
