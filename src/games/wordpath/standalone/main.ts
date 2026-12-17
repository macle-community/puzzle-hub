/**
 * @fileoverview Standalone entry point for wordpath.
 */

import { createSSRApp } from "vue";
import App from "./App.vue";

export function createApp() {
  const app = createSSRApp(App);
  return { app };
}
