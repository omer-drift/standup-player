// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useKeyboard } from "./hooks/useKeyboard";

function Harness({
  onI,
  showModal,
}: {
  onI: () => void;
  showModal: boolean;
}) {
  useKeyboard({ i: onI });
  return showModal ? (
    <div role="dialog" aria-modal="true" aria-label="Test dialog">
      Modal
    </div>
  ) : (
    <div>No modal</div>
  );
}

afterEach(cleanup);

describe("useKeyboard modal gate", () => {
  it("suppresses non-Escape shortcuts while an aria-modal dialog is open", () => {
    const onI = vi.fn();
    render(<Harness onI={onI} showModal />);

    fireEvent.keyDown(window, { key: "i" });
    expect(onI).not.toHaveBeenCalled();
  });

  it("fires shortcuts when no modal dialog is present", () => {
    const onI = vi.fn();
    render(<Harness onI={onI} showModal={false} />);

    fireEvent.keyDown(window, { key: "i" });
    expect(onI).toHaveBeenCalledTimes(1);
  });
});
