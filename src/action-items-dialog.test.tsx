// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ActionItemsDialog } from "./components/ActionItemsDialog";
import type { ActionItem } from "./lib/actionItems";
import type { Person } from "./types";

const people: Person[] = [
  {
    id: "p1",
    name: "Aviv Atedgi",
    displayName: "Aviv Atedgi",
    status: "active",
    agenda: [],
  },
  {
    id: "p2",
    name: "Omer Chen",
    displayName: "Omer Chen",
    status: "active",
    agenda: [],
  },
];

afterEach(cleanup);

describe("ActionItemsDialog mention Enter", () => {
  it("Enter picks a mention and closes the menu; next Enter adds the item", () => {
    const onAdd = vi.fn(
      (ownerId: string, message: string): ActionItem => ({
        id: "a1",
        ownerId,
        ownerName: "Aviv Atedgi",
        message: message.trim(),
        createdAt: new Date(0).toISOString(),
      }),
    );

    render(
      <ActionItemsDialog
        people={people}
        items={[]}
        defaultOwnerId="p1"
        onAdd={onAdd}
        onUpdate={() => null}
        onRemove={() => undefined}
        onClose={() => undefined}
      />,
    );

    const input = screen.getByLabelText("Message");
    fireEvent.change(input, {
      target: { value: "talk with @Omer", selectionStart: 15 },
    });

    const menu = screen.getByRole("listbox", { name: "Mention someone" });
    expect(menu).toBeInTheDocument();
    expect(screen.getByRole("option", { name: /@Omer Chen/i })).toBeInTheDocument();

    fireEvent.keyDown(input, { key: "Enter" });

    expect(input).toHaveValue("talk with @Omer Chen ");
    expect(
      screen.queryByRole("listbox", { name: "Mention someone" }),
    ).not.toBeInTheDocument();
    expect(onAdd).not.toHaveBeenCalled();

    fireEvent.keyDown(input, { key: "Enter" });

    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(onAdd).toHaveBeenCalledWith("p1", "talk with @Omer Chen ");
  });
});
