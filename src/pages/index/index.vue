<template>
  <view class="home-page">
    <!-- Top Bar: Back + Title + Search + Profile -->
    <view class="top-bar">
      <view class="back-btn" @tap="goBack">
        <text class="back-icon">←</text>
      </view>
      <view class="title-area">
        <text class="app-title">{{ t("app.title") }}</text>
      </view>
      <view class="top-actions">
        <view class="search-btn" @tap="goSearch">
          <text class="search-icon">🔍</text>
        </view>
        <view class="profile-btn" @tap="goProfile">
          <text class="profile-icon">{{ avatarInitial }}</text>
        </view>
      </view>
    </view>

    <!-- Tabs: Friends | Community | Find Games -->
    <view class="tab-bar">
      <view
        v-for="(tab, idx) in TABS"
        :key="tab.id"
        class="tab"
        :class="{ active: activeTab === tab.id }"
        @tap="activeTab = tab.id"
      >
        <text class="tab-label">{{ t(tab.labelKey) }}</text>
      </view>
    </view>

    <!-- Category Chips (horizontal scrollable) -->
    <scroll-view class="chip-scroll" scroll-x="true" show-scrollbar="false">
      <view class="chip-row">
        <view
          v-for="(chip, idx) in CHIPS"
          :key="chip.id"
          class="chip"
          :class="{ active: activeChip === chip.id }"
          @tap="activeChip = chip.id"
        >
          <text class="chip-label">{{ t(chip.labelKey) }} ›</text>
        </view>
      </view>
    </scroll-view>

    <!-- Tab Content -->
    <scroll-view class="tab-content" scroll-y="true" :scroll-top="scrollTop">

      <!-- ===== FIND GAMES ===== -->
      <view v-if="activeTab === 'find'" class="tab-panel">
        <!-- Featured Section -->
        <view class="section">
          <view class="section-header" @tap="goFeatured">
            <text class="section-title">{{ t("lobby.featured") }}</text>
            <text class="section-arrow">›</text>
          </view>

          <view class="game-list">
            <view
              v-for="game in GAME_REGISTRY"
              :key="game.id"
              class="game-row"
              @tap="launchGame(game.id, false)"
            >
              <view class="game-icon-wrap">
                <view
                  class="game-icon-box"
                  :style="{ backgroundColor: game.badgeColor }"
                >
                  <text class="game-icon">{{ game.icon }}</text>
                </view>
              </view>
              <view class="game-info">
                <text class="game-title">{{ t(game.titleKey) }}</text>
                <text class="game-desc">{{ t(game.subtitleKey) }}</text>
              </view>
              <view class="play-now" @tap.stop="launchGame(game.id, false)">
                <text class="play-text">{{ t("common.playNow") }}</text>
              </view>
            </view>
          </view>
        </view>

        <!-- Daily Challenge Section -->
        <view class="section">
          <view class="section-header" @tap="launchGame(progressStore.dailyGameId, true)">
            <text class="section-title">{{ t("lobby.dailyChallenge") }}</text>
            <text class="section-arrow">›</text>
          </view>

          <view class="daily-card" @tap="launchGame(progressStore.dailyGameId, true)">
            <view class="daily-left">
              <view class="daily-tag-row">
                <text class="daily-tag">🌟 {{ t("lobby.dailyChallenge") }}</text>
                <text class="all-ages-tag">{{ t("app.allAges") }}</text>
              </view>
              <text class="daily-game-name">
                {{ dailyGame.icon }} {{ t(dailyGame.titleKey) }}
              </text>
              <text class="daily-desc">
                {{
                  progressStore.isDailyCompletedToday
                    ? t("lobby.dailyDone")
                    : t("lobby.dailyDesc")
                }}
              </text>
            </view>
            <view
              class="daily-cta"
              :class="{ done: progressStore.isDailyCompletedToday }"
            >
              <text class="daily-cta-text">
                {{
                  progressStore.isDailyCompletedToday
                    ? t("common.completed")
                    : t("lobby.dailyPlay")
                }}
              </text>
            </view>
          </view>
        </view>

        <!-- New Games Section -->
        <view class="section">
          <view class="section-header" @tap="goNewGames">
            <text class="section-title">{{ t("lobby.newGames") }}</text>
            <text class="section-arrow">›</text>
          </view>

          <view class="game-list">
            <view
              v-for="game in NEW_GAMES"
              :key="game.id"
              class="game-row new-game-row"
            >
              <view class="game-icon-wrap">
                <view class="game-icon-box" :style="{ backgroundColor: game.badgeColor }">
                  <text class="game-icon">{{ game.icon }}</text>
                </view>
              </view>
              <view class="game-info">
                <text class="game-title">{{ t(game.titleKey) }}</text>
                <text class="game-desc">{{ game.descKey ? t(game.descKey) : game.desc }}</text>
              </view>
              <view class="reserve-btn">
                <text class="reserve-text">{{ t("common.reserve") }}</text>
              </view>
            </view>
          </view>
        </view>

        <!-- Puzzle Games Section -->
        <view class="section">
          <view class="section-header" @tap="goPuzzleGames">
            <text class="section-title">{{ t("lobby.puzzleGames") }}</text>
            <text class="section-arrow">›</text>
          </view>

          <view class="game-list">
            <view
              v-for="game in PUZZLE_GAMES"
              :key="game.id"
              class="game-row"
              @tap="launchGame(game.id as GameId, false)"
            >
              <view class="game-icon-wrap">
                <view
                  class="game-icon-box"
                  :style="{ backgroundColor: game.badgeColor }"
                >
                  <text class="game-icon">{{ game.icon }}</text>
                </view>
              </view>
              <view class="game-info">
                <text class="game-title">{{ t(game.titleKey) }}</text>
                <text class="game-desc">{{ t(game.subtitleKey ?? "") }}</text>
              </view>
              <view class="play-now" @tap.stop="launchGame(game.id as GameId, false)">
                <text class="play-text">{{ t("common.playNow") }}</text>
              </view>
            </view>
          </view>
        </view>
      </view>

      <!-- ===== COMMUNITY ===== -->
      <view v-else-if="activeTab === 'community'" class="tab-panel">
        <view class="community-header">
          <text class="community-title">{{ t("community.title") }}</text>
          <text class="community-sub">{{ t("community.subtitle") }}</text>
        </view>

        <view class="community-grid">
          <view class="community-card" @tap="viewLeaderboard">
            <view class="community-icon">🏆</view>
            <view>
              <text class="community-card-title">{{ t("community.leaderboard") }}</text>
              <text class="community-card-desc">{{ t("community.viewLeaderboard") }}</text>
            </view>
            <view class="community-arrow">›</view>
          </view>

          <view class="community-card" @tap="shareScore">
            <view class="community-icon">📢</view>
            <view>
              <text class="community-card-title">{{ t("community.shareScore") }}</text>
              <text class="community-card-desc">{{ t("community.noPosts") }}</text>
            </view>
            <view class="community-arrow">›</view>
          </view>

          <view class="community-card" @tap="goAnnouncements">
            <view class="community-icon">📢</view>
            <view>
              <text class="community-card-title">{{ t("community.announcements") }}</text>
              <text class="community-card-desc">Latest updates & events</text>
            </view>
            <view class="community-arrow">›</view>
          </view>
        </view>

        <view class="top-players">
          <text class="section-title">{{ t("community.topPlayers") }}</text>
          <view class="player-list">
            <view
              v-for="(player, idx) in mockPlayers"
              :key="idx"
              class="player-row"
            >
              <text class="player-rank">{{ idx + 1 }}</text>
              <view class="player-info">
                <text class="player-avatar">{{ player.icon }}</text>
                <text class="player-name">{{ player.name }}</text>
              </view>
              <text class="player-score">{{ player.score }}</text>
            </view>
          </view>
        </view>
      </view>

      <!-- ===== FRIENDS ===== -->
      <view v-else class="tab-panel">
        <view class="friends-header">
          <text class="friends-title">{{ t("friends.title") }}</text>
          <text class="friends-sub">{{ t("friends.subtitle") }}</text>
        </view>

        <view class="friends-add">
          <view class="add-card" @tap="openAddFriend">
            <view class="add-icon">👥</view>
            <view>
              <text class="add-title">{{ t("friends.addFriend") }}</text>
              <text class="add-desc">{{ t("friends.friendCode") }}</text>
            </view>
            <view class="add-arrow">›</view>
          </view>
        </view>

        <view class="friends-list-section">
          <text class="section-title">{{ t("friends.friendRequests") }}</text>
          <view class="friend-list-empty">
            <text class="empty-icon">📭</text>
            <text class="empty-text">{{ t("friends.noFriends") }}</text>
          </view>
        </view>

        <view class="friends-compare">
          <view class="compare-card" @tap="compareScores">
            <view class="compare-icon">⚔️</view>
            <view>
              <text class="compare-title">{{ t("friends.compareScores") }}</text>
              <text class="compare-desc">See how you rank against friends</text>
            </view>
            <view class="compare-arrow">›</view>
          </view>
        </view>
      </view>

    </scroll-view>

    <!-- Bottom Quick Navigation -->
    <view class="bottom-nav">
      <view class="nav-card" @tap="goStore">
        <text class="nav-icon">🛒</text>
        <text class="nav-label">{{ t("lobby.store") }}</text>
      </view>
      <view class="nav-card" @tap="goProfile">
        <text class="nav-icon">👤</text>
        <text class="nav-label">{{ t("lobby.profile") }}</text>
      </view>
    </view>

    <ConsentModal
      :visible="!userStore.consentAccepted"
      @accept="userStore.acceptConsent()"
    />
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { GAME_MAP, GAME_REGISTRY } from "@/constants/games";
import type { GameId } from "@/types/game";
import { useUserStore } from "@/stores/userStore";
import { useWalletStore } from "@/stores/walletStore";
import { useProgressStore } from "@/stores/progressStore";
import ConsentModal from "@/components/common/ConsentModal.vue";

