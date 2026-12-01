import type { GameDescriptor, GameId } from "@/types/game";

/**
 * Registry of all 7 puzzle games. Adding or reordering games only requires
 * updating this single source of truth.
 */
export const GAME_REGISTRY: readonly GameDescriptor[] = [
  {
    id: "g2048",
    icon: "🔢",
    accentColor: "#F59E0B",
    badgeColor: "#FEF3C7",
    titleKey: "games.g2048.title",
    subtitleKey: "games.g2048.subtitle",
    tagKey: "games.g2048.tag",
    tutorialKeys: [
      "games.g2048.tut1",
      "games.g2048.tut2",
      "games.g2048.tut3",
    ],
  },
  {
    id: "watersort",
    icon: "🧪",
    accentColor: "#0EA5E9",
    badgeColor: "#E0F2FE",
    titleKey: "games.watersort.title",
    subtitleKey: "games.watersort.subtitle",
    tagKey: "games.watersort.tag",
    tutorialKeys: [
      "games.watersort.tut1",
      "games.watersort.tut2",
      "games.watersort.tut3",
    ],
  },
  {
    id: "block1010",
    icon: "🧱",
    accentColor: "#8B5CF6",
    badgeColor: "#EDE9FE",
    titleKey: "games.block1010.title",
    subtitleKey: "games.block1010.subtitle",
    tagKey: "games.block1010.tag",
    tutorialKeys: [
      "games.block1010.tut1",
      "games.block1010.tut2",
      "games.block1010.tut3",
    ],
  },
  {
    id: "flowfree",
    icon: "🔗",
    accentColor: "#10B981",
    badgeColor: "#D1FAE5",
    titleKey: "games.flowfree.title",
    subtitleKey: "games.flowfree.subtitle",
    tagKey: "games.flowfree.tag",
    tutorialKeys: [
      "games.flowfree.tut1",
      "games.flowfree.tut2",
      "games.flowfree.tut3",
    ],
  },
  {
    id: "tencrush",
    icon: "🔟",
    accentColor: "#EC4899",
    badgeColor: "#FCE7F3",
    titleKey: "games.tencrush.title",
    subtitleKey: "games.tencrush.subtitle",
    tagKey: "games.tencrush.tag",
    tutorialKeys: [
      "games.tencrush.tut1",
      "games.tencrush.tut2",
      "games.tencrush.tut3",
    ],
  },
  {
    id: "link2248",
    icon: "⚡",
    accentColor: "#3B82F6",
    badgeColor: "#DBEAFE",
    titleKey: "games.link2248.title",
    subtitleKey: "games.link2248.subtitle",
    tagKey: "games.link2248.tag",
    tutorialKeys: [
      "games.link2248.tut1",
      "games.link2248.tut2",
      "games.link2248.tut3",
    ],
  },
  {
    id: "nonogram",
    icon: "🎨",
    accentColor: "#14B8A6",
    badgeColor: "#CCFBF1",
    titleKey: "games.nonogram.title",
    subtitleKey: "games.nonogram.subtitle",
    tagKey: "games.nonogram.tag",
    tutorialKeys: [
      "games.nonogram.tut1",
      "games.nonogram.tut2",
      "games.nonogram.tut3",
    ],
  },
] as const;

export const GAME_MAP: Record<GameId, GameDescriptor> = GAME_REGISTRY.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<GameId, GameDescriptor>
);

export function isValidGameId(value: string): value is GameId {
  return value in GAME_MAP;
}
