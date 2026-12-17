/**
 * @fileoverview Game Zone plugin registration for sumbreak.
 */

import type { IGameComponentPlugin, IGameEngine, IGamePersistence, IHaptics } from "@/games/contracts";
import { SumBreakStandalone } from "./standalone/index.vue";
import { SumBreakEngineAdapter } from "./useSumBreakGame";
import { UniStoragePersistence } from "@/infrastructure/uniAdapters";
import { UniHaptics } from "@/infrastructure/uniAdapters";

export const gamePlugin: IGameComponentPlugin = {
  id: "sumbreak",
  component: SumBreakStandalone as unknown as typeof import("vue").DefineComponent,
  createEngine: () =>
    new SumBreakEngineAdapter() as IGameEngine<import("./types").SumBreakState>,
  createPersistence: () =>
    new UniStoragePersistence("sumbreak") as IGamePersistence,
  createHaptics: () => new UniHaptics() as IHaptics,
};
