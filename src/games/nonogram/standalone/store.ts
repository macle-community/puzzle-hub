/**
 * @fileoverview Per-game local storage wrapper for nonogram standalone.
 * Storage key: ethio_nonogram_v1
 */

import { GameStore } from "../../template/standalone/store";

export const nonogramStore = new GameStore("nonogram");

export default nonogramStore;
