/**
 * @fileoverview Game Zone plugin registration for tencrush.
 */

import type { IGameComponentPlugin, IGameEngine, IGamePersistence, IHaptics } from "@/games/contracts";
import { TenCrushStandalone } from "./standalone/index.vue";
import { TenCrushEngineAdapter } from "./useTenCrushGame";
import { UniStoragePersistence } from "@/infrastructure/uniAdapters";
import { UniHaptics } from "@/infrastructure/uniAdapters";

export const gamePlugin: IGameComponentPlugin = {
  id: "tencrush",
  component: TenCrushStandalone as unknown as typeof import("vue").DefineComponent,
  createEngine: () =>
    new TenCrushEngineAdapter() as IGameEngine<import("./types").TenCrushState>,
  createPersistence: () =>
    new UniStoragePersistence("tencrush") as IGamePersistence,
  createHaptics: () => new UniHaptics() as IHaptics,
};
