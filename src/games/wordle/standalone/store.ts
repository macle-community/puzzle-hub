/**
 * @fileoverview Per-game local storage wrapper for wordle standalone.
 * Storage key: ethio_wordle_v1
 */

import { GameStore } from "../../template/standalone/store";

export const wordleStore = new GameStore("wordle");

export default wordleStore;
