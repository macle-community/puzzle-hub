/**
 * @fileoverview Game Zone plugin registration for flowfree.
 */

import type { IGameComponentPlugin, IGameEngine, IGamePersistence, IHaptics } from "@/games/contracts";
import { FlowFreeStandalone } from "./standalone/index.vue";
import { FlowFreeEngineAdapter } from "./useFlowFreeGame";
import { UniStoragePersistence } from "@/infrastructure/uniAdapters";
import { UniHaptics } from "@/infrastructure/uniAdapters";

export const gamePlugin: IGameComponentPlugin = {
  id: "flowfree",
  component: FlowFreeStandalone as unknown as typeof import("vue").DefineComponent,
  createEngine: () =>
    new FlowFreeEngineAdapter() as IGameEngine<import("./types").FlowFreeState>,
  createPersistence: () =>
    new UniStoragePersistence("flowfree") as IGamePersistence,
  createHaptics: () => new UniHaptics() as IHaptics,
};
