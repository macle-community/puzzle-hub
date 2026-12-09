import { defineConfig } from "vite";
import uni from "@dcloudio/vite-plugin-uni";
import uniMacle from "@macle-community/uni-mp";

const isMacle = process.env.UNI_CUSTOM_PLATFORM === "mp-macle";

export default defineConfig({
  plugins: [
    uni(),
    ...(isMacle
      ? [
        uniMacle({
          isAutoOpenReport: false,
        }),
      ]
      : []),
  ],
});
