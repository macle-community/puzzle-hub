/**
 * @fileoverview Per-game local storage wrapper for g2048 standalone.
 *
 * Standalone production games MUST NOT use Pinia stores from src/stores/.
 * Each game manages its own persistence via uni.getStorageSync/setStorageSync.
 * Storage key: ethio_g2048_v1
 */

import { GameStore } from "../../template/standalone/store";

export const g2048Store = new GameStore("g2048");

export default g2048Store;
