// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { LeaderboardCard } from "./components/LeaderboardCard";
import { podiumHasTies, resolveDisplay } from "./lib/leaderboard";
import type {
  InsightCard,
  LeaderboardDisplay,
  LeaderboardEntry,
  LeaderboardVisualization,
} from "./types";

function entry(rank: number, overrides: Partial<LeaderboardEntry> = {}): LeaderboardEntry {
  return {
    id: `e${rank}-${overrides.name ?? "x"}`,
    rank,
    name: overrides.name ?? `Person ${rank}`,
    headline: overrides.headline ?? `Headline ${rank}`,
    ...overrides,
  };
}

function viz(
  entries: LeaderboardEntry[],
  display?: LeaderboardDisplay,
  extra?: Partial<LeaderboardVisualization>,
): LeaderboardVisualization {
  return { type: "leaderboard", entries, display, ...extra };
}

function card(overrides: Partial<InsightCard> = {}): InsightCard {
  return { id: "card", title: "Who moved the needle", summary: "Ranked by impact.", ...overrides };
}

function renderCard(v: LeaderboardVisualization, c: InsightCard = card()) {
  return render(<LeaderboardCard visualization={v} card={c} accent="blue" />);
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("leaderboard display resolution", () => {
  it("detects ties that break the classic podium", () => {
    expect(podiumHasTies([entry(1), entry(2), entry(2), entry(4)])).toBe(true);
    expect(podiumHasTies([entry(1), entry(2), entry(3), entry(4)])).toBe(false);
  });

  it("defaults scores/movement visibility from the data", () => {
    const noExtras = resolveDisplay(viz([entry(1), entry(2)]), false, false);
    expect(noExtras.showScores).toBe(false);
    expect(noExtras.showMovement).toBe(false);

    const withExtras = resolveDisplay(
      viz([entry(1, { score: 9 }), entry(2, { movement: "up" })]),
      false,
      false,
    );
    expect(withExtras.showScores).toBe(true);
    expect(withExtras.showMovement).toBe(true);
  });

  it("forces ranked_list when podium ranks tie", () => {
    const resolved = resolveDisplay(
      viz([entry(1), entry(2), entry(2), entry(4)], { layout: "podium_and_list" }),
      false,
      false,
    );
    expect(resolved.layout).toBe("ranked_list");
  });

  it("suppresses celebration under reduced motion", () => {
    const resolved = resolveDisplay(viz([entry(1)], { celebration: "confetti" }), true, true);
    expect(resolved.celebration).toBe("none");
  });
});

describe("LeaderboardCard rendering", () => {
  it("renders a 2-1-3 podium plus a list for unique ranks", () => {
    const { container } = renderCard(
      viz(
        [entry(1), entry(2), entry(3), entry(4), entry(5)],
        { layout: "podium_and_list" },
      ),
    );
    expect(container.querySelectorAll(".lb-podium__item")).toHaveLength(3);
    expect(container.querySelectorAll(".lb-row-item")).toHaveLength(2);
    expect(container.querySelector(".lb-podium__item--1")).toBeTruthy();
    expect(container.querySelector(".lb-podium__item--2")).toBeTruthy();
    expect(container.querySelector(".lb-podium__item--3")).toBeTruthy();
  });

  it("falls back to a ranked list (no podium) when ranks tie", () => {
    const { container } = renderCard(
      viz([entry(1), entry(2), entry(2), entry(4)], { layout: "podium_and_list" }),
    );
    expect(container.querySelector(".lb-podium")).toBeNull();
    expect(container.querySelectorAll(".lb-row-item")).toHaveLength(4);
  });

  it("preserves author-provided order and never re-sorts", () => {
    const { container } = renderCard(
      viz(
        [
          entry(3, { name: "Gamma" }),
          entry(1, { name: "Alpha" }),
          entry(2, { name: "Beta" }),
        ],
        { layout: "ranked_list" },
      ),
    );
    const names = Array.from(container.querySelectorAll(".lb-row__name")).map((n) => n.textContent);
    expect(names).toEqual(["Gamma", "Alpha", "Beta"]);
  });

  it("truncates to maxVisible and reveals the rest on Show all", () => {
    renderCard(
      viz(
        [entry(1), entry(2), entry(3), entry(4), entry(5)],
        { layout: "ranked_list", maxVisible: 3 },
      ),
    );
    expect(document.querySelectorAll(".lb-row-item")).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: /show all \(5\)/i }));
    expect(document.querySelectorAll(".lb-row-item")).toHaveLength(5);
  });

  it("hides scores when no entry has a score and none is forced", () => {
    const { container } = renderCard(viz([entry(1), entry(2)], { layout: "ranked_list" }));
    expect(container.querySelector(".lb-score")).toBeNull();
  });

  it("expands an entry to reveal its detail on click", () => {
    const { container } = renderCard(
      viz([entry(1, { detail: "The full story." })], { layout: "ranked_list" }),
    );
    const detail = container.querySelector<HTMLElement>('[id^="lb-detail-"]');
    expect(detail).toBeTruthy();
    expect(detail!.hidden).toBe(true);
    fireEvent.click(container.querySelector<HTMLButtonElement>("[data-lb-entry]")!);
    expect(detail!.hidden).toBe(false);
  });

  it("does not advance the ritual when toggling an entry with Space/Enter", () => {
    const { container } = renderCard(
      viz([entry(1, { detail: "story" })], { layout: "ranked_list" }),
    );
    const button = container.querySelector<HTMLButtonElement>("[data-lb-entry]")!;
    const event = new KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true });
    const stop = vi.spyOn(event, "stopPropagation");
    button.dispatchEvent(event);
    expect(stop).toHaveBeenCalled();
  });

  it("falls back to initials when the avatar image fails to load", () => {
    const { container } = renderCard(
      viz(
        [entry(1, { name: "Alpha Beta", avatarUrl: "https://example.com/broken.png" })],
        { layout: "ranked_list", showAvatars: true },
      ),
    );
    const img = container.querySelector<HTMLImageElement>(".avatar img")!;
    expect(img).toBeTruthy();
    fireEvent.error(img);
    expect(container.querySelector(".avatar img")).toBeNull();
    expect(container.querySelector(".avatar__initials")?.textContent).toBe("AB");
  });

  it("omits confetti when the user prefers reduced motion", () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockReturnValue({
        matches: true,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }),
    );
    const { container } = renderCard(
      viz([entry(1), entry(2), entry(3)], { celebration: "confetti" }),
      card({ highlight: true }),
    );
    expect(container.querySelector(".lb-confetti")).toBeNull();
  });
});
