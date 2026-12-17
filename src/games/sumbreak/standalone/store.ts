/**
 * @fileoverview Per-game local storage wrapper for sumbreak standalone.
 * Storage key: ethio_sumbreak_v1
 */

import { GameStore } from "../../template/standalone/store";

export const sumbreakStore = new GameStore("sumbreak");

export default sumbreakStore;
