import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";
import { personDisplayName } from "../lib/actionItems";
import type { Person } from "../types";
import { useAnchoredMenuPosition } from "../hooks/useAnchoredMenuPosition";
import { Avatar } from "./Avatar";

interface Props {
  id?: string;
  people: Person[];
  value: string;
  onChange: (personId: string) => void;
  disabled?: boolean;
  /** Accessible name when no external label is wired via htmlFor. */
  "aria-label"?: string;
}

const TYPEAHEAD_RESET_MS = 700;

/**
 * Custom person dropdown — avatar + name, keyboard listbox, no native &lt;select&gt;.
 * Menu is portaled to document.body so it is not clipped by modal overflow.
 */
export function PersonPicker({
  id,
  people,
  value,
  onChange,
  disabled = false,
  "aria-label": ariaLabel,
}: Props) {
  const reactId = useId();
  const listboxId = `${reactId}-listbox`;
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLUListElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const typeaheadRef = useRef({ buffer: "", timer: 0 as ReturnType<typeof setTimeout> | 0 });
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const activeIndexRef = useRef(activeIndex);
  activeIndexRef.current = activeIndex;

  const selected =
    people.find((person) => person.id === value) ?? people[0] ?? null;
  const selectedName = selected ? personDisplayName(selected) : "Select person";

  const menuStyle = useAnchoredMenuPosition(open, buttonRef, menuRef, {
    maxHeight: 260,
    deps: [people.length],
  });

  useEffect(() => {
    if (!open) return;
    const index = Math.max(
      0,
      people.findIndex((person) => person.id === (selected?.id ?? value)),
    );
    setActiveIndex(index);
  }, [open, people, selected?.id, value]);

  useEffect(() => {
    if (!open) return;
    const el = optionRefs.current[activeIndex];
    el?.scrollIntoView?.({ block: "nearest" });
  }, [open, activeIndex]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (rootRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        buttonRef.current?.focus();
        return;
      }

      // Typeahead while the list is open (focus may stay on the trigger).
      if (event.key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey) {
        const char = event.key.toLowerCase();
        if (!/[a-z0-9 ]/.test(char)) return;
        event.preventDefault();
        event.stopPropagation();

        const state = typeaheadRef.current;
        if (state.timer) clearTimeout(state.timer);
        state.buffer += char;
        state.timer = setTimeout(() => {
          state.buffer = "";
          state.timer = 0;
        }, TYPEAHEAD_RESET_MS);

        const q = state.buffer;
        const from = activeIndexRef.current;
        const count = people.length;
        for (let step = 0; step < count; step += 1) {
          // Single char: cycle from the next item; longer buffer: search from start.
          const index =
            q.length === 1 ? (from + 1 + step) % count : step;
          const person = people[index];
          if (!person) continue;
          if (personDisplayName(person).toLowerCase().startsWith(q)) {
            setActiveIndex(index);
            return;
          }
        }
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, people]);

  useEffect(() => {
    return () => {
      if (typeaheadRef.current.timer) clearTimeout(typeaheadRef.current.timer);
    };
  }, []);

  const choose = (personId: string) => {
    onChange(personId);
    setOpen(false);
    buttonRef.current?.focus();
  };

  const moveActive = (delta: number) => {
    if (people.length === 0) return;
    setActiveIndex((index) => (index + delta + people.length) % people.length);
  };

  const onTriggerKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (disabled || people.length === 0) return;
    if (
      event.key === "ArrowDown" ||
      event.key === "ArrowUp" ||
      event.key === "Enter" ||
      event.key === " "
    ) {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        if (event.key === "ArrowUp") {
          setActiveIndex(people.length - 1);
        }
        return;
      }
      if (event.key === "ArrowDown") {
        moveActive(1);
        return;
      }
      if (event.key === "ArrowUp") {
        moveActive(-1);
        return;
      }
      if (event.key === "Enter" || event.key === " ") {
        const pick = people[activeIndex];
        if (pick) choose(pick.id);
      }
    }
  };

  const onListKeyDown = (event: ReactKeyboardEvent<HTMLUListElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      moveActive(1);
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      moveActive(-1);
      return;
    }
    if (event.key === "Home") {
      event.preventDefault();
      setActiveIndex(0);
      return;
    }
    if (event.key === "End") {
      event.preventDefault();
      setActiveIndex(people.length - 1);
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      const pick = people[activeIndex];
      if (pick) choose(pick.id);
      return;
    }
    if (event.key === "Tab") {
      setOpen(false);
    }
  };

  const menu = open ? (
    <ul
      ref={menuRef}
      id={listboxId}
      className="person-picker__menu person-picker__menu--portal"
      role="listbox"
      aria-label={ariaLabel ?? "Choose a person"}
      tabIndex={-1}
      style={menuStyle}
      onKeyDown={onListKeyDown}
    >
      {people.map((person, index) => {
        const name = personDisplayName(person);
        const isSelected = person.id === selected?.id;
        const isActive = index === activeIndex;
        return (
          <li key={person.id} role="presentation">
            <button
              ref={(el) => {
                optionRefs.current[index] = el;
              }}
              type="button"
              role="option"
              aria-selected={isSelected}
              className={`person-picker__option${isActive ? " is-active" : ""}${
                isSelected ? " is-selected" : ""
              }`}
              onMouseEnter={() => setActiveIndex(index)}
              onMouseDown={(event) => {
                // Keep focus on trigger; avoid blur races before click.
                event.preventDefault();
                choose(person.id);
              }}
            >
              <Avatar
                className="person-picker__avatar"
                name={name}
                url={person.avatarUrl}
              />
              <span className="person-picker__name">{name}</span>
              {isSelected && (
                <Check
                  size={15}
                  className="person-picker__check"
                  aria-hidden
                />
              )}
            </button>
          </li>
        );
      })}
    </ul>
  ) : null;

  return (
    <div
      ref={rootRef}
      className={`person-picker${open ? " is-open" : ""}`}
      data-open={open ? "true" : undefined}
    >
      <button
        ref={buttonRef}
        id={id}
        type="button"
        role="combobox"
        className="person-picker__trigger"
        disabled={disabled || people.length === 0}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-autocomplete="list"
        onClick={() => {
          if (disabled || people.length === 0) return;
          setOpen((prev) => !prev);
        }}
        onKeyDown={onTriggerKeyDown}
      >
        <span className="person-picker__value">
          {selected ? (
            <Avatar
              className="person-picker__avatar"
              name={selectedName}
              url={selected.avatarUrl}
            />
          ) : (
            <span className="person-picker__avatar person-picker__avatar--empty" />
          )}
          <span className="person-picker__name">{selectedName}</span>
        </span>
        <ChevronDown size={16} className="person-picker__chevron" aria-hidden />
      </button>

      {menu && createPortal(menu, document.body)}
    </div>
  );
}
