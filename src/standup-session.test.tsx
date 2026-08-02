// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StandupPanel } from "./components/StandupPanel";
import { useStandupSession } from "./hooks/useStandupSession";
import { formatClock, parseClock } from "./components/PanelTimer";
import { DEFAULT_TIMER_SECONDS } from "./lib/storage";
import type { Person } from "./types";

const SESSION_KEY = "daily-brief:session";

const people: Person[] = [
  { id: "one", name: "Person One", status: "active", agenda: [] },
  { id: "two", name: "Person Two", status: "active", agenda: [] },
  { id: "three", name: "Person Three", status: "active", agenda: [] },
];

function installStorage() {
  const values = new Map<string, string>();
  const storage: Storage = {
    get length() {
      return values.size;
    },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => values.delete(key),
    setItem: (key, value) => values.set(key, String(value)),
  };
  Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true });
  Object.defineProperty(window, "localStorage", { value: storage, configurable: true });
}

function seedSession(
  done: string[],
  currentId = "one",
  skipped: string[] = [],
  overtimeShame: string[] = [],
) {
  localStorage.setItem(
    SESSION_KEY,
    JSON.stringify({
      briefId: "brief-1",
      order: people.map((person) => person.id),
      skipped,
      done,
      currentId,
      overtimeShame,
    }),
  );
}

function StandupHarness({ onFinish = () => undefined }: { onFinish?: () => void }) {
  const session = useStandupSession(people, "brief-1", true);
  return (
    <>
      <StandupPanel
        session={session}
        collapsed={false}
        onToggleCollapsed={() => undefined}
        onFinish={onFinish}
      />
      <output data-testid="current">{session.current?.id}</output>
      <output data-testid="done">{[...session.doneIds].sort().join(",")}</output>
      <output data-testid="shame">{[...session.overtimeShameIds].sort().join(",")}</output>
      <output data-testid="timer">
        {session.timer.remaining}:{String(session.timer.running)}
      </output>
    </>
  );
}

beforeEach(installStorage);
afterEach(cleanup);

