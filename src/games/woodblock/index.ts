/**
 * @fileoverview Game Zone plugin registration for woodblock.
 */

import type { IGameComponentPlugin, IGameEngine, IGamePersistence, IHaptics } from "@/games/contracts";
import { WoodBlockStandalone } from "./standalone/index.vue";
import { WoodBlockEngineAdapter } from "./useWoodBlockGame";
import { UniStoragePersistence } from "@/infrastructure/uniAdapters";
import { UniHaptics } from "@/infrastructure/uniAdapters";

export const gamePlugin: IGameComponentPlugin = {
  id: "woodblock",
  component: WoodBlockStandalone as unknown as typeof import("vue").DefineComponent,
  createEngine: () =>
    new WoodBlockEngineAdapter() as IGameEngine<import("./types").WoodBlockState>,
  createPersistence: () =>
    new UniStoragePersistence("woodblock") as IGamePersistence,
  createHaptics: () => new UniHaptics() as IHaptics,
};