interface Tab {
  id: string;
  labelKey: string;
}

interface Chip {
  id: string;
  labelKey: string;
}

interface GameEntry {
  id: string;
  icon: string;
  badgeColor: string;
  titleKey: string;
  subtitleKey?: string;
  descKey?: string;
  desc?: string;
}

interface MockPlayer {
  icon: string;
  name: string;
  score: number;
}

const { t } = useI18n();
const userStore = useUserStore();
const walletStore = useWalletStore();
const progressStore = useProgressStore();

const TABS: Tab[] = [
  { id: "friends", labelKey: "lobby.friends" },
  { id: "community", labelKey: "lobby.community" },
  { id: "find", labelKey: "lobby.findGames" },
];

const CHIPS: Chip[] = [
  { id: "minigames", labelKey: "chips.miniGames" },
  { id: "categories", labelKey: "chips.categories" },
  { id: "rankings", labelKey: "chips.rankings" },
  { id: "benefits", labelKey: "chips.benefits" },
  { id: "newgames", labelKey: "chips.newGames" },
];

const activeTab = ref<Tab["id"]>("find");
const activeChip = ref<Chip["id"]>("minigames");
const scrollTop = ref(0);

const avatarInitial = computed(
  () => userStore.nickname.trim().charAt(0).toUpperCase() || "P"
);

