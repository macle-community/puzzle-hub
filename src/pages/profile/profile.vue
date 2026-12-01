<template>
  <view class="profile-page">
    <!-- Nickname & Preferences -->
    <view class="card">
      <text class="field-label">{{ t("profile.nickname") }}</text>
      <view class="name-row">
        <input
          v-model="nameDraft"
          class="name-input"
          maxlength="24"
          @blur="saveNickname"
        />
        <button class="save-btn" @tap="saveNickname">{{ t("common.confirm") }}</button>
      </view>

      <view class="setting-row">
        <text class="setting-label">{{ t("profile.language") }}</text>
        <view class="lang-toggle">
          <view
            class="lang-btn"
            :class="{ active: locale === 'en' }"
            @tap="switchLang('en')"
          >
            <text class="lang-text" :class="{ activeText: locale === 'en' }">EN</text>
          </view>
          <view
            class="lang-btn"
            :class="{ active: locale === 'am' }"
            @tap="switchLang('am')"
          >
            <text class="lang-text" :class="{ activeText: locale === 'am' }">አማ</text>
          </view>
        </view>
      </view>

      <view class="setting-row">
        <text class="setting-label">{{ t("profile.haptics") }}</text>
        <switch
          :checked="userStore.hapticEnabled"
          color="#0EA5E9"
          @change="userStore.toggleHaptic()"
        />
      </view>
    </view>

    <!-- Compliance & Parental Controls -->
    <view class="card">
      <button class="action-btn" @tap="showParental = true">
        🔒 {{ t("profile.parentalBtn") }}
      </button>
      <button class="action-btn secondary" @tap="showPrivacy = true">
        🛡️ {{ t("profile.privacyBtn") }}
      </button>
    </view>

    <!-- Game Records -->
    <view class="card">
      <text class="card-title">{{ t("profile.stats") }}</text>
      <view
        v-for="game in GAME_REGISTRY"
        :key="game.id"
        class="stat-row"
      >
        <text class="stat-name">{{ game.icon }} {{ t(game.titleKey) }}</text>
        <text class="stat-values">
          {{ t("profile.highScore") }}: {{ progressStore.getRecord(game.id).highScore }}
        </text>
      </view>
    </view>

    <ParentalModal
      :visible="showParental"
      mode="setup"
      @close="showParental = false"
      @saved="onParentalSaved"
    />

    <ConsentModal
      :visible="showPrivacy"
      @accept="showPrivacy = false"
    />
  </view>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { GAME_REGISTRY } from "@/constants/games";
import { setAppLocale, type SupportedLocale } from "@/locale";
import { useUserStore } from "@/stores/userStore";
import { useProgressStore } from "@/stores/progressStore";
import ParentalModal from "@/components/common/ParentalModal.vue";
import ConsentModal from "@/components/common/ConsentModal.vue";

const { t, locale } = useI18n();
const userStore = useUserStore();
const progressStore = useProgressStore();

const nameDraft = ref(userStore.nickname);
const showParental = ref(false);
const showPrivacy = ref(false);

function saveNickname(): void {
  userStore.setNickname(nameDraft.value);
}

function switchLang(lang: SupportedLocale): void {
  setAppLocale(lang);
}

function onParentalSaved(): void {
  uni.showToast({ title: t("parental.saved"), icon: "success" });
}
</script>

<style scoped>
.profile-page {
  min-height: 100vh;
  background: #f8fafc;
  padding: 24rpx;
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 22rpx;
  padding: 24rpx;
}

.field-label {
  display: block;
  font-size: 24rpx;
  font-weight: 700;
  color: #475569;
  margin-bottom: 10rpx;
}

.name-row {
  display: flex;
  gap: 12rpx;
  margin-bottom: 20rpx;
}

.name-input {
  flex: 1;
  background: #f1f5f9;
  border-radius: 14rpx;
  padding: 16rpx 20rpx;
  font-size: 28rpx;
}

.save-btn {
  background: #0f172a;
  color: #ffffff;
  font-size: 24rpx;
  font-weight: 700;
  border-radius: 14rpx;
  padding: 0 24rpx;
  border: none;
}

.setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16rpx 0;
  border-top: 1px solid #f1f5f9;
}

.setting-label {
  font-size: 26rpx;
  font-weight: 600;
  color: #0f172a;
}

.lang-toggle {
  display: flex;
  background: #f1f5f9;
  border-radius: 12rpx;
  padding: 4rpx;
}

.lang-btn {
  padding: 8rpx 20rpx;
  border-radius: 10rpx;
}

.lang-btn.active {
  background: #0f172a;
}

.lang-text {
  font-size: 24rpx;
  font-weight: 700;
  color: #475569;
}

.activeText {
  color: #ffffff;
}

.action-btn {
  width: 100%;
  background: #0f172a;
  color: #ffffff;
  font-size: 26rpx;
  font-weight: 700;
  border-radius: 16rpx;
  padding: 18rpx 0;
  border: none;
  margin-bottom: 12rpx;
}

.action-btn.secondary {
  background: #e2e8f0;
  color: #0f172a;
  margin-bottom: 0;
}

.card-title {
  display: block;
  font-size: 28rpx;
  font-weight: 800;
  color: #0f172a;
  margin-bottom: 14rpx;
}

.stat-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 14rpx 0;
  border-top: 1px solid #f1f5f9;
}

.stat-name {
  font-size: 24rpx;
  font-weight: 600;
  color: #334155;
}

.stat-values {
  font-size: 24rpx;
  font-weight: 700;
  color: #0ea5e9;
}
</style>
