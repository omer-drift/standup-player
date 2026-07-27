import type {
  ColorToken,
  LeaderboardCelebration,
  LeaderboardDensity,
  LeaderboardEntry,
  LeaderboardLayout,
  LeaderboardVisualization,
} from "../types";

export interface ResolvedLeaderboardDisplay {
  layout: LeaderboardLayout;
  density: LeaderboardDensity;
  showRank: boolean;
  showAvatars: boolean;
  showScores: boolean;
  showMovement: boolean;
  maxVisible: number;
  celebration: LeaderboardCelebration;
}

export function anyHasScore(entries: LeaderboardEntry[]): boolean {
  return entries.some(
    (e) => typeof e.score === "number" || (e.scoreDisplay != null && e.scoreDisplay !== ""),
  );
}

export function anyHasMovement(entries: LeaderboardEntry[]): boolean {
  return entries.some((e) => e.movement != null);
}

// True when ranks 1–3 are not all unique (i.e. a tie breaks the classic podium).
// Data provides the correct next rank after a tie (e.g. 1, 2, 2, 4).
export function podiumHasTies(entries: LeaderboardEntry[]): boolean {
  const counts = new Map<number, number>();
  for (const entry of entries) {
    counts.set(entry.rank, (counts.get(entry.rank) ?? 0) + 1);
  }
  for (const [rank, count] of counts) {
    if (rank <= 3 && count > 1) return true;
  }
  return false;
}

function defaultLayout(count: number): LeaderboardLayout {
  if (count <= 1) return "ranked_list";
  if (count <= 3) return "podium";
  return "podium_and_list";
}

export function resolveDisplay(
  viz: LeaderboardVisualization,
  cardHighlight: boolean,
  reduceMotion: boolean,
): ResolvedLeaderboardDisplay {
  const d = viz.display ?? {};
  const entries = viz.entries;
  const requested = d.layout ?? defaultLayout(entries.length);
  // Ties can't render a classic 2–1–3 podium; fall back to a ranked list.
  const layout: LeaderboardLayout =
    requested !== "ranked_list" && podiumHasTies(entries) ? "ranked_list" : requested;
  const celebration = d.celebration ?? (cardHighlight ? "subtle" : "none");

  return {
    layout,
    density: d.density ?? "comfortable",
    showRank: d.showRank ?? true,
    showAvatars: d.showAvatars ?? true,
    showScores: d.showScores ?? anyHasScore(entries),
    showMovement: d.showMovement ?? anyHasMovement(entries),
    maxVisible: d.maxVisible ?? 7,
    celebration: reduceMotion ? "none" : celebration,
  };
}

// Default medal-aligned accent when an entry omits its own accent.
export function entryAccent(
  entry: LeaderboardEntry,
  sectionAccent: ColorToken | undefined,
): ColorToken {
  if (entry.accent) return entry.accent;
  if (entry.rank === 1) return "amber";
  if (entry.rank === 2) return "slate";
  if (entry.rank === 3) return "violet";
  return sectionAccent ?? "blue";
}

// The first entry (in source order) holding each of ranks 1/2/3. Only meaningful
// when there are no podium ties.
export function podiumEntries(entries: LeaderboardEntry[]): LeaderboardEntry[] {
  const result: LeaderboardEntry[] = [];
  for (const rank of [1, 2, 3]) {
    const found = entries.find((e) => e.rank === rank);
    if (found) result.push(found);
  }
  return result;
}