const dailyGame = computed(() => GAME_MAP[progressStore.dailyGameId]);

const NEW_GAMES: GameEntry[] = [
  {
    id: "new1",
    icon: "🐉",
    badgeColor: "#FEE2E2",
    titleKey: "games.new1.title",
    descKey: "games.new1.desc",
  },
  {
    id: "new2",
    icon: "🏯",
    badgeColor: "#FEF3C7",
    titleKey: "games.new2.title",
    descKey: "games.new2.desc",
  },
  {
    id: "new3",
    icon: "🚁",
    badgeColor: "#E0F2FE",
    titleKey: "games.new3.title",
    descKey: "games.new3.desc",
  },
];

const PUZZLE_GAMES: GameEntry[] = [
  {
    id: "wordle",
    icon: "🟩",
    badgeColor: "#DCFCE7",
    titleKey: "games.wordle.title",
    subtitleKey: "games.wordle.subtitle",
  },
  {
    id: "zip",
    icon: "🧬",
    badgeColor: "#CCFBF1",
    titleKey: "games.zip.title",
    subtitleKey: "games.zip.subtitle",
  },
  {
    id: "nonogram",
    icon: "🎨",
    badgeColor: "#CCFBF1",
    titleKey: "games.nonogram.title",
    subtitleKey: "games.nonogram.subtitle",
  },
];

const mockPlayers: MockPlayer[] = [
  { icon: "👑", name: "QueenSheba", score: 42500 },
  { icon: "🏅", name: "Axumite", score: 39800 },
  { icon: "🎖️", name: "Lalibela", score: 37200 },
  { icon: "🧩", name: "Gondar", score: 34100 },
  { icon: "🧠", name: "Addis", score: 31500 },
];

