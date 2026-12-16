/**
 * @fileoverview Game plugin registry.
 *
 * Each game subpackage exports an `index.ts` with a `gamePlugin` that conforms
 * to `IGameComponentPlugin`. This file aggregates them so the play host can
 * iterate instead of using hard-coded `v-else-if` chains (Open/Closed Principle).
 *
 * To add a new game, create its subpackage and add one import line here.
 */

import type { IGameComponentPlugin } from "../contracts";

// Individual game plugins (uncomment as each game is migrated to the new pattern)
// import { gamePlugin as g2048Plugin } from "./g2048/index";
// import { gamePlugin as watersortPlugin } from "./watersort/index";
// import { gamePlugin as block1010Plugin } from "./block1010/index";
// import { gamePlugin as woodblockPlugin } from "./woodblock/index";
// import { gamePlugin as flowfreePlugin } from "./flowfree/index";
// import { gamePlugin as tencrushPlugin } from "./tencrush/index";
// import { gamePlugin as link2248Plugin } from "./link2248/index";
// import { gamePlugin as nonogramPlugin } from "./nonogram/index";
// import { gamePlugin as sumbreakPlugin } from "./sumbreak/index";
// import { gamePlugin as tangoPlugin } from "./tango/index";
// import { gamePlugin as wordpathPlugin } from "./wordpath/index";
// import { gamePlugin as wordlePlugin } from "./wordle/index";
// import { gamePlugin as zipPlugin } from "./zip/index";
// import { gamePlugin as arrowescapePlugin } from "./arrowescape/index";
// import { gamePlugin as roundaboutPlugin } from "./roundabout/index";
// import { gamePlugin as ludoarenaPlugin } from "./ludoarena/index";

export const gamePlugins: readonly IGameComponentPlugin[] = [
  // g2048Plugin,
  // watersortPlugin,
  // block1010Plugin,
  // woodblockPlugin,
  // flowfreePlugin,
  // tencrushPlugin,
  // link2248Plugin,
  // nonogramPlugin,
  // sumbreakPlugin,
  // tangoPlugin,
  // wordpathPlugin,
  // wordlePlugin,
  // zipPlugin,
  // arrowescapePlugin,
  // roundaboutPlugin,
  // ludoarenaPlugin,
] as const;

export function findGamePlugin(id: string): IGameComponentPlugin | undefined {
  return gamePlugins.find((p) => p.id === id);
}

export const gameIds: readonly string[] = gamePlugins.map((p) => p.id);
