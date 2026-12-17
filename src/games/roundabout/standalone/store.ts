/**
 * @fileoverview Per-game local storage wrapper for roundabout standalone.
 * Storage key: ethio_roundabout_v1
 */

import { GameStore } from "../../template/standalone/store";

export const roundaboutStore = new GameStore("roundabout");

export default roundaboutStore;
