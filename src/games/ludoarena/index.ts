/**
 * @fileoverview Game Zone plugin registration for ludoarena.
 */

import type { IGameComponentPlugin, IGameEngine, IGamePersistence, IHaptics, IAudio } from "@/games/contracts";
import { LudoArenaStandalone } from "./standalone/index.vue";
import { LudoArenaEngineAdapter } from "./useLudoArenaGame";
import { UniStoragePersistence } from "@/infrastructure/uniAdapters";
import { UniHaptics } from "@/infrastructure/uniAdapters";
import { UniAudio } from "@/infrastructure/uniAdapters";

export const gamePlugin: IGameComponentPlugin = {
  id: "ludoarena",
  component: LudoArenaStandalone as unknown as typeof import("vue").DefineComponent,
  createEngine: () =>
    new LudoArenaEngineAdapter() as IGameEngine<any>,
  createPersistence: () =>
    new UniStoragePersistence("ludoarena") as IGamePersistence,
  createHaptics: () => new UniHaptics() as IHaptics,
  createAudio: () => new UniAudio() as IAudio,
};
