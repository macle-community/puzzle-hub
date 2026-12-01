import { defineConfig } from "vite";
import uni from "@dcloudio/vite-plugin-uni";
import uniMacle from "@macle/uni-mp";

export default defineConfig({
  plugins: [
    uni(),
    uniMacle({
      isAutoOpenReport: false,
    }),
  ],
});
