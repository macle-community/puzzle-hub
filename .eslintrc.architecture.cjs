/**
 * @fileoverview ESLint rules for architectural enforcement.
 * Merge these into your project's .eslintrc.cjs or eslint.config.js.
 */

module.exports = {
  rules: {
    // -----------------------------------------------------------------------
    // Layer 2 (Domain): engines must not import Vue, Pinia, or uni-app
    // -----------------------------------------------------------------------
    "no-restricted-imports": [
      "error",
      {
        patterns: [
          {
            group: ["@dcloudio/uni-app", "@dcloudio/uni-mp-weixin", "@dcloudio/uni-h5"],
            message:
              "Layer 2 (domain/engine) files must not import uni-app. Use Layer 1 infrastructure adapters instead.",
          },
          {
            group: ["pinia", "vue"],
            message:
              "Layer 2 (domain/engine) files must not import Pinia or Vue. Keep engines pure TypeScript.",
          },
        ],
      },
    ],

    // -----------------------------------------------------------------------
    // Layer 4 (Presentation): game components must not import Pinia stores
    // -----------------------------------------------------------------------
    "import/no-restricted-paths": [
      "error",
      {
        zones: [
          {
            target: ["./src/games/**/*.vue"],
            allow: [
              "../utils/perf",
              "../types/game",
              "../contracts",
              "./engine",
              "./types",
              "./use*",
              "vue-i18n",
              "@dcloudio/uni-ui",
            ],
            message:
              "Game components must not import Pinia stores directly. Use composables (use<Game>Game) instead.",
          },
          {
            target: ["./src/games/**/engine.ts"],
            allow: [],
            message:
              "Engine files must not import anything outside Layer 2 contracts/types.",
          },
        ],
      },
    ],

    // -----------------------------------------------------------------------
    // Forbid direct uni.* API calls in game components without platform guard
    // -----------------------------------------------------------------------
    "no-restricted-syntax": [
      "error",
      {
        selector: "CallExpression[callee.object.name='uni']",
        message:
          "Direct uni.* API calls are forbidden in game components. Use infrastructure adapters (IHaptics, IAudio, IGamePersistence) instead.",
      },
    ],
  },
};
