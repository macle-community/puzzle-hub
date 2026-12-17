/**
 * @fileoverview Game Zone plugin registration for link2248.
 */

import type { IGameComponentPlugin, IGameEngine, IGamePersistence, IHaptics } from "@/games/contracts";
import { Link2248Standalone } from "./standalone/index.vue";
import { Link2248EngineAdapter } from "./useLink2248Game";
import { UniStoragePersistence } from "@/infrastructure/uniAdapters";
import { UniHaptics } from "@/infrastructure/uniAdapters";

export const gamePlugin: IGameComponentPlugin = {
  id: "link2248",
  component: Link2248Standalone as unknown as typeof import("vue").DefineComponent,
  createEngine: () =>
    new Link2248EngineAdapter() as IGameEngine<import("./types").Link2248State>,
  createPersistence: () =>
    new UniStoragePersistence("link2248") as IGamePersistence,
  createHaptics: () => new UniHaptics() as IHaptics,
};
