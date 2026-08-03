import { useEffect } from "react";

export type KeyHandler = (event: KeyboardEvent) => void;
export type KeyMap = Record<string, KeyHandler>;

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return target.isContentEditable;
}

/** True when any aria-modal dialog is mounted (Action Items, Load, End standup, …). */
export function isModalDialogOpen(): boolean {
  return Boolean(document.querySelector('[role="dialog"][aria-modal="true"]'));
}

// Register a global keyboard map. Keys are matched case-insensitively; use
// " " for Space and the raw event.key values otherwise (e.g. "ArrowRight").
// Shortcuts do not fire while the user is typing in an input, or (except Escape)
// while a modal dialog is open — so typeahead / dialog keys do not collide with
// ritual bindings like I → Insights.
export function useKeyboard(map: KeyMap, enabled = true): void {
  useEffect(() => {
    if (!enabled) return;

    const handler = (event: KeyboardEvent) => {
      if (isEditableTarget(event.target)) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      // Escape still closes App-level modals (Load / Shortcuts) that rely on it.
      if (event.key !== "Escape" && isModalDialogOpen()) return;

      const key = event.key;
      const candidate = map[key] ?? map[key.toLowerCase()];
      if (candidate) {
        event.preventDefault();
        candidate(event);
      }
    };

    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [map, enabled]);
}