function launchGame(gameId: GameId, isDaily: boolean): void {
  if (!userStore.consentAccepted) return;
  uni.navigateTo({
    url: `/subpackages/${gameId}/index?daily=${isDaily ? "1" : "0"}`,
  });
}

function goStore(): void {
  uni.navigateTo({ url: "/pages/shop/shop" });
}

function goProfile(): void {
  uni.navigateTo({ url: "/pages/profile/profile" });
}

function goBack(): void {
  uni.navigateBack({
    fail: () => uni.reLaunch({ url: "/pages/index/index" }),
  });
}

function goSearch(): void {
  uni.showToast({ title: t("lobby.searchPlaceholder"), icon: "none" });
}

function goFeatured(): void {
  uni.showToast({ title: t("lobby.featured"), icon: "none" });
}

function goNewGames(): void {
  uni.showToast({ title: t("lobby.newGames"), icon: "none" });
}

function goPuzzleGames(): void {
  uni.showToast({ title: t("lobby.puzzleGames"), icon: "none" });
}

function viewLeaderboard(): void {
  uni.showToast({ title: t("community.viewLeaderboard"), icon: "none" });
}

function shareScore(): void {
  uni.showToast({ title: t("community.shareScore"), icon: "none" });
}

function goAnnouncements(): void {
  uni.showToast({ title: t("community.announcements"), icon: "none" });
}

function openAddFriend(): void {
  uni.showToast({ title: t("friends.addFriend"), icon: "none" });
}

function compareScores(): void {
  uni.showToast({ title: t("friends.compareScores"), icon: "none" });
}
</script>

<style scoped>
.home-page {
  min-height: 100vh;
  background: #ffffff;
  padding-bottom: calc(96rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
  width: 100%;
  overflow: hidden;
}

/* Top Bar */
.top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16rpx 20rpx;
  padding-top: calc(16rpx + env(safe-area-inset-top));
  background: #ffffff;
  border-bottom: 1px solid #f0f0f0;
  min-height: 88rpx;
}

