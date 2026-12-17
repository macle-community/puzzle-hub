/**
 * @fileoverview Per-game local storage wrapper for tango standalone.
 * Storage key: ethio_tango_v1
 */

import { GameStore } from "../../template/standalone/store";

export const tangoStore = new GameStore("tango");

export default tangoStore;
