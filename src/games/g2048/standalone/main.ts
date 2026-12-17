/**
 * @fileoverview Standalone entry point for g2048.
 *
 * Independent WeChat Mini Program deployment. No dependency on Game Zone
 * shell, Pinia stores, or shared components.
 */

import { createSSRApp } from "vue";
import App from "./App.vue";

export function createApp() {
  const app = createSSRApp(App);
  return { app };
}
