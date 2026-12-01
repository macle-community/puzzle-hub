import { defineStore } from "pinia";
import { ref, computed } from "vue";
import { findSkuByCode } from "@/constants/catalog";
import type { SkuCode } from "@/types/game";
import { readStorage, writeStorage } from "@/utils/storage";
import { useUserStore } from "./userStore";

export interface LedgerEntry {
  id: string;
  deltaCoins: number;
  reason: string;
  createdAt: string;
}

interface PersistedWallet {
  coinBalance: number;
  vipSku: SkuCode | null;
  vipExpiresAt: string | null;
  vipFreeHintsRemaining: number;
  vipHintResetDate: string;
  ledger: LedgerEntry[];
}

const STORAGE_KEY = "ethio_puzzle_wallet_v1";
const WELCOME_COINS = 30;

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

const DEFAULT_WALLET: PersistedWallet = {
  coinBalance: WELCOME_COINS,
  vipSku: null,
  vipExpiresAt: null,
  vipFreeHintsRemaining: 0,
  vipHintResetDate: todayIsoDate(),
  ledger: [
    {
      id: "welcome",
      deltaCoins: WELCOME_COINS,
      reason: "WELCOME_BONUS",
      createdAt: new Date().toISOString(),
    },
  ],
};

/**
 * Manages Universal Puzzle Coins, VIP passes, booster spending,
 * and local SKU fulfillment.
 */
export const useWalletStore = defineStore("wallet", () => {
  const initial = readStorage<PersistedWallet>(STORAGE_KEY, DEFAULT_WALLET);

  const coinBalance = ref(initial.coinBalance);
  const vipSku = ref<SkuCode | null>(initial.vipSku);
  const vipExpiresAt = ref<string | null>(initial.vipExpiresAt);
  const vipFreeHintsRemaining = ref(initial.vipFreeHintsRemaining);
  const vipHintResetDate = ref(initial.vipHintResetDate);
  const ledger = ref<LedgerEntry[]>(initial.ledger);

  function persist(): void {
    writeStorage<PersistedWallet>(STORAGE_KEY, {
      coinBalance: coinBalance.value,
      vipSku: vipSku.value,
      vipExpiresAt: vipExpiresAt.value,
      vipFreeHintsRemaining: vipFreeHintsRemaining.value,
      vipHintResetDate: vipHintResetDate.value,
      ledger: ledger.value.slice(0, 50),
    });
  }

  const isVipActive = computed(() => {
    if (!vipExpiresAt.value) return false;
    return new Date(vipExpiresAt.value).getTime() > Date.now();
  });

  const isUnlimitedVip = computed(
    () => isVipActive.value && vipSku.value === "VIP_MONTHLY"
  );

  function refreshDailyVipAllowanceIfNeeded(): void {
    if (!isVipActive.value || vipSku.value !== "VIP_WEEKLY") return;
    const today = todayIsoDate();
    if (vipHintResetDate.value !== today) {
      vipFreeHintsRemaining.value = 15;
      vipHintResetDate.value = today;
      persist();
    }
  }

  function addCoins(amount: number, reason: string): void {
    if (amount <= 0) return;
    coinBalance.value += amount;
    ledger.value.unshift({
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      deltaCoins: amount,
      reason,
      createdAt: new Date().toISOString(),
    });
    persist();
  }

  /**
   * Attempts to consume a booster either via active VIP free allowance
   * or by deducting Universal Puzzle Coins.
   */
  function spendCoin(amount: number, reason: string): boolean {
    refreshDailyVipAllowanceIfNeeded();

    if (isUnlimitedVip.value) {
      return true;
    }
    if (isVipActive.value && vipFreeHintsRemaining.value > 0) {
      vipFreeHintsRemaining.value -= 1;
      persist();
      return true;
    }
    if (coinBalance.value < amount) {
      return false;
    }

    coinBalance.value -= amount;
    ledger.value.unshift({
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      deltaCoins: -amount,
      reason,
      createdAt: new Date().toISOString(),
    });
    persist();
    return true;
  }

  /**
   * Executes a local fixed-price SKU fulfillment after parental checks.
   */
  function purchaseSku(skuCode: SkuCode): { ok: boolean; error?: string } {
    const sku = findSkuByCode(skuCode);
    if (!sku) return { ok: false, error: "Invalid SKU" };

    const userStore = useUserStore();
    if (!userStore.canSpendEtb(sku.priceEtb)) {
      return { ok: false, error: "LIMIT_EXCEEDED" };
    }

    userStore.recordEtbSpend(sku.priceEtb);

    if (sku.kind === "coin" && sku.coinsGranted) {
      addCoins(sku.coinsGranted, `PURCHASE_${sku.code}`);
      return { ok: true };
    }

    if (sku.kind === "vip" && sku.vipDays) {
      const expiresMs = Date.now() + sku.vipDays * 24 * 60 * 60 * 1000;
      vipSku.value = sku.code;
      vipExpiresAt.value = new Date(expiresMs).toISOString();
      vipHintResetDate.value = todayIsoDate();
      vipFreeHintsRemaining.value = sku.vipDailyHints ?? 0;
      persist();
      return { ok: true };
    }

    return { ok: false, error: "Unsupported SKU" };
  }

  return {
    coinBalance,
    vipSku,
    vipExpiresAt,
    vipFreeHintsRemaining,
    ledger,
    isVipActive,
    isUnlimitedVip,
    addCoins,
    spendCoin,
    purchaseSku,
  };
});