.back-btn {
  width: 44rpx;
  height: 44rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.back-icon {
  font-size: 30rpx;
  color: #000000;
}

.title-area {
  flex: 1;
  text-align: center;
  min-width: 0;
}

.app-title {
  font-size: 30rpx;
  font-weight: 700;
  color: #000000;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.top-actions {
  display: flex;
  align-items: center;
  gap: 14rpx;
  flex-shrink: 0;
}

.search-btn {
  width: 44rpx;
  height: 44rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.search-icon {
  font-size: 30rpx;
}

.profile-btn {
  width: 40rpx;
  height: 40rpx;
  border-radius: 20rpx;
  background: #f0f0f0;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.profile-icon {
  font-size: 22rpx;
  font-weight: 700;
  color: #000000;
}

/* Tab Bar */
.tab-bar {
  display: flex;
  padding: 0 20rpx;
  border-bottom: 2px solid #f0f0f0;
  background: #ffffff;
}

.tab {
  flex: 1;
  padding: 20rpx 0;
  text-align: center;
  color: #999999;
  font-size: 28rpx;
  font-weight: 600;
  border-bottom: 4rpx solid transparent;
}

.tab.active {
  color: #000000;
  border-bottom: 4rpx solid #000000;
}

.tab-label {
  font-size: 28rpx;
  font-weight: 600;
}

/* Category Chips */
.chip-scroll {
  height: 64rpx;
  background: #ffffff;
}

.chip-row {
  display: flex;
  padding: 0 20rpx;
  gap: 12rpx;
  align-items: center;
}

.chip {
  padding: 8rpx 16rpx;
  background: #f5f5f5;
  border-radius: 32rpx;
  border: 1px solid #e5e5e5;
  white-space: nowrap;
}

.chip.active {
  background: #000000;
  border-color: #000000;
}

.chip-label {
  font-size: 24rpx;
  font-weight: 600;
  color: #666666;
  white-space: nowrap;
}

.chip.active .chip-label {
  color: #ffffff;
}

/* Tab Content */
.tab-content {
  width: 100%;
  box-sizing: border-box;
  padding: 0 20rpx;
  display: flex;
  flex-direction: column;
}

.tab-panel {
  width: 100%;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
}

/* Section */
.section {
  width: 100%;
  box-sizing: border-box;
  margin-bottom: 24rpx;
}

.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16rpx 0;
}

.section-title {
  font-size: 28rpx;
  font-weight: 700;
  color: #000000;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  flex: 1;
}

.section-arrow {
  font-size: 26rpx;
  color: #999999;
  font-weight: 700;
  flex-shrink: 0;
  margin-left: 10rpx;
}

/* Game List (single column rows like WeChat) */
.game-list {
  display: flex;
  flex-direction: column;
  gap: 0;
}

.game-row {
  width: 100%;
  box-sizing: border-box;
  background: #ffffff;
  padding: 20rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1rpx solid #f0f0f0;
}

.game-row:active {
  background: #f5f5f5;
}

.game-icon-wrap {
  flex-shrink: 0;
}

.game-icon-box {
  width: 88rpx;
  height: 88rpx;
  border-radius: 20rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.game-icon {
  font-size: 46rpx;
}

.game-info {
  flex: 1;
  margin-left: 18rpx;
  min-width: 0;
}

.game-title {
  display: block;
  font-size: 28rpx;
  font-weight: 700;
  color: #000000;
  margin-bottom: 4rpx;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.game-desc {
  display: block;
  font-size: 22rpx;
  color: #999999;
  line-height: 1.3;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.play-now {
  flex-shrink: 0;
  background: #f5f5f5;
  padding: 10rpx 20rpx;
  border-radius: 10rpx;
}

.play-now:active {
  background: #e5e5e5;
}

.play-text {
  font-size: 24rpx;
  font-weight: 700;
  color: #000000;
  white-space: nowrap;
}

/* New Game Row (reserve button) */
.new-game-row {
  width: 100%;
  box-sizing: border-box;
  background: #ffffff;
  padding: 20rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1rpx solid #f0f0f0;
}

.reserve-btn {
  flex-shrink: 0;
  background: #ffffff;
  border: 1rpx solid #e5e5e5;
  padding: 8rpx 16rpx;
  border-radius: 10rpx;
}

.reserve-btn:active {
  background: #f5f5f5;
}

.reserve-text {
  font-size: 22rpx;
  font-weight: 600;
  color: #666666;
  white-space: nowrap;
}

/* Daily Card */
.daily-card {
  width: 100%;
  box-sizing: border-box;
  background: linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%);
  border-radius: 20rpx;
  padding: 24rpx;
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14rpx;
  margin-top: 10rpx;
}

.daily-left {
  flex: 1;
  min-width: 0;
}

.daily-tag-row {
  display: flex;
  align-items: center;
  gap: 10rpx;
  margin-bottom: 6rpx;
}

.daily-tag {
  font-size: 20rpx;
  font-weight: 700;
  color: #fbbf24;
}

.all-ages-tag {
  font-size: 14rpx;
  background: rgba(255, 255, 255, 0.16);
  color: #e2e8f0;
  padding: 2rpx 8rpx;
  border-radius: 999rpx;
}

.daily-game-name {
  display: block;
  font-size: 26rpx;
  font-weight: 800;
  color: #ffffff;
  margin-bottom: 4rpx;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.daily-desc {
  display: block;
  font-size: 18rpx;
  color: #cbd5e1;
  line-height: 1.4;
  white-space: normal;
}

.daily-cta {
  background: #fbbf24;
  padding: 12rpx 20rpx;
  border-radius: 14rpx;
  flex-shrink: 0;
}

.daily-cta.done {
  background: #10b981;
}

.daily-cta-text {
  font-size: 22rpx;
  font-weight: 800;
  color: #0f172a;
  white-space: nowrap;
}

/* Community Styles */
.community-header {
  padding: 16rpx 0 8rpx;
}

.community-title {
  font-size: 28rpx;
  font-weight: 800;
  color: #000000;
}

.community-sub {
  font-size: 22rpx;
  color: #666666;
}

.community-grid {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.community-card {
  width: 100%;
  box-sizing: border-box;
  background: #ffffff;
  border: 1rpx solid #f0f0f0;
  border-radius: 18rpx;
  padding: 18rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.community-icon {
  font-size: 36rpx;
  flex-shrink: 0;
}

.community-card > view:nth-child(2) {
  flex: 1;
  margin-left: 14rpx;
  min-width: 0;
}

.community-card-title {
  display: block;
  font-size: 24rpx;
  font-weight: 800;
  color: #000000;
  margin-bottom: 4rpx;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.community-card-desc {
  display: block;
  font-size: 18rpx;
  color: #666666;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.community-arrow {
  font-size: 26rpx;
  color: #999999;
  font-weight: 700;
  flex-shrink: 0;
}

.top-players {
  margin-top: 10rpx;
}

.player-list {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

.player-row {
  width: 100%;
  box-sizing: border-box;
  background: #ffffff;
  border: 1rpx solid #f0f0f0;
  border-radius: 16rpx;
  padding: 14rpx 16rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.player-rank {
  font-size: 22rpx;
  font-weight: 800;
  color: #000000;
  width: 32rpx;
  text-align: center;
  flex-shrink: 0;
}

.player-info {
  display: flex;
  align-items: center;
  gap: 10rpx;
  flex: 1;
  min-width: 0;
}

.player-avatar {
  font-size: 26rpx;
  flex-shrink: 0;
}

.player-name {
  font-size: 22rpx;
  font-weight: 700;
  color: #000000;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
}

.player-score {
  font-size: 22rpx;
  font-weight: 700;
  color: #666666;
  flex-shrink: 0;
  white-space: nowrap;
}

/* Friends Styles */
.friends-header {
  padding: 16rpx 0 8rpx;
}

.friends-title {
  font-size: 28rpx;
  font-weight: 800;
  color: #000000;
}

.friends-sub {
  font-size: 22rpx;
  color: #666666;
}

.friends-add {
  display: flex;
  flex-direction: column;
  gap: 14rpx;
  margin-top: 10rpx;
}

.add-card {
  width: 100%;
  box-sizing: border-box;
  background: #ffffff;
  border: 1rpx solid #f0f0f0;
  border-radius: 18rpx;
  padding: 18rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.add-icon {
  font-size: 36rpx;
  flex-shrink: 0;
}

.add-card > view:nth-child(2) {
  flex: 1;
  margin-left: 14rpx;
  min-width: 0;
}

.add-title {
  display: block;
  font-size: 24rpx;
  font-weight: 800;
  color: #000000;
  margin-bottom: 4rpx;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.add-desc {
  display: block;
  font-size: 18rpx;
  color: #666666;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.add-arrow {
  font-size: 26rpx;
  color: #999999;
  font-weight: 700;
  flex-shrink: 0;
}

.friends-list-section {
  margin-top: 18rpx;
}

.friend-list-empty {
  width: 100%;
  box-sizing: border-box;
  background: #ffffff;
  border: 1rpx solid #f0f0f0;
  border-radius: 18rpx;
  padding: 32rpx 20rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10rpx;
  color: #999999;
}

.empty-icon {
  font-size: 44rpx;
}

.empty-text {
  font-size: 22rpx;
  font-weight: 700;
  color: #666666;
  text-align: center;
}

.friends-compare {
  margin-top: 18rpx;
}

.compare-card {
  width: 100%;
  box-sizing: border-box;
  background: #ffffff;
  border: 1rpx solid #f0f0f0;
  border-radius: 18rpx;
  padding: 18rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.compare-icon {
  font-size: 36rpx;
  flex-shrink: 0;
}

.compare-card > view:nth-child(2) {
  flex: 1;
  margin-left: 14rpx;
  min-width: 0;
}

.compare-title {
  display: block;
  font-size: 24rpx;
  font-weight: 800;
  color: #000000;
  margin-bottom: 4rpx;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.compare-desc {
  display: block;
  font-size: 16rpx;
  color: #999999;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.compare-arrow {
  font-size: 26rpx;
  color: #999999;
  font-weight: 700;
  flex-shrink: 0;
}

/* Bottom Nav */
.bottom-nav {
  position: fixed;
  bottom: env(safe-area-inset-bottom);
  left: 0;
  right: 0;
  background: #ffffff;
  border-top: 1rpx solid #f0f0f0;
  padding: 14rpx 20rpx;
  display: flex;
  gap: 10rpx;
  z-index: 100;
  min-height: 60rpx;
}

.nav-card {
  flex: 1;
  background: #f5f5f5;
  border: 1rpx solid #e5e5e5;
  border-radius: 16rpx;
  padding: 12rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6rpx;
  min-width: 0;
}

.nav-icon {
  font-size: 26rpx;
  flex-shrink: 0;
}

.nav-label {
  font-size: 18rpx;
  font-weight: 700;
  color: #000000;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>