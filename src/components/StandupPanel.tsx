import {
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent,
} from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  MoonStar,
  Plus,
  Shuffle,
  X,
} from "lucide-react";
import type { Person } from "../types";
import type { StandupSession } from "../hooks/useStandupSession";
import { Avatar } from "./Avatar";
import { PanelTimer } from "./PanelTimer";

interface Props {
  session: StandupSession;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  /** Cover the last speaker and open the end-of-standup confirmation. */
  onFinish: () => void;
}

interface DoneMenu {
  personId: string;
  x: number;
  y: number;
}

export function StandupPanel({ session, collapsed, onToggleCollapsed, onFinish }: Props) {
  const { active, skipped, current, doneIds, overtimeShameIds, atLastPerson, timer } = session;
  const [dragId, setDragId] = useState<string | null>(null);
  const [insertAt, setInsertAt] = useState<number | null>(null);
  const [doneMenu, setDoneMenu] = useState<DoneMenu | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuItemRef = useRef<HTMLButtonElement>(null);

  const activeIds = active.map((p) => p.id);
  const menuPerson = doneMenu ? active.find((person) => person.id === doneMenu.personId) : null;

  useEffect(() => {
    if (!doneMenu) return;
    menuItemRef.current?.focus();

    const closeOnPointerDown = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setDoneMenu(null);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDoneMenu(null);
    };
    const closeOnScroll = () => setDoneMenu(null);

    document.addEventListener("pointerdown", closeOnPointerDown);
    document.addEventListener("keydown", closeOnEscape);
    window.addEventListener("scroll", closeOnScroll, true);
    return () => {
      document.removeEventListener("pointerdown", closeOnPointerDown);
      document.removeEventListener("keydown", closeOnEscape);
      window.removeEventListener("scroll", closeOnScroll, true);
    };
  }, [doneMenu]);

  const openDoneMenu = (event: MouseEvent<HTMLButtonElement>, personId: string) => {
    event.preventDefault();
    const x = Math.max(8, Math.min(event.clientX, window.innerWidth - 168));
    const y = Math.max(8, Math.min(event.clientY, window.innerHeight - 48));
    setDoneMenu({ personId, x, y });
  };

  const endDrag = () => {
    setDragId(null);
    setInsertAt(null);
  };

  const onDragOverItem = (e: DragEvent<HTMLLIElement>, index: number) => {
    if (!dragId) return;
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    const after = e.clientY > rect.top + rect.height / 2;
    setInsertAt(after ? index + 1 : index);
  };

  const onDrop = (e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    if (!dragId || insertAt === null) return endDrag();
    const from = activeIds.indexOf(dragId);
    const target = from < insertAt ? insertAt - 1 : insertAt;
    session.moveTo(dragId, target);
    endDrag();
  };

  // Alt + ↑/↓ reorders without a mouse.
  const onItemKeyDown = (e: ReactKeyboardEvent<HTMLElement>, person: Person, index: number) => {
    if (!e.altKey) return;
    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
    e.preventDefault();
    e.stopPropagation();
    session.moveTo(person.id, e.key === "ArrowUp" ? index - 1 : index + 1);
  };

  const renderActive = (person: Person, index: number) => {
    const isCurrent = current?.id === person.id;
    const isDone = doneIds.has(person.id);
    const showShame = isDone && overtimeShameIds.has(person.id);
    const name = person.displayName || person.name;
    return (
      <li
        key={person.id}
        className={`sp-item${dragId === person.id ? " is-dragging" : ""}${insertAt === index ? " is-drop-before" : ""}${insertAt === index + 1 && index === active.length - 1 ? " is-drop-after" : ""}`}
        draggable
        onDragStart={(e) => {
          setDragId(person.id);
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", person.id);
        }}
        onDragOver={(e) => onDragOverItem(e, index)}
        onDrop={onDrop}
        onDragEnd={endDrag}
      >
        <button
          type="button"
          className={`sp-person${isCurrent ? " is-current" : ""}${isDone ? " is-done" : ""}`}
          aria-current={isCurrent ? "true" : undefined}
          aria-label={name}
          aria-haspopup="menu"
          aria-expanded={doneMenu?.personId === person.id ? true : undefined}
          onClick={() => session.select(person.id)}
          onContextMenu={(event) => openDoneMenu(event, person.id)}
          onKeyDown={(e) => onItemKeyDown(e, person, index)}
          title={`${name} — right-click for done options`}
        >
          <Avatar className="sp-person__avatar" name={name} url={person.avatarUrl} />
          <span className="sp-person__name">{name}</span>
          {showShame && (
            <span
              className="sp-person__shame"
              role="img"
              aria-label="Went over by more than a minute"
            >
              💩
            </span>
          )}
          {isDone && (
            <span className="sp-person__check" aria-hidden>
              <Check size={13} aria-hidden />
            </span>
          )}
        </button>
        <button
          type="button"
          className="sp-action sp-action--remove"
          onClick={() => session.skip(person.id)}
          aria-label={`Remove ${name} from standup`}
          title="Remove from standup"
        >
          <X size={13} aria-hidden />
        </button>
      </li>
    );
  };

  const renderSkipped = (person: Person) => {
    const name = person.displayName || person.name;
    const isOoo = person.status === "ooo";
    return (
      <li key={person.id} className="sp-item sp-item--skipped">
        <button
          type="button"
          className="sp-person is-muted"
          onClick={() => session.unskip(person.id)}
          title={person.skipReason ?? (isOoo ? "Out of office" : "Removed from standup")}
        >
          <Avatar className="sp-person__avatar" name={name} url={person.avatarUrl} />
          <span className="sp-person__name">{name}</span>
          {isOoo && (
            <span className="sp-person__ooo" aria-label="Out of office">
              <MoonStar size={12} aria-hidden />
            </span>
          )}
        </button>
        <button
          type="button"
          className="sp-action sp-action--add"
          onClick={() => session.unskip(person.id)}
          aria-label={`Add ${name} to standup`}
          title="Add to standup"
        >
          <Plus size={13} aria-hidden />
        </button>
      </li>
    );
  };

  return (
    <nav className={`standup-panel${collapsed ? " is-collapsed" : ""}`} aria-label="Standup">
      <header className="sp-head">
        <h2 className="sp-head__title">Standup</h2>
        <button
          type="button"
          className="icon-btn icon-btn--tight"
          onClick={onToggleCollapsed}
          aria-label={collapsed ? "Expand standup panel" : "Collapse standup panel"}
          aria-expanded={!collapsed}
        >
          {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </header>

      <PanelTimer timer={timer} onChangeSeconds={session.setTimerSeconds} />

      <div className="sp-controls">
        <button
          type="button"
          className="sp-control"
          onClick={session.shuffle}
          aria-label="Shuffle the order"
          title="Shuffle order"
        >
          <Shuffle size={14} aria-hidden />
        </button>
        <button
          type="button"
          className="sp-control sp-control--wide"
          onClick={session.prev}
          disabled={session.currentIndex <= 0}
        >
          Previous
        </button>
        <button
          type="button"
          className="sp-control sp-control--wide"
          onClick={atLastPerson ? onFinish : session.next}
          disabled={session.currentIndex === -1}
        >
          {atLastPerson ? "Done" : "Next"}
        </button>
      </div>

      <ul
        className="sp-list"
        onDragOver={(e) => {
          if (dragId) e.preventDefault();
        }}
        onDrop={onDrop}
      >
        {active.map(renderActive)}
      </ul>

      {doneMenu && menuPerson && (
        <div
          ref={menuRef}
          className="sp-context-menu"
          role="menu"
          aria-label={`Done options for ${menuPerson.displayName || menuPerson.name}`}
          style={{ left: doneMenu.x, top: doneMenu.y }}
          onKeyDown={(event) => {
            if (
              event.key === "ArrowDown" ||
              event.key === "ArrowUp" ||
              event.key === "Home" ||
              event.key === "End" ||
              event.key === "Tab"
            ) {
              event.preventDefault();
              menuItemRef.current?.focus();
            }
          }}
        >
          <button
            ref={menuItemRef}
            type="button"
            className="sp-context-menu__item is-highlighted"
            role="menuitem"
            onClick={() => {
              if (doneIds.has(menuPerson.id)) session.reopen(menuPerson.id);
              else session.markDone(menuPerson.id);
              setDoneMenu(null);
            }}
          >
            {doneIds.has(menuPerson.id) ? "Mark as undone" : "Mark as done"}
          </button>
        </div>
      )}

      {skipped.length > 0 && (
        <div className="sp-group">
          <div className="sp-group__label">Skipped</div>
          <ul className="sp-list">{skipped.map(renderSkipped)}</ul>
        </div>
      )}
    </nav>
  );
}
