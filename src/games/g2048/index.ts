/**
 * @fileoverview Game Zone plugin registration for g2048.
 *
 * Exports IGameComponentPlugin so the Game Zone shell can auto-register
 * this game without v-else-if chains (Open/Closed Principle).
 */

import type { IGameComponentPlugin, IGameEngine, IGamePersistence, IHaptics } from "@/games/contracts";
import { Game2048Standalone } from "./standalone/index.vue";
import { G2048EngineAdapter } from "./useG2048Game";
import { UniStoragePersistence } from "@/infrastructure/uniAdapters";
import { UniHaptics } from "@/infrastructure/uniAdapters";

export const gamePlugin: IGameComponentPlugin = {
  id: "g2048",
  component: Game2048Standalone as unknown as typeof import("vue").DefineComponent,
  createEngine: () => new G2048EngineAdapter() as IGameEngine<import("./types").State2048>,
  createPersistence: () => new UniStoragePersistence("g2048") as IGamePersistence,
  createHaptics: () => new UniHaptics() as IHaptics,
};
