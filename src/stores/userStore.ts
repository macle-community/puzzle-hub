import { defineStore } from "pinia";
import { ref, computed } from "vue";
import { readStorage, writeStorage } from "@/utils/storage";

interface PersistedUser {
  nickname: string;
  consentAccepted: boolean;
  consentAcceptedAt: string | null;
  parentalEnabled: boolean;
  parentalPin: string;
  dailySpendLimitEtb: number;
  dailySpentEtb: number;
  lastSpendDate: string;
  soundEnabled: boolean;
  hapticEnabled: boolean;
}

const STORAGE_KEY = "ethio_puzzle_user_v1";

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

const DEFAULT_USER: PersistedUser = {
  nickname: "Player",
  consentAccepted: false,
  consentAcceptedAt: null,
  parentalEnabled: false,
  parentalPin: "",
  dailySpendLimitEtb: 100.0,
  dailySpentEtb: 0,
  lastSpendDate: todayIsoDate(),
  soundEnabled: true,
  hapticEnabled: true,
};

/**
 * Manages player profile, explicit privacy consent (GP3.3),
 * parental controls (GP3.4), and audio/haptic preferences.
 */
export const useUserStore = defineStore("user", () => {
  const initial = readStorage<PersistedUser>(STORAGE_KEY, DEFAULT_USER);

  const nickname = ref(initial.nickname);
  const consentAccepted = ref(initial.consentAccepted);
  const consentAcceptedAt = ref<string | null>(initial.consentAcceptedAt);
  const parentalEnabled = ref(initial.parentalEnabled);
  const parentalPin = ref(initial.parentalPin);
  const dailySpendLimitEtb = ref(initial.dailySpendLimitEtb);
  const dailySpentEtb = ref(
    initial.lastSpendDate === todayIsoDate() ? initial.dailySpentEtb : 0
  );
  const lastSpendDate = ref(todayIsoDate());
  const soundEnabled = ref(initial.soundEnabled);
  const hapticEnabled = ref(initial.hapticEnabled);

  function persist(): void {
    writeStorage<PersistedUser>(STORAGE_KEY, {
      nickname: nickname.value,
      consentAccepted: consentAccepted.value,
      consentAcceptedAt: consentAcceptedAt.value,
      parentalEnabled: parentalEnabled.value,
      parentalPin: parentalPin.value,
      dailySpendLimitEtb: dailySpendLimitEtb.value,
      dailySpentEtb: dailySpentEtb.value,
      lastSpendDate: lastSpendDate.value,
      soundEnabled: soundEnabled.value,
      hapticEnabled: hapticEnabled.value,
    });
  }

  const remainingDailyBudgetEtb = computed(() => {
    const today = todayIsoDate();
    const spent = lastSpendDate.value === today ? dailySpentEtb.value : 0;
    return Math.max(0, dailySpendLimitEtb.value - spent);
  });

  function acceptConsent(): void {
    consentAccepted.value = true;
    consentAcceptedAt.value = new Date().toISOString();
    persist();
  }

  function setNickname(name: string): void {
    const trimmed = name.trim();
    if (!trimmed) return;
    nickname.value = trimmed.slice(0, 24);
    persist();
  }

  function toggleSound(): void {
    soundEnabled.value = !soundEnabled.value;
    persist();
  }

  function toggleHaptic(): void {
    hapticEnabled.value = !hapticEnabled.value;
    persist();
  }

  function configureParental(
    enabled: boolean,
    pin: string,
    limitEtb: number
  ): void {
    parentalEnabled.value = enabled;
    if (enabled && /^\d{4}$/.test(pin)) {
      parentalPin.value = pin;
    }
    dailySpendLimitEtb.value = Math.max(5, Number(limitEtb) || 100);
    persist();
  }

  function verifyParentalPin(pin: string): boolean {
    if (!parentalEnabled.value) return true;
    return parentalPin.value === pin;
  }

  function canSpendEtb(amountEtb: number): boolean {
    if (!parentalEnabled.value) return true;
    return amountEtb <= remainingDailyBudgetEtb.value;
  }

  function recordEtbSpend(amountEtb: number): void {
    const today = todayIsoDate();
    if (lastSpendDate.value !== today) {
      dailySpentEtb.value = 0;
      lastSpendDate.value = today;
    }
    dailySpentEtb.value += amountEtb;
    persist();
  }

  return {
    nickname,
    consentAccepted,
    consentAcceptedAt,
    parentalEnabled,
    parentalPin,
    dailySpendLimitEtb,
    dailySpentEtb,
    soundEnabled,
    hapticEnabled,
    remainingDailyBudgetEtb,
    acceptConsent,
    setNickname,
    toggleSound,
    toggleHaptic,
    configureParental,
    verifyParentalPin,
    canSpendEtb,
    recordEtbSpend,
  };
});
