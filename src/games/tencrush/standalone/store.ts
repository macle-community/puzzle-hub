/**
 * @fileoverview Per-game local storage wrapper for tencrush standalone.
 * Storage key: ethio_tencrush_v1
 */

import { GameStore } from "../../template/standalone/store";

export const tencrushStore = new GameStore("tencrush");

export default tencrushStore;