describe("standup session", () => {
  it("keeps an idle speaker undone when Next is used", () => {
    const { result } = renderHook(() => useStandupSession(people, "brief-1", true));

    expect(result.current.presetSeconds).toBe(DEFAULT_TIMER_SECONDS);
    expect(result.current.timer.remaining).toBe(60);
    expect(result.current.timer.idle).toBe(true);

    act(() => result.current.next());

    expect(result.current.current?.id).toBe("two");
    expect(result.current.doneIds.size).toBe(0);
    expect(result.current.timer.remaining).toBe(60);
    expect(result.current.timer.running).toBe(false);
    expect(result.current.timer.idle).toBe(true);
  });

  it("marks the current speaker done on Next after their timer was played", () => {
    const { result } = renderHook(() => useStandupSession(people, "brief-1", true));

    act(() => result.current.timer.start());
    act(() => result.current.timer.pause());
    act(() => result.current.next());

    expect(result.current.current?.id).toBe("two");
    expect(result.current.doneIds.has("one")).toBe(true);
  });

  it("does not mark a revisited speaker done when Previous is used", () => {
    const { result } = renderHook(() => useStandupSession(people, "brief-1", true));

    act(() => result.current.next());
    act(() => result.current.timer.start());
    act(() => result.current.prev());

    expect(result.current.current?.id).toBe("one");
    expect(result.current.doneIds.has("two")).toBe(false);
  });

  it("persists order, completion, and skip state per brief", () => {
    const first = renderHook(() => useStandupSession(people, "brief-1", true));
    act(() => {
      first.result.current.moveTo("three", 0);
      first.result.current.next();
      first.result.current.skip("two");
    });
    first.unmount();

    const restored = renderHook(() => useStandupSession(people, "brief-1", true));
    expect(restored.result.current.active.map((person) => person.id)).toEqual(["three", "one"]);
    expect(restored.result.current.skippedIds.has("two")).toBe(true);
  });

  it("persists action items for the brief session", () => {
    const first = renderHook(() => useStandupSession(people, "brief-1", true));
    act(() => {
      first.result.current.addActionItem("two", "Follow up with @Person One");
    });
    expect(first.result.current.actionItems).toHaveLength(1);
    first.unmount();

    const restored = renderHook(() => useStandupSession(people, "brief-1", true));
    expect(restored.result.current.actionItems).toEqual([
      expect.objectContaining({
        ownerId: "two",
        ownerName: "Person Two",
        message: "Follow up with @Person One",
      }),
    ]);

    act(() => restored.result.current.removeActionItem(restored.result.current.actionItems[0]!.id));
    expect(restored.result.current.actionItems).toHaveLength(0);
  });

  it("clears done status when a person is skipped", () => {
    seedSession(["one"]);
    const { result } = renderHook(() => useStandupSession(people, "brief-1", true));

    expect(result.current.doneIds.has("one")).toBe(true);

    act(() => result.current.skip("one"));

    expect(result.current.skippedIds.has("one")).toBe(true);
    expect(result.current.doneIds.has("one")).toBe(false);
  });

  it("clears done status when a person is unskipped", () => {
    seedSession(["one"], "two", ["one"]);
    const { result } = renderHook(() => useStandupSession(people, "brief-1", true));

    expect(result.current.skippedIds.has("one")).toBe(true);
    expect(result.current.doneIds.has("one")).toBe(true);

    act(() => result.current.unskip("one"));

    expect(result.current.skippedIds.has("one")).toBe(false);
    expect(result.current.doneIds.has("one")).toBe(false);
  });

  it("requests the end of the standup instead of advancing on the last person", () => {
    seedSession([], "three");
    const onFinish = vi.fn();
    render(<StandupHarness onFinish={onFinish} />);

    const done = screen.getByRole("button", { name: "Done" });
    expect(done).toBeEnabled();

    fireEvent.click(done);

    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("current")).toHaveTextContent("three");
  });

  it("still advances and applies the auto-done rule on a non-last person", () => {
    const onFinish = vi.fn();
    render(<StandupHarness onFinish={onFinish} />);

    fireEvent.click(screen.getByRole("button", { name: "Start timer" }));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    expect(onFinish).not.toHaveBeenCalled();
    expect(screen.getByTestId("current")).toHaveTextContent("two");
    expect(screen.getByTestId("done")).toHaveTextContent(/^one$/);
  });

  it("persists cleared done after skip", () => {
    seedSession(["one"]);
    const first = renderHook(() => useStandupSession(people, "brief-1", true));
    act(() => {
      first.result.current.skip("one");
    });
    expect(first.result.current.doneIds.has("one")).toBe(false);
    first.unmount();

    const restored = renderHook(() => useStandupSession(people, "brief-1", true));
    expect(restored.result.current.skippedIds.has("one")).toBe(true);
    expect(restored.result.current.doneIds.has("one")).toBe(false);
  });
});

