/**
 * @fileoverview Game Zone plugin registration for watersort.
 */

import type { IGameComponentPlugin, IGameEngine, IGamePersistence, IHaptics } from "@/games/contracts";
import { WaterSortStandalone } from "./standalone/index.vue";
import { WaterSortEngineAdapter } from "./useWaterSortGame";
import { UniStoragePersistence } from "@/infrastructure/uniAdapters";
import { UniHaptics } from "@/infrastructure/uniAdapters";

export const gamePlugin: IGameComponentPlugin = {
  id: "watersort",
  component: WaterSortStandalone as unknown as typeof import("vue").DefineComponent,
  createEngine: () =>
    new WaterSortEngineAdapter() as IGameEngine<import("./types").WaterSortState>,
  createPersistence: () =>
    new UniStoragePersistence("watersort") as IGamePersistence,
  createHaptics: () => new UniHaptics() as IHaptics,
};
