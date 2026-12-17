/**
 * @fileoverview Game Zone plugin registration for block1010.
 */

import type { IGameComponentPlugin, IGameEngine, IGamePersistence, IHaptics } from "@/games/contracts";
import { Block1010Standalone } from "./standalone/index.vue";
import { Block1010EngineAdapter } from "./useBlock1010Game";
import { UniStoragePersistence } from "@/infrastructure/uniAdapters";
import { UniHaptics } from "@/infrastructure/uniAdapters";

export const gamePlugin: IGameComponentPlugin = {
  id: "block1010",
  component: Block1010Standalone as unknown as typeof import("vue").DefineComponent,
  createEngine: () =>
    new Block1010EngineAdapter() as IGameEngine<import("./types").Block1010State>,
  createPersistence: () =>
    new UniStoragePersistence("block1010") as IGamePersistence,
  createHaptics: () => new UniHaptics() as IHaptics,
};
