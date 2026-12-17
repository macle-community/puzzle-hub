/**
 * @fileoverview Game Zone plugin registration for tango.
 */

import type { IGameComponentPlugin, IGameEngine, IGamePersistence, IHaptics } from "@/games/contracts";
import { TangoStandalone } from "./standalone/index.vue";
import { TangoEngineAdapter } from "./useTangoGame";
import { UniStoragePersistence } from "@/infrastructure/uniAdapters";
import { UniHaptics } from "@/infrastructure/uniAdapters";

export const gamePlugin: IGameComponentPlugin = {
  id: "tango",
  component: TangoStandalone as unknown as typeof import("vue").DefineComponent,
  createEngine: () =>
    new TangoEngineAdapter() as IGameEngine<import("./types").TangoState>,
  createPersistence: () =>
    new UniStoragePersistence("tango") as IGamePersistence,
  createHaptics: () => new UniHaptics() as IHaptics,
};
