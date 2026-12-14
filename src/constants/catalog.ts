import type { CatalogSku, SkuCode } from "@/types/game";

/**
 * Fixed-price transparent freemium SKU catalog (ETB).
 */
export const SKU_CATALOG: readonly CatalogSku[] = [
  {
    code: "COIN_50",
    kind: "coin",
    priceEtb: 5.0,
    coinsGranted: 50,
    nameKey: "shop.skus.COIN_50.name",
    descKey: "shop.skus.COIN_50.desc",
  },
  {
    code: "COIN_150",
    kind: "coin",
    priceEtb: 12.0,
    coinsGranted: 150,
    bonusLabel: "+25%",
    nameKey: "shop.skus.COIN_150.name",
    descKey: "shop.skus.COIN_150.desc",
  },
  {
    code: "COIN_500",
    kind: "coin",
    priceEtb: 35.0,
    coinsGranted: 500,
    bonusLabel: "+40%",
    nameKey: "shop.skus.COIN_500.name",
    descKey: "shop.skus.COIN_500.desc",
  },
  {
    code: "VIP_DAILY",
    kind: "vip",
    priceEtb: 5.0,
    vipDays: 1,
    vipDailyHints: 10,
    nameKey: "shop.skus.VIP_DAILY.name",
    descKey: "shop.skus.VIP_DAILY.desc",
  },
  {
    code: "VIP_WEEKLY",
    kind: "vip",
    priceEtb: 20.0,
    vipDays: 7,
    vipDailyHints: 15,
    nameKey: "shop.skus.VIP_WEEKLY.name",
    descKey: "shop.skus.VIP_WEEKLY.desc",
  },
  {
    code: "VIP_MONTHLY",
    kind: "vip",
    priceEtb: 60.0,
    vipDays: 30,
    unlimitedHints: true,
    nameKey: "shop.skus.VIP_MONTHLY.name",
    descKey: "shop.skus.VIP_MONTHLY.desc",
  },
] as const;

export function findSkuByCode(code: SkuCode): CatalogSku | undefined {
  return SKU_CATALOG.find((item) => item.code === code);
}

/**
 * Standard coin costs for optional convenience power-ups.
 */
export const POWERUP_COSTS = {
  G2048_UNDO: 10,
  G2048_HAMMER: 20,
  WATERSORT_UNDO: 10,
  WATERSORT_EXTRA_TUBE: 25,
  BLOCK1010_REFRESH: 15,
  BLOCK1010_BOMB: 25,
  WOODBLOCK_HINT: 20,
  WOODBLOCK_TIME: 15,
  FLOWFREE_HINT: 20,
  TENCRUSH_HINT: 10,
  TENCRUSH_APPEND: 15,
  LINK2248_SWAP: 20,
  LINK2248_SMASH: 15,
  NONOGRAM_REVIVE: 20,
  NONOGRAM_REVEAL: 15,
  SUMBREAK_UNDO: 10,
  SUMBREAK_HINT: 15,
  TANGO_UNDO: 10,
  TANGO_HINT: 15,
  WORDPATH_UNDO: 10,
  WORDPATH_HINT: 15,
  WORDLE_HINT: 15,
  ZIP_UNDO: 10,
  ZIP_HINT: 15,
  ARROWFLOW_HINT: 15,
  ARROWESECAPE_HINT: 15,
} as const;
