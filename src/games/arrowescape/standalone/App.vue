<script setup>
import { onLaunch } from "@dcloudio/uni-app";

onLaunch(() => {
  // Standalone arrowescape initialization — no shared stores, no Game Zone shell
});
</script>

<template>
  <view class="app-container">
    <!-- Pages rendered by uni-app based on pages.json -->
  </view>
</template>

<style>
.app-container {
  background-color: #f8fafc;
  color: #0f172a;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto,
    "Helvetica Neue", Arial, sans-serif;
  box-sizing: border-box;
}

view,
text,
button {
  box-sizing: border-box;
}
</style>
