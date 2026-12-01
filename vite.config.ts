import { defineConfig } from "vite";
import uni from "@dcloudio/vite-plugin-uni";
import uniMacle from "./node_modules/.cache/macle-uni-mp.cjs";

export default defineConfig({
  plugins: [
    uni(),
    uniMacle({
      isAutoOpenReport: false,
    }),
  ],
});
