import type { GameDescriptor, GameId } from "@/types/game";

/**
 * Registry of all 8 puzzle games. Adding or reordering games only requires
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
    id: "woodblock",
    icon: "🪵",
    accentColor: "#B45309",
    badgeColor: "#FEF3C7",
    titleKey: "games.woodblock.title",
    subtitleKey: "games.woodblock.subtitle",
    tagKey: "games.woodblock.tag",
    tutorialKeys: [
      "games.woodblock.tut1",
      "games.woodblock.tut2",
      "games.woodblock.tut3",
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
  {
    id: "sumbreak",
    icon: "⚪",
    accentColor: "#06B6D4",
    badgeColor: "#CFFAFE",
    titleKey: "games.sumbreak.title",
    subtitleKey: "games.sumbreak.subtitle",
    tagKey: "games.sumbreak.tag",
    tutorialKeys: [
      "games.sumbreak.tut1",
      "games.sumbreak.tut2",
      "games.sumbreak.tut3",
    ],
  },
  {
    id: "tango",
    icon: "🌗",
    accentColor: "#F97316",
    badgeColor: "#FFEDD5",
    titleKey: "games.tango.title",
    subtitleKey: "games.tango.subtitle",
    tagKey: "games.tango.tag",
    tutorialKeys: [
      "games.tango.tut1",
      "games.tango.tut2",
      "games.tango.tut3",
    ],
  },
  {
    id: "wordpath",
    icon: "🔤",
    accentColor: "#E11D48",
    badgeColor: "#FFE4E6",
    titleKey: "games.wordpath.title",
    subtitleKey: "games.wordpath.subtitle",
    tagKey: "games.wordpath.tag",
    tutorialKeys: [
      "games.wordpath.tut1",
      "games.wordpath.tut2",
      "games.wordpath.tut3",
    ],
  },
  {
    id: "wordle",
    icon: "🟩",
    accentColor: "#22C55E",
    badgeColor: "#DCFCE7",
    titleKey: "games.wordle.title",
    subtitleKey: "games.wordle.subtitle",
    tagKey: "games.wordle.tag",
    tutorialKeys: [
      "games.wordle.tut1",
      "games.wordle.tut2",
      "games.wordle.tut3",
    ],
  },
  {
    id: "zip",
    icon: "🧬",
    accentColor: "#0D9488",
    badgeColor: "#CCFBF1",
    titleKey: "games.zip.title",
    subtitleKey: "games.zip.subtitle",
    tagKey: "games.zip.tag",
    tutorialKeys: [
      "games.zip.tut1",
      "games.zip.tut2",
      "games.zip.tut3",
    ],
  },
  {
    id: "arrowflow",
    icon: "🏹",
    accentColor: "#4F46E5",
    badgeColor: "#EDE9FE",
    titleKey: "games.arrowflow.title",
    subtitleKey: "games.arrowflow.subtitle",
    tagKey: "games.arrowflow.tag",
    tutorialKeys: [
      "games.arrowflow.tut1",
      "games.arrowflow.tut2",
      "games.arrowflow.tut3",
    ],
  },
  {
    id: "arrowescape",
    icon: "🏹",
    accentColor: "#EF4444",
    badgeColor: "#FECACA",
    titleKey: "games.arrowescape.title",
    subtitleKey: "games.arrowescape.subtitle",
    tagKey: "games.arrowescape.tag",
    tutorialKeys: [
      "games.arrowescape.tut1",
      "games.arrowescape.tut2",
      "games.arrowescape.tut3",
    ],
  },
  {
    id: "roundabout",
    icon: "🚗",
    accentColor: "#2FD673",
    badgeColor: "#DCFCE7",
    titleKey: "games.roundabout.title",
    subtitleKey: "games.roundabout.subtitle",
    tagKey: "games.roundabout.tag",
    tutorialKeys: [
      "games.roundabout.tut1",
      "games.roundabout.tut2",
      "games.roundabout.tut3",
    ],
  },
  {
    id: "ludoarena",
    icon: "🎲",
    accentColor: "#E11D48",
    badgeColor: "#FFE4E6",
    titleKey: "games.ludoarena.title",
    subtitleKey: "games.ludoarena.subtitle",
    tagKey: "games.ludoarena.tag",
    tutorialKeys: [
      "games.ludoarena.tut1",
      "games.ludoarena.tut2",
      "games.ludoarena.tut3",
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
