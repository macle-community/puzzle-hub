/**
 * @fileoverview Game Zone plugin registration for roundabout.
 */

import type { IGameComponentPlugin, IGameEngine, IGamePersistence, IHaptics, IAudio } from "@/games/contracts";
import { RoundaboutStandalone } from "./standalone/index.vue";
import { RoundaboutEngineAdapter } from "./useRoundaboutGame";
import { UniStoragePersistence } from "@/infrastructure/uniAdapters";
import { UniHaptics } from "@/infrastructure/uniAdapters";
import { UniAudio } from "@/infrastructure/uniAdapters";

export const gamePlugin: IGameComponentPlugin = {
  id: "roundabout",
  component: RoundaboutStandalone as unknown as typeof import("vue").DefineComponent,
  createEngine: () =>
    new RoundaboutEngineAdapter() as IGameEngine<any>,
  createPersistence: () =>
    new UniStoragePersistence("roundabout") as IGamePersistence,
  createHaptics: () => new UniHaptics() as IHaptics,
  createAudio: () => new UniAudio() as IAudio,
};
