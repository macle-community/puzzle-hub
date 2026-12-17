#!/usr/bin/env node
/**
 * @fileoverview Build a single game for standalone production deployment.
 *
 * Usage:
   node scripts/build-game.js <gameid>
 *
 * This script:
 * 1. Validates the game has standalone files
 * 2. Copies standalone/* to a temporary build directory
 * 3. Runs vite build with the game's manifest.json
 * 4. Outputs to dist/games/<gameid>/
 */

import fs from "fs";
import path from "path";
import { execSync } from "child_process";

const ROOT = process.cwd();
const GAME_ID = process.argv[2];

if (!GAME_ID) {
  console.error("Usage: node scripts/build-game.js <gameid>");
  console.error("Example: node scripts/build-game.js g2048");
  process.exit(1);
}

const GAMES_DIR = path.join(ROOT, "src/games");
const GAME_DIR = path.join(GAMES_DIR, GAME_ID);
const STANDALONE_DIR = path.join(GAME_DIR, "standalone");
const BUILD_DIR = path.join(ROOT, "dist", "games", GAME_ID);
const TMP_BUILD = path.join(ROOT, ".tmp-build", GAME_ID);

function fail(msg) {
  console.error(`✗ ${msg}`);
  process.exit(1);
}

// Validate game exists
if (!fs.existsSync(GAME_DIR)) {
  fail(`Game directory not found: ${GAME_DIR}`);
}

// Validate standalone directory
if (!fs.existsSync(STANDALONE_DIR)) {
  fail(`Standalone directory not found: ${STANDALONE_DIR}`);
}

// Validate required standalone files
const REQUIRED = ["main.ts", "App.vue", "pages.json", "manifest.json", "index.vue"];
for (const f of REQUIRED) {
  if (!fs.existsSync(path.join(STANDALONE_DIR, f))) {
    fail(`Missing required standalone file: standalone/${f}`);
  }
}

// Read manifest and validate appid
const manifestPath = path.join(STANDALONE_DIR, "manifest.json");
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
if (!manifest.appid || manifest.appid === "") {
  fail(`manifest.json must have a non-empty appid for ${GAME_ID}`);
}
if (manifest.appid === "touristappid") {
  fail(`manifest.json appid cannot be the default "touristappid" for ${GAME_ID}`);
}

console.log(`Building ${GAME_ID} (appid: ${manifest.appid})...`);

// Clean and create temp build directory
if (fs.existsSync(TMP_BUILD)) {
  fs.rmSync(TMP_BUILD, { recursive: true });
}
fs.mkdirSync(TMP_BUILD, { recursive: true });

// Copy standalone files
fs.cpSync(STANDALONE_DIR, TMP_BUILD, { recursive: true });

// Create a temporary vite config for this game
const viteConfig = `
import { defineConfig } from "vite";
import uni from "@dcloudio/vite-plugin-uni";

export default defineConfig({
  plugins: [uni()],
});
`;
fs.writeFileSync(path.join(TMP_BUILD, "vite.config.ts"), viteConfig);

// Create package.json for the build directory
const pkg = {
  name: `ethio-game-${GAME_ID}`,
  version: manifest.versionName || "1.0.0",
  private: true,
  scripts: {
    "build:weixin": "uni build -p mp-weixin",
    "dev:weixin": "uni -p mp-weixin",
  },
};
fs.writeFileSync(
  path.join(TMP_BUILD, "package.json"),
  JSON.stringify(pkg, null, 2)
);

// Create symlink to node_modules so vite can resolve deps
const tmpNodeModules = path.join(TMP_BUILD, "node_modules");
const rootNodeModules = path.join(ROOT, "node_modules");
try {
  if (!fs.existsSync(tmpNodeModules)) {
    fs.symlinkSync(rootNodeModules, tmpNodeModules, "dir");
  }
} catch {
  // symlink may fail on some systems, that's ok
}

// Run vite build inside the temp directory
try {
  execSync(
    `cd "${TMP_BUILD}" && npx uni build -p mp-weixin`,
    { stdio: "inherit", timeout: 300000 }
  );
} catch (err) {
  fail(`Build failed for ${GAME_ID}: ${err.message}`);
}

// Copy output to dist/games/<gameid>
if (fs.existsSync(BUILD_DIR)) {
  fs.rmSync(BUILD_DIR, { recursive: true });
}
fs.mkdirSync(path.dirname(BUILD_DIR), { recursive: true });

// The uni build outputs to dist/ inside TMP_BUILD
const buildOutput = path.join(TMP_BUILD, "dist");
if (fs.existsSync(buildOutput)) {
  fs.cpSync(buildOutput, BUILD_DIR, { recursive: true });
  console.log(`✓ ${GAME_ID} built successfully → dist/games/${GAME_ID}/`);
} else {
  // Try common uni output locations
  const possible = [path.join(TMP_BUILD, "dist", "mp-weixin"), path.join(TMP_BUILD, "dist")];
  let found = false;
  for (const p of possible) {
    if (fs.existsSync(p)) {
      fs.cpSync(p, BUILD_DIR, { recursive: true });
      console.log(`✓ ${GAME_ID} built successfully → dist/games/${GAME_ID}/`);
      found = true;
      break;
    }
  }
  if (!found) {
    fail(`Could not find build output for ${GAME_ID}`);
  }
}

// Cleanup temp
fs.rmSync(TMP_BUILD, { recursive: true });

console.log(`\n${GAME_ID} is ready for independent WeChat Mini Program deployment.`);
console.log(`AppID: ${manifest.appid}`);
console.log(`Output: dist/games/${GAME_ID}/`);
