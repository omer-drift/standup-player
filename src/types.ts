// Types mirror schema/daily-brief.schema.json (Daily Brief schema v2).
// The Ajv validator is the runtime source of truth; these types are for DX.

export type ColorToken =
  | "teal"
  | "red"
  | "amber"
  | "blue"
  | "violet"
  | "slate";

export type Priority = "highest" | "high" | "medium" | "low" | "lowest";

export type PersonStatus = "active" | "skipped" | "ooo";

export interface Metric {
  label: string;
  value: string | number;
}

export interface Meta {
  id: string;
  date: string;
  timezone: string;
  generatedAt: string;
  title?: string;
  subtitle?: string;
  team: { key: string; name: string };
  sources: string[];
  /** Optional Slack channel hint for automation / docs (not used for Send). */
  channel?: string;
}

export interface Ritual {
  flow: ["insights", "people"];
  insightsMode: "cards";
  peopleMode: "walker";
  defaultSecondsPerPerson: number;
  openingPrompt?: string;
  closingPrompt?: string;
}

export interface Scope {
  key: string;
  label: string;
  icon: string;
  color: ColorToken;
  description?: string;
  sortOrder: number;
}

export type MovementDirection = "up" | "down" | "same" | "new";

export type LeaderboardLayout = "podium" | "ranked_list" | "podium_and_list";

export type LeaderboardDensity = "comfortable" | "compact";

export type LeaderboardCelebration = "none" | "subtle" | "confetti";

export interface LeaderboardBadge {
  label: string;
  icon?: string;
  color?: ColorToken;
}

export interface LeaderboardDisplay {
  layout?: LeaderboardLayout;
  density?: LeaderboardDensity;
  showRank?: boolean;
  showAvatars?: boolean;
  showScores?: boolean;
  showMovement?: boolean;
  maxVisible?: number;
  celebration?: LeaderboardCelebration;
}

export interface LeaderboardEntry {
  id: string;
  rank: number;
  rankLabel?: string;
  name: string;
  displayName?: string;
  personId?: string;
  avatarUrl?: string;
  emoji?: string;
  headline: string;
  detail?: string;
  /** Absolute impact for the window, 1–5. Never derived from rank. */
  stars?: number;
  score?: number;
  scoreDisplay?: string;
  movement?: MovementDirection;
  movementDelta?: number;
  badge?: LeaderboardBadge;
  accent?: ColorToken;
  highlights?: string[];
  stats?: Metric[];
  url?: string;
}

export interface LeaderboardVisualization {
  type: "leaderboard";
  rankingLabel?: string;
  methodology?: string;
  periodLabel?: string;
  scoreLabel?: string;
  display?: LeaderboardDisplay;
  entries: LeaderboardEntry[];
}

// Discriminated union of specialized card renderers. Adding a member here forces
// an exhaustive-switch compile error in the card dispatcher until it is handled.
export type CardVisualization = LeaderboardVisualization;

export interface InsightCard {
  id: string;
  title: string;
  summary: string;
  url?: string;
  emoji?: string;
  highlight?: boolean;
  metrics?: Metric[];
  tags?: string[];
  source?: string;
  visualization?: CardVisualization;
}

export interface InsightSection {
  id: string;
  title: string;
  subtitle?: string;
  icon?: string;
  accent?: ColorToken;
  priority?: number;
  cards: InsightCard[];
}

export interface AgendaItem {
  id: string;
  scope: string;
  title: string;
  summary: string;
  url?: string;
  jiraKey?: string;
  prUrl?: string;
  status?: string;
  daysInStatus?: number;
  labels?: string[];
  priority?: Priority;
  emoji?: string;
  highlight?: boolean;
  talkTrack?: string;
  sortOrder?: number;
}

export interface Person {
  id: string;
  name: string;
  displayName?: string;
  avatarUrl?: string;
  role?: string;
  /** Slack member ID (U… / W…). Required for working <@ID> tags when posting. */
  slackUserId?: string;
  status: PersonStatus;
  skipReason?: string;
  sortOrder?: number;
  opener?: string;
  agenda: AgendaItem[];
}

export interface DailyBrief {
  schemaVersion: 2;
  meta: Meta;
  ritual: Ritual;
  scopes: Scope[];
  insights: InsightSection[];
  people: Person[];
  extras?: Record<string, unknown>;
}

export type Phase = "insights" | "people";
