// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PersonPicker } from "./components/PersonPicker";
import type { Person } from "./types";

const people: Person[] = [
  {
    id: "p1",
    name: "Aviv",
    displayName: "Aviv",
    avatarUrl: "https://example.com/aviv.png",
    status: "active",
    agenda: [],
  },
  {
    id: "p2",
    name: "Boris",
    displayName: "Boris",
    status: "active",
    agenda: [],
  },
  {
    id: "p3",
    name: "Ido",
    displayName: "Ido",
    status: "active",
    agenda: [],
  },
  {
    id: "p4",
    name: "Yam Cohen",
    displayName: "Yam",
    status: "active",
    agenda: [],
  },
];

afterEach(cleanup);

describe("PersonPicker", () => {
  it("shows the selected person with avatar and opens a custom listbox", () => {
    render(
      <PersonPicker
        people={people}
        value="p1"
        onChange={() => undefined}
        aria-label="Owner"
      />,
    );

    const trigger = screen.getByRole("combobox", { name: "Owner" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger.querySelector(".avatar img")).toHaveAttribute(
      "src",
      "https://example.com/aviv.png",
    );
    expect(trigger).toHaveTextContent("Aviv");
    expect(document.querySelector("select")).toBeNull();

    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("listbox", { name: "Owner" })).toBeInTheDocument();
    expect(screen.getAllByRole("option")).toHaveLength(4);
    expect(screen.getByRole("option", { name: "Boris" })).toBeInTheDocument();
  });

  it("portals the menu to document.body with fixed positioning", () => {
    render(
      <div className="modal__body" style={{ overflow: "hidden", height: 40 }}>
        <PersonPicker
          people={people}
          value="p1"
          onChange={() => undefined}
          aria-label="Owner"
        />
      </div>,
    );

    fireEvent.click(screen.getByRole("combobox", { name: "Owner" }));
    const listbox = screen.getByRole("listbox", { name: "Owner" });
    expect(listbox.classList.contains("person-picker__menu--portal")).toBe(true);
    expect(listbox.parentElement).toBe(document.body);
    expect(listbox).toHaveStyle({ position: "fixed" });
  });

  it("selects a person via click and keyboard", () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <PersonPicker
        people={people}
        value="p1"
        onChange={onChange}
        aria-label="Owner"
      />,
    );

    const trigger = screen.getByRole("combobox", { name: "Owner" });
    fireEvent.click(trigger);
    fireEvent.mouseDown(screen.getByRole("option", { name: "Boris" }));
    expect(onChange).toHaveBeenCalledWith("p2");

    rerender(
      <PersonPicker
        people={people}
        value="p2"
        onChange={onChange}
        aria-label="Owner"
      />,
    );

    fireEvent.keyDown(trigger, { key: "ArrowDown" });
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    fireEvent.keyDown(trigger, { key: "ArrowDown" });
    fireEvent.keyDown(trigger, { key: "Enter" });
    expect(onChange).toHaveBeenLastCalledWith("p3");
  });

  it("typeahead jumps to a matching person by name prefix", () => {
    const onChange = vi.fn();
    render(
      <PersonPicker
        people={people}
        value="p1"
        onChange={onChange}
        aria-label="Owner"
      />,
    );

    const trigger = screen.getByRole("combobox", { name: "Owner" });
    fireEvent.click(trigger);

    act(() => {
      fireEvent.keyDown(window, { key: "i", bubbles: true });
    });
    expect(screen.getByRole("option", { name: "Ido" })).toHaveClass("is-active");

    fireEvent.keyDown(trigger, { key: "Enter" });
    expect(onChange).toHaveBeenCalledWith("p3");
  });

  it("closes on Escape and outside click without using a native select", () => {
    render(
      <div>
        <PersonPicker
          people={people}
          value="p1"
          onChange={() => undefined}
          aria-label="Owner"
        />
        <button type="button">Outside</button>
      </div>,
    );

    const trigger = screen.getByRole("combobox", { name: "Owner" });
    fireEvent.click(trigger);
    expect(screen.getByRole("listbox")).toBeInTheDocument();

    act(() => {
      fireEvent.keyDown(window, { key: "Escape" });
    });
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();

    fireEvent.click(trigger);
    expect(screen.getByRole("listbox")).toBeInTheDocument();
    fireEvent.mouseDown(screen.getByRole("button", { name: "Outside" }));
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });
});
