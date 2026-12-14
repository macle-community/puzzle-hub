const fs = require("fs");
const path = "src/games/watersort/WaterSort.vue";
let data = fs.readFileSync(path, "utf8");

const NL = "\n";

// --- Template: tube balls get ball-solid class + pour balls overlay ---
let old = [
  "            <view",
  "              v-for=\"(color, cIdx) in tube\"",
  "              :key=\"cIdx\"",
  "              class=\"liquid-ball\"",
  "              :style="{",
  "                background: `radial-gradient(circle at 32% 30%, #ffffff 0%, $",
  "                  COLOR_PALETTE[color] || '#94A3B8'",
  "                } 38%, #0f172a 140%)`",
  "              }\"",
  "            />",
  "          </view>",
  "        </view>",
  "      </view>",
].join(NL);

let nw = [
  "            <!-- Tube balls render instantly so the board snaps to the new state right away. -->",
  "            <view",
  "              v-for=\"(color, cIdx) in tube\"",
  "              :key=\"`tube-${idx}-${cIdx}`\"",
  "              class=\"liquid-ball\"",
  "              :class=\"{ 'ball-solid': !isAnimating.value }\"",
  "              :style="{",
  "                background: `radial-gradient(circle at 32% 30%, #ffffff 0%, $",
  "                  COLOR_PALETTE[color] || '#94A3B8'",
  "                } 38%, #0f172a 140%)`",
  "              }\"",
  "            />",
  "            <!-- Balls mid-pour float above their destination tube and slide down one by one. -->",
  "            <view",
  "              v-for=\"ball of pourQueue\"",
  "              :key=\"`pour-${ball.from}-${ball.to}-${ball.height}`\"",
  "              v-if=\"ball.to === idx && ball.height < tube.length\"",
  "              class=\"liquid-ball ball-pouring\"",
  "              :style="{",
  "                background: `radial-gradient(circle at 32% 30%, #ffffff 0%, $",
  "                  COLOR_PALETTE[ball.color] || '#94A3B8'",
  "                } 38%, #0f172a 140%)`",
  "              }\"",
  "            />",
  "          </view>",
  "        </view>",
  "      </view>",
].join(NL);

if (!data.includes(old)) { console.log("TEMPLATE BALLS MISSING"); process.exit(1); }
data = data.replace(old, nw);

// --- Victory confetti ---
old = [
  "    <view v-if=\"state.solved\" class=\"victory-card\">",
  "      <text class=\"victory-text\">🎉 {{ t(\"common.victory\") }}</text>",
  "      <button class=\"next-btn\" @tap=\"nextLevel\">{{ t(\"common.nextLevel\") }}</button>",
  "    </view>",
].join(NL);

nw = [
  "    <view v-if=\"state.solved\" class=\"victory-card\">",
  "      <view class=\"confetti\" v-for=\"i in 18\" :key=\"i\" :style=\"{ left: `${(i * 13) % 100}%`, top: `${-5 + (i % 4) * 4}rpx`, background: confettiColors[i % confettiColors.length], animationDelay: `${i * 60}ms` }\" />",
  "      <text class=\"victory-text\">🎉 {{ t(\"common.victory\") }}</text>",
  "      <button class=\"next-btn\" @tap=\"nextLevel\">{{ t(\"common.nextLevel\") }}</button>",
  "    </view>",
].join(NL);

if (!data.includes(old)) { console.log("VICTORY MISSING"); process.exit(1); }
data = data.replace(old, nw);

fs.writeFileSync(path, data, "utf8");
console.log("template done");
