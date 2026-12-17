/**
 * @fileoverview Standalone game entry point.
 *
 * This file is the entry for independent WeChat Mini Program deployment.
 * It creates a standalone SSR app with NO dependency on Game Zone shell,
 * Pinia stores, or shared components.
 */

import { createSSRApp } from "vue";
import App from "./App.vue";

export function createApp() {
  const app = createSSRApp(App);
  return {
    app,
  };
}
