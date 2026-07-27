// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import demo from "../public/demo/daily-brief.example.json";
import { App } from "./App";

const STORAGE_KEY = "daily-brief:last";
const SESSION_KEY = "daily-brief:session";
const VEIL = "Drop a Daily Brief .json to load";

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

function names() {
  return Array.from(document.querySelectorAll(".sp-list .sp-person__name")).map(
    (node) => node.textContent,
  );
}

function renderPeoplePhase() {
  render(<App />);
  fireEvent.click(screen.getByRole("tab", { name: "People" }));
  const items = Array.from(document.querySelectorAll<HTMLLIElement>(".sp-list .sp-item"));
  expect(items.length).toBeGreaterThan(1);
  return items;
}

describe("global file drop target", () => {
  beforeEach(() => {
    installStorage();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(demo));
    localStorage.setItem(
      SESSION_KEY,
      JSON.stringify({
        briefId: demo.meta.id,
        order: demo.people.map((person) => person.id),
        skipped: [],
        done: [],
        currentId: demo.people[0]?.id ?? null,
      }),
    );
    window.history.replaceState({}, "", "/");
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it("stays hidden while an internal element drag bubbles up", () => {
    const [first, second] = renderPeoplePhase();

    fireEvent.dragStart(second, {
      dataTransfer: { types: ["text/plain"], setData: () => {} },
    });
    fireEvent.dragOver(second, { dataTransfer: { types: ["text/plain"] }, clientY: 0 });
    fireEvent.dragOver(first, { dataTransfer: { types: ["text/plain"] }, clientY: 0 });

    expect(screen.queryByText(VEIL)).not.toBeInTheDocument();
  });

  it("appears for a file drag and hides again on leave", () => {
    const [first] = renderPeoplePhase();

    fireEvent.dragEnter(first, { dataTransfer: { types: ["Files"] } });
    fireEvent.dragOver(first, { dataTransfer: { types: ["Files"] } });
    expect(screen.getByText(VEIL)).toBeInTheDocument();

    fireEvent.dragLeave(first, { dataTransfer: { types: ["Files"] } });
    expect(screen.queryByText(VEIL)).not.toBeInTheDocument();
  });

  it("still reorders people by dragging a tile", () => {
    const [first, second] = renderPeoplePhase();
    const original = names();

    fireEvent.dragStart(second, {
      dataTransfer: { types: ["text/plain"], setData: () => {} },
    });
    fireEvent.dragOver(first, { dataTransfer: { types: ["text/plain"] }, clientY: 0 });
    fireEvent.drop(first, { dataTransfer: { types: ["text/plain"] } });

    expect(names()).toEqual([original[1], original[0], ...original.slice(2)]);
  });

  it("loads a brief from a dropped .json file", async () => {
    const [first] = renderPeoplePhase();
    const dropped = { ...demo, meta: { ...demo.meta, title: "Dropped in" } };
    const file = new File([JSON.stringify(dropped)], "brief.json", {
      type: "application/json",
    });

    fireEvent.drop(first, { dataTransfer: { types: ["Files"], files: [file] } });

    await waitFor(() => expect(screen.getByText("Dropped in")).toBeInTheDocument());
    expect(screen.queryByText(VEIL)).not.toBeInTheDocument();
  });
});
