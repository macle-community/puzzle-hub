#!/usr/bin/env node
/**
 * @fileoverview Architecture validation script.
 *
 * Runs in CI to enforce layer boundaries and required file structure for games.
 *
 * Usage:
   node scripts/validate-architecture.js
 */

import fs from "fs";
import path from "path";

const ROOT = path.resolve(process.cwd());
const GAMES_DIR = path.join(ROOT, "src/games");
const REQUIRED_FILES = ["engine.ts", "types.ts", "index.ts"];

const violations = [];

function addViolation(msg) {
  violations.push(msg);
  console.error(`  ✗ ${msg}`);
}

/** Check that engine.ts has no imports from uni-app, pinia, or vue. */
function checkEngineFile(game, enginePath) {
  if (!fs.existsSync(enginePath)) return;
  const content = fs.readFileSync(enginePath, "utf8");

  const forbidden = [
    /from\s+["']@dcloudio\/uni-app["']/,
    /from\s+["']@dcloudio\/uni-mp-weixin["']/,
    /from\s+["']@dcloudio\/uni-h5["']/,
    /from\s+["']pinia["']/,
    /from\s+["']vue["']/,
  ];

  for (const re of forbidden) {
    if (re.test(content)) {
      addViolation(`${game}/engine.ts imports a forbidden module (Layer 2 must be pure TypeScript)`);
      return;
    }
  }
}

/** Check that Vue components don't import Pinia stores directly. */
function checkVueComponent(game, vuePath) {
  const content = fs.readFileSync(vuePath, "utf8");

  if (/from\s+["']@\/stores\//.test(content)) {
    addViolation(`${game}/${path.basename(vuePath)} imports Pinia stores directly. Use composables instead.`);
  }

  if (/uni\./g.test(content) && !content.includes("#ifdef")) {
    addViolation(`${game}/${path.basename(vuePath)} calls uni.* directly without platform guard.`);
  }
}

/** Check that index.ts exports a gamePlugin. */
function checkIndexFile(game, indexPath) {
  if (!fs.existsSync(indexPath)) return;
  const content = fs.readFileSync(indexPath, "utf8");

  if (!/gamePlugin/.test(content)) {
    addViolation(`${game}/index.ts does not export a gamePlugin. Games must auto-register via plugin registry.`);
  }
}

function validate() {
  if (!fs.existsSync(GAMES_DIR)) {
    console.error("Games directory not found:", GAMES_DIR);
    process.exit(1);
  }

  const games = fs.readdirSync(GAMES_DIR).filter((f) => {
    const full = path.join(GAMES_DIR, f);
    return fs.statSync(full).isDirectory() && !f.startsWith(".");
  });

  console.log(`Validating ${games.length} game(s) in ${GAMES_DIR}...\n`);

  for (const game of games) {
    const gameDir = path.join(GAMES_DIR, game);

    // Required files
    for (const required of REQUIRED_FILES) {
      if (!fs.existsSync(path.join(gameDir, required))) {
        addViolation(`${game}/ missing required file: ${required}`);
      }
    }

    // Engine layer check
    checkEngineFile(game, path.join(gameDir, "engine.ts"));

    // Vue component checks
    const vueFiles = fs
      .readdirSync(gameDir)
      .filter((f) => f.endsWith(".vue"));
    for (const vf of vueFiles) {
      checkVueComponent(game, path.join(gameDir, vf));
    }

    // Index/plugin check
    checkIndexFile(game, path.join(gameDir, "index.ts"));

    console.log(`  ✓ ${game}`);
  }

  console.log(""); // blank line

  if (violations.length > 0) {
    console.error(`ARCHITECTURE VALIDATION FAILED: ${violations.length} violation(s)`);
    process.exit(1);
  }

  console.log("Architecture validation passed.");
}

validate();
