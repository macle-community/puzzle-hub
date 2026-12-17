#!/usr/bin/env node
/**
 * @fileoverview Build all games for standalone production deployment.
 *
 * Usage:
   node scripts/build-all-games.js
 *
 * This script iterates over all games in src/games/, validates that each has
 * a standalone/ directory, and builds them independently using build-game.js.
 */

import fs from "fs";
import path from "path";
import { execSync } from "child_process";

const ROOT = process.cwd();
const GAMES_DIR = path.join(ROOT, "src/games");

function fail(msg: string): never {
  console.error(`✗ ${msg}`);
  process.exit(1);
}

if (!fs.existsSync(GAMES_DIR)) {
  fail(`Games directory not found: ${GAMES_DIR}`);
}

const games = fs
  .readdirSync(GAMES_DIR)
  .filter((f) => {
    const full = path.join(GAMES_DIR, f);
    return fs.statSync(full).isDirectory() && !f.startsWith(".");
  })
  .sort();

if (games.length === 0) {
  fail("No games found in src/games/");
}

console.log(`Found ${games.length} game(s): ${games.join(", ")}\n`);

const results: Array<{ id: string; success: boolean; error?: string }> = [];

for (const gameId of games) {
  const gameDir = path.join(GAMES_DIR, gameId);
  const standaloneDir = path.join(gameDir, "standalone");

  // Skip games without standalone directory
  if (!fs.existsSync(standaloneDir)) {
    console.log(`⚠ ${gameId}: skipping (no standalone/ directory)`);
    results.push({ id: gameId, success: false, error: "no standalone/" });
    continue;
  }

  console.log(`\n━━━ Building ${gameId} ━━━`);

  try {
    execSync(`node scripts/build-game.js ${gameId}`, {
      stdio: "inherit",
      timeout: 300000,
      cwd: ROOT,
    });
    results.push({ id: gameId, success: true });
    console.log(`✓ ${gameId} built successfully\n`);
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    console.error(`✗ ${gameId} build failed: ${errorMsg}\n`);
    results.push({ id: gameId, success: false, error: errorMsg });
  }
}

// Summary
console.log("━━━ BUILD SUMMARY ━━━");
const succeeded = results.filter((r) => r.success);
const failed = results.filter((r) => !r.success);

console.log(`Total: ${results.length}`);
console.log(`Succeeded: ${succeeded.length}`);
console.log(`Failed: ${failed.length}`);

if (failed.length > 0) {
  console.log("\nFailed games:");
  for (const f of failed) {
    console.log(`  - ${f.id}: ${f.error}`);
  }
  process.exit(1);
}

console.log("\nAll games built successfully for independent deployment.");
