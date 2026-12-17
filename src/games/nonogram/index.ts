/**
 * @fileoverview Game Zone plugin registration for nonogram.
 */

import type { IGameComponentPlugin, IGameEngine, IGamePersistence, IHaptics } from "@/games/contracts";
import { NonogramStandalone } from "./standalone/index.vue";
import { NonogramEngineAdapter } from "./useNonogramGame";
import { UniStoragePersistence } from "@/infrastructure/uniAdapters";
import { UniHaptics } from "@/infrastructure/uniAdapters";

export const gamePlugin: IGameComponentPlugin = {
  id: "nonogram",
  component: NonogramStandalone as unknown as typeof import("vue").DefineComponent,
  createEngine: () =>
    new NonogramEngineAdapter() as IGameEngine<import("./types").NonogramState>,
  createPersistence: () =>
    new UniStoragePersistence("nonogram") as IGamePersistence,
  createHaptics: () => new UniHaptics() as IHaptics,
};
