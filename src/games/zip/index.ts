/**
 * @fileoverview Game Zone plugin registration for zip.
 */

import type { IGameComponentPlugin, IGameEngine, IGamePersistence, IHaptics } from "@/games/contracts";
import { ZipStandalone } from "./standalone/index.vue";
import { ZipEngineAdapter } from "./useZipGame";
import { UniStoragePersistence } from "@/infrastructure/uniAdapters";
import { UniHaptics } from "@/infrastructure/uniAdapters";

export const gamePlugin: IGameComponentPlugin = {
  id: "zip",
  component: ZipStandalone as unknown as typeof import("vue").DefineComponent,
  createEngine: () =>
    new ZipEngineAdapter() as IGameEngine<import("./types").ZipState>,
  createPersistence: () =>
    new UniStoragePersistence("zip") as IGamePersistence,
  createHaptics: () => new UniHaptics() as IHaptics,
};
