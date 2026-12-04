import { defineConfig, type Plugin } from "vite";
import uni from "@dcloudio/vite-plugin-uni";
import uniMacle from "./node_modules/.cache/macle-uni-mp.cjs";

/**
 * Prevents @dcloudio/uni-mp-weixin's minified `const ma = [V, U, z, K, q, J]`
 * from shadowing the global Macle `ma` API object in common/vendor.js.
 */
function fixMacleGlobalShadowing(): Plugin {
  return {
    name: "fix-macle-global-shadowing",
    enforce: "post",
    generateBundle(_options, bundle) {
      for (const file of Object.values(bundle)) {
        if (file.type === "chunk" && file.code.includes("const ma = [")) {
          file.code = file.code
            .replace(/const ma = (\[[^\]]+\]);/g, "const _maHooks = $1;")
            .replace(/sa\(o, ma\)/g, "sa(o, _maHooks)");
        }
      }
    },
  };
}

const isMacle = process.env.UNI_CUSTOM_PLATFORM === "mp-macle";

export default defineConfig({
  plugins: [
    uni(),
    ...(isMacle
      ? [
          uniMacle({
            isAutoOpenReport: false,
          }),
          fixMacleGlobalShadowing(),
        ]
      : []),
  ],
});
