/**
 * Canonical identifiers for the 13 puzzle games in Ethio Puzzle Hub.
 */
export type GameId =
  | "g2048"
  | "watersort"
  | "block1010"
  | "woodblock"
  | "flowfree"
  | "tencrush"
  | "link2248"
  | "nonogram"
  | "sumbreak"
  | "tango"
  | "wordpath"
  | "wordle"
  | "zip"
  | "arrowflow"
  | "arrowescape"
  | "roundabout"
  | "ludoarena";

/**
 * Metadata descriptor for registering a game in the lobby and play wrapper.
 */
export interface GameDescriptor {
  id: GameId;
  icon: string;
  accentColor: string;
  badgeColor: string;
  titleKey: string;
  subtitleKey: string;
  tagKey: string;
  tutorialKeys: readonly [string, string, string];
}

/**
 * Events emitted by every game component to the shared play host.
 */
export interface GameHudUpdate {
  score: number;
  level?: number;
}

/**
 * Supported SKU codes for coins and VIP passes.
 */
export type SkuCode =
  | "COIN_50"
  | "COIN_150"
  | "COIN_500"
  | "VIP_DAILY"
  | "VIP_WEEKLY"
  | "VIP_MONTHLY";

/**
 * Store catalog item definition.
 */
export interface CatalogSku {
  code: SkuCode;
  kind: "coin" | "vip";
  priceEtb: number;
  coinsGranted?: number;
  vipDays?: number;
  vipDailyHints?: number;
  unlimitedHints?: boolean;
  bonusLabel?: string;
  nameKey: string;
  descKey: string;
}
