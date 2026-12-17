/**
 * @fileoverview Per-game local storage wrapper for flowfree standalone.
 * Storage key: ethio_flowfree_v1
 */

import { GameStore } from "../../template/standalone/store";

export const flowfreeStore = new GameStore("flowfree");

export default flowfreeStore;
