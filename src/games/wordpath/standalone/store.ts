/**
 * @fileoverview Per-game local storage wrapper for wordpath standalone.
 * Storage key: ethio_wordpath_v1
 */

import { GameStore } from "../../template/standalone/store";

export const wordpathStore = new GameStore("wordpath");

export default wordpathStore;
