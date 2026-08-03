import { useLayoutEffect, useState, type CSSProperties, type RefObject } from "react";

const DEFAULT_MAX_HEIGHT = 260;
const DEFAULT_GAP = 4;

interface Options {
  maxHeight?: number;
  gap?: number;
  /** Extra deps that should recompute position (e.g. candidate count). */
  deps?: unknown[];
}

/**
 * Fixed-position styles for a menu portaled to `document.body`, anchored to a
 * trigger. Opens downward when there is room, otherwise upward.
 */
export function useAnchoredMenuPosition(
  open: boolean,
  anchorRef: RefObject<HTMLElement | null>,
  menuRef: RefObject<HTMLElement | null>,
  options: Options = {},
): CSSProperties {
  const maxHeight = options.maxHeight ?? DEFAULT_MAX_HEIGHT;
  const gap = options.gap ?? DEFAULT_GAP;
  const deps = options.deps ?? [];
  const [style, setStyle] = useState<CSSProperties>({
    position: "fixed",
    visibility: "hidden",
  });

  useLayoutEffect(() => {
    if (!open) {
      setStyle({ position: "fixed", visibility: "hidden" });
      return;
    }

    const update = () => {
      const anchor = anchorRef.current;
      if (!anchor) return;
      const rect = anchor.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom - gap;
      const spaceAbove = rect.top - gap;
      const menuHeight = menuRef.current?.scrollHeight ?? maxHeight;
      const desired = Math.min(maxHeight, menuHeight);
      const openUpward = spaceBelow < desired && spaceAbove > spaceBelow;
      const available = Math.max(0, openUpward ? spaceAbove : spaceBelow);
      const height = Math.min(maxHeight, available || maxHeight);

      setStyle({
        position: "fixed",
        top: openUpward ? Math.max(gap, rect.top - gap - height) : rect.bottom + gap,
        left: rect.left,
        width: rect.width,
        maxHeight: height,
        visibility: "visible",
        zIndex: 80,
      });
    };

    update();
    window.addEventListener("resize", update);
    // Capture scroll from nested overflow containers (e.g. modal body).
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- deps forwarded by caller
  }, [open, anchorRef, menuRef, maxHeight, gap, ...deps]);

  return style;
}
