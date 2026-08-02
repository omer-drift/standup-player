import type { ActionItem } from "./actionItems";
import type { DailyBrief, Person } from "../types";

// Accumulates wall-clock time per key. Call mark(key) whenever the active key
// changes; the elapsed time since the previous mark is credited to the previous
// key. snapshot() includes the in-flight segment without closing it.
export class SegmentTimer {
  private totals = new Map<string, number>();
  private currentKey: string | null = null;
  private since = 0;

  mark(key: string | null, now: number = Date.now()): void {
    if (this.currentKey !== null) {
      const prior = this.totals.get(this.currentKey) ?? 0;
      this.totals.set(this.currentKey, prior + (now - this.since));
    }
    this.currentKey = key;
    this.since = now;
  }

  snapshot(now: number = Date.now()): Record<string, number> {
    const result: Record<string, number> = {};
    for (const [key, ms] of this.totals) result[key] = ms;
    if (this.currentKey !== null) {
      result[this.currentKey] = (result[this.currentKey] ?? 0) + (now - this.since);
    }
    return result;
  }
}

export type PersonOutcome = "covered" | "skipped" | "ooo" | "not reached";

export interface PersonMetric {
  id: string;
  name: string;
  outcome: PersonOutcome;
  seconds: number;
}

export interface NamedMetric {
  id: string;
  title: string;
  seconds: number;
}

export interface StandupMetadata {
  generatedAt: string;
  brief: {
    id: string;
    date: string;
    title?: string;
    team: string;
  };
  totals: {
    standupSeconds: number;
    insightsSeconds: number;
    peopleSeconds: number;
  };
  timerPresetSeconds: number;
  sections: NamedMetric[];
  people: PersonMetric[];
  actionItems: ActionItem[];
}

const toSeconds = (ms: number): number => Math.max(0, Math.round(ms / 1000));

export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}h ${m}m ${s}s`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

export interface BuildMetadataInput {
  brief: DailyBrief;
  people: Person[];
  sectionMs: Record<string, number>;
  personMs: Record<string, number>;
  phaseMs: Record<string, number>;
  doneIds: Set<string>;
  skippedIds: Set<string>;
  timerPresetSeconds: number;
  actionItems?: ActionItem[];
}

export function buildMetadata({
  brief,
  people,
  sectionMs,
  personMs,
  phaseMs,
  doneIds,
  skippedIds,
  timerPresetSeconds,
  actionItems = [],
}: BuildMetadataInput): StandupMetadata {
  const insightsSeconds = toSeconds(phaseMs.insights ?? 0);
  const peopleSeconds = toSeconds(phaseMs.people ?? 0);

  const outcomeOf = (person: Person): PersonOutcome => {
    if (person.status === "ooo") return "ooo";
    if (skippedIds.has(person.id)) return "skipped";
    if (doneIds.has(person.id)) return "covered";
    return "not reached";
  };

  return {
    generatedAt: new Date().toISOString(),
    brief: {
      id: brief.meta.id,
      date: brief.meta.date,
      title: brief.meta.title,
      team: brief.meta.team.name,
    },
    totals: {
      standupSeconds: insightsSeconds + peopleSeconds,
      insightsSeconds,
      peopleSeconds,
    },
    timerPresetSeconds,
    sections: brief.insights.map((section) => ({
      id: section.id,
      title: section.title,
      seconds: toSeconds(sectionMs[section.id] ?? 0),
    })),
    people: people.map((person) => ({
      id: person.id,
      name: person.displayName || person.name,
      outcome: outcomeOf(person),
      seconds: toSeconds(personMs[person.id] ?? 0),
    })),
    actionItems: actionItems.map((item) => ({ ...item })),
  };
}

export function metadataToMarkdown(meta: StandupMetadata): string {
  const lines: string[] = [];
  const title = meta.brief.title ?? "Daily standup";
  lines.push(`# ${title} — ${meta.brief.date}`);
  lines.push(`${meta.brief.team} · total ${formatDuration(meta.totals.standupSeconds)}`);
  lines.push("");
  lines.push(
    `- Insights: ${formatDuration(meta.totals.insightsSeconds)}`,
    `- People walker: ${formatDuration(meta.totals.peopleSeconds)}`,
    `- Timer preset: ${formatDuration(meta.timerPresetSeconds)} per person`,
  );

  if (meta.sections.length > 0) {
    lines.push("", "## Insight sections");
    for (const section of meta.sections) {
      lines.push(`- ${section.title} — ${formatDuration(section.seconds)}`);
    }
  }

  if (meta.people.length > 0) {
    lines.push("", "## People");
    for (const person of meta.people) {
      const suffix = person.outcome === "covered" ? "" : ` (${person.outcome})`;
      lines.push(`- ${person.name} — ${formatDuration(person.seconds)}${suffix}`);
    }
  }

  if (meta.actionItems.length > 0) {
    lines.push("", "## Action items");
    for (const item of meta.actionItems) {
      lines.push(`- @${item.ownerName}: ${item.message}`);
    }
  }

  return `${lines.join("\n")}\n`;
}

export function metadataFilename(meta: StandupMetadata): string {
  const safeId = meta.brief.id.replace(/[^a-z0-9-_]+/gi, "-");
  return `standup-${safeId || meta.brief.date}.json`;
}
