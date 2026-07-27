import { describe, expect, it } from "vitest";
import demo from "../public/demo/daily-brief.example.json";
import {
  SegmentTimer,
  buildMetadata,
  metadataFilename,
  metadataToMarkdown,
} from "./lib/metrics";
import type { DailyBrief } from "./types";

describe("standup metadata", () => {
  it("attributes elapsed wall time to the active segment", () => {
    const timer = new SegmentTimer();
    timer.mark("insights", 1_000);
    timer.mark("people", 4_500);
    expect(timer.snapshot(7_000)).toEqual({ insights: 3_500, people: 2_500 });
  });

  it("exports exact JSON fields and a readable Markdown recap", () => {
    const brief = demo as unknown as DailyBrief;
    const first = brief.people[0]!;
    const second = brief.people[1]!;
    const metadata = buildMetadata({
      brief,
      people: [first, second],
      sectionMs: { [brief.insights[0]!.id]: 12_000 },
      personMs: { [first.id]: 61_000, [second.id]: 4_000 },
      phaseMs: { insights: 12_000, people: 65_000 },
      doneIds: new Set([first.id]),
      skippedIds: new Set([second.id]),
      timerPresetSeconds: 60,
    });

    expect(metadata.totals).toEqual({
      standupSeconds: 77,
      insightsSeconds: 12,
      peopleSeconds: 65,
    });
    expect(metadata.people[0]?.outcome).toBe("covered");
    expect(metadata.people[1]?.outcome).toBe("skipped");
    expect(metadataToMarkdown(metadata)).toContain("Timer preset: 1m 0s per person");
    expect(metadataFilename(metadata)).toMatch(/^standup-.+\.json$/);
  });
});