describe("standup done context menu", () => {
  it("marks a played speaker done while preserving the target's done state", () => {
    seedSession(["two"]);
    render(<StandupHarness />);

    fireEvent.click(screen.getByRole("button", { name: "Start timer" }));
    fireEvent.click(screen.getByRole("button", { name: "Person Two" }));

    expect(screen.getByTestId("current")).toHaveTextContent("two");
    expect(screen.getByTestId("done")).toHaveTextContent(/^one,two$/);
    expect(screen.getByTestId("timer")).toHaveTextContent("60:true");
  });

  it("keeps an idle speaker undone when selecting another person", () => {
    render(<StandupHarness />);

    fireEvent.click(screen.getByRole("button", { name: "Person Two" }));

    expect(screen.getByTestId("current")).toHaveTextContent("two");
    expect(screen.getByTestId("done")).toBeEmptyDOMElement();
  });

  it("marks done and undone only through the context menu", () => {
    render(<StandupHarness />);
    const person = screen.getByRole("button", { name: "Person One" });

    fireEvent.contextMenu(person, { clientX: 80, clientY: 120 });
    fireEvent.click(screen.getByRole("menuitem", { name: "Mark as done" }));
    expect(screen.getByTestId("done")).toHaveTextContent(/^one$/);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();

    fireEvent.contextMenu(person, { clientX: 80, clientY: 120 });
    fireEvent.click(screen.getByRole("menuitem", { name: "Mark as undone" }));
    expect(screen.getByTestId("done")).toBeEmptyDOMElement();
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("resets and pauses the timer when the current person is marked undone", () => {
    vi.useFakeTimers();
    seedSession(["one"]);
    const view = render(<StandupHarness />);

    fireEvent.click(screen.getByRole("button", { name: "Start timer" }));
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.getByTestId("timer")).toHaveTextContent("59:true");

    fireEvent.contextMenu(screen.getByRole("button", { name: "Person One" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Mark as undone" }));

    expect(screen.getByTestId("done")).toBeEmptyDOMElement();
    expect(screen.getByTestId("timer")).toHaveTextContent("60:false");

    view.unmount();
    vi.useRealTimers();
  });
});

describe("editable timer text", () => {
  it("parses m:ss and bare seconds", () => {
    expect(parseClock("1:00")).toBe(60);
    expect(parseClock("01:30")).toBe(90);
    expect(parseClock("45")).toBe(45);
    expect(parseClock("1:99")).toBeNull();
    expect(formatClock(60)).toBe("01:00");
    expect(formatClock(-4)).toBe("+00:04");
  });
});

describe("overtime shame badge", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("marks shame once remaining hits −60s during a turn", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useStandupSession(people, "brief-1", true));

    act(() => result.current.setTimerSeconds(5));
    act(() => result.current.timer.start());
    act(() => vi.advanceTimersByTime(64_000));
    expect(result.current.timer.remaining).toBe(-59);
    expect(result.current.overtimeShameIds.has("one")).toBe(false);

    act(() => vi.advanceTimersByTime(1000));
    expect(result.current.timer.remaining).toBe(-60);
    expect(result.current.overtimeShameIds.has("one")).toBe(true);
  });

  it("does not mark brief overtime under the 60s threshold", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useStandupSession(people, "brief-1", true));

    act(() => result.current.setTimerSeconds(5));
    act(() => result.current.timer.start());
    act(() => vi.advanceTimersByTime(35_000));
    expect(result.current.timer.remaining).toBe(-30);

    act(() => result.current.next());

    expect(result.current.current?.id).toBe("two");
    expect(result.current.doneIds.has("one")).toBe(true);
    expect(result.current.overtimeShameIds.has("one")).toBe(false);
  });

  it("keeps shame after moving on and persists for the session", () => {
    vi.useFakeTimers();
    const first = renderHook(() => useStandupSession(people, "brief-1", true));

    act(() => first.result.current.setTimerSeconds(5));
    act(() => first.result.current.timer.start());
    act(() => vi.advanceTimersByTime(65_000));
    act(() => first.result.current.next());

    expect(first.result.current.current?.id).toBe("two");
    expect(first.result.current.overtimeShameIds.has("one")).toBe(true);
    expect(first.result.current.overtimeShameIds.has("two")).toBe(false);
    first.unmount();

    const restored = renderHook(() => useStandupSession(people, "brief-1", true));
    expect(restored.result.current.overtimeShameIds.has("one")).toBe(true);
    expect(restored.result.current.doneIds.has("one")).toBe(true);
  });

  it("shows the shame badge next to a done person who earned it", () => {
    seedSession(["one"], "two", [], ["one"]);
    render(<StandupHarness />);

    expect(screen.getByTestId("shame")).toHaveTextContent(/^one$/);
    expect(screen.getByRole("img", { name: "Went over by more than a minute" })).toHaveTextContent(
      "💩",
    );
  });

  it("hides the badge until the person is marked done", () => {
    seedSession([], "one", [], ["one"]);
    render(<StandupHarness />);

    expect(screen.getByTestId("shame")).toHaveTextContent(/^one$/);
    expect(
      screen.queryByRole("img", { name: "Went over by more than a minute" }),
    ).not.toBeInTheDocument();
  });
});
