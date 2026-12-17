/**
 * @fileoverview Game Zone plugin registration for arrowescape.
 */

import type { IGameComponentPlugin, IGameEngine, IGamePersistence, IHaptics } from "@/games/contracts";
import { ArrowEscapeStandalone } from "./standalone/index.vue";
import { ArrowEscapeEngineAdapter } from "./useArrowEscapeGame";
import { UniStoragePersistence } from "@/infrastructure/uniAdapters";
import { UniHaptics } from "@/infrastructure/uniAdapters";

export const gamePlugin: IGameComponentPlugin = {
  id: "arrowescape",
  component: ArrowEscapeStandalone as unknown as typeof import("vue").DefineComponent,
  createEngine: () =>
    new ArrowEscapeEngineAdapter() as IGameEngine<import("./types").Puzzle>,
  createPersistence: () =>
    new UniStoragePersistence("arrowescape") as IGamePersistence,
  createHaptics: () => new UniHaptics() as IHaptics,
};
