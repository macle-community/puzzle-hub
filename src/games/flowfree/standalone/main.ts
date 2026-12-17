/**
 * @fileoverview Standalone entry point for flowfree.
 */

import { createSSRApp } from "vue";
import App from "./App.vue";

export function createApp() {
  const app = createSSRApp(App);
  return { app };
}
