import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Pencil, Plus, Trash2, X } from "lucide-react";
import {
  MAX_ACTION_ITEM_MESSAGE_LENGTH,
  activeMentionQuery,
  filterMentionCandidates,
  insertMention,
  personDisplayName,
  type ActionItem,
} from "../lib/actionItems";
import type { Person } from "../types";
import { useAnchoredMenuPosition } from "../hooks/useAnchoredMenuPosition";
import { Avatar } from "./Avatar";
import { PersonPicker } from "./PersonPicker";

interface Props {
  people: Person[];
  items: ActionItem[];
  /** Prefer the current speaker when adding a new item. */
  defaultOwnerId: string | null;
  onAdd: (ownerId: string, message: string) => ActionItem | null;
  onUpdate: (
    id: string,
    patch: { ownerId?: string; message?: string },
  ) => ActionItem | null;
  onRemove: (id: string) => void;
  onClose: () => void;
}

export function ActionItemsDialog({
  people,
  items,
  defaultOwnerId,
  onAdd,
  onUpdate,
  onRemove,
  onClose,
}: Props) {
  const firstPersonId = people[0]?.id ?? "";
  const [ownerId, setOwnerId] = useState(
    () => defaultOwnerId ?? firstPersonId,
  );
  const [message, setMessage] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [mentionIndex, setMentionIndex] = useState(0);
  const [cursor, setCursor] = useState(0);
  /** After Enter/click inserts a mention, keep the menu closed until the user types again. */
  const [mentionActive, setMentionActive] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const mentionMenuRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        // Let PersonPicker close itself when its menu is open.
        if (document.querySelector('.person-picker[data-open="true"]')) {
          return;
        }
        e.stopPropagation();
        if (editingId) {
          setEditingId(null);
          setMessage("");
          setOwnerId(defaultOwnerId ?? firstPersonId);
          return;
        }
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose, editingId, defaultOwnerId, firstPersonId]);

  const mention = activeMentionQuery(message, cursor);
  const mentionCandidates = useMemo(() => {
    if (!mention) return [];
    return filterMentionCandidates(people, mention.query);
  }, [mention, people]);

  const mentionOpen = Boolean(
    mentionActive && mention && mentionCandidates.length > 0,
  );
  const mentionMenuStyle = useAnchoredMenuPosition(
    mentionOpen,
    inputRef,
    mentionMenuRef,
    {
      maxHeight: 220,
      deps: [mentionCandidates.length, mention?.query],
    },
  );

  useEffect(() => {
    setMentionIndex(0);
  }, [mention?.query, mention?.start]);

  const applyMention = (person: Person) => {
    const next = insertMention(message, cursor, personDisplayName(person));
    setMentionActive(false);
    setMessage(next.text);
    setCursor(next.cursor);
    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(next.cursor, next.cursor);
      setCursor(next.cursor);
    });
  };

  const resetForm = () => {
    setEditingId(null);
    setMessage("");
    setOwnerId(defaultOwnerId ?? firstPersonId);
    setCursor(0);
    setMentionActive(false);
  };

  const canSubmit =
    Boolean(ownerId) &&
    message.trim().length > 0 &&
    message.trim().length <= MAX_ACTION_ITEM_MESSAGE_LENGTH;

  const submit = () => {
    if (!canSubmit || !ownerId) return;
    if (editingId) {
      const updated = onUpdate(editingId, { ownerId, message });
      if (!updated) return;
    } else {
      const added = onAdd(ownerId, message);
      if (!added) return;
    }
    resetForm();
    inputRef.current?.focus();
  };

  const startEdit = (item: ActionItem) => {
    setEditingId(item.id);
    setOwnerId(item.ownerId);
    setMessage(item.message);
    setCursor(item.message.length);
    inputRef.current?.focus();
  };

  const mentionMenu =
    mentionOpen && mention ? (
      <ul
        ref={mentionMenuRef}
        className="mention-menu mention-menu--portal"
        role="listbox"
        aria-label="Mention someone"
        style={mentionMenuStyle}
      >
        {mentionCandidates.map((person, index) => {
          const name = personDisplayName(person);
          return (
            <li key={person.id}>
              <button
                type="button"
                role="option"
                aria-selected={index === mentionIndex}
                className={`mention-menu__option${index === mentionIndex ? " is-active" : ""}`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  applyMention(person);
                }}
              >
                <Avatar
                  className="mention-menu__avatar"
                  name={name}
                  url={person.avatarUrl}
                />
                <span>@{name}</span>
              </button>
            </li>
          );
        })}
      </ul>
    ) : null;

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="Action items">
      <div className="modal__backdrop" onClick={onClose} />
      <div className="modal__panel modal__panel--action-items">
        <header className="modal__head">
          <h2>Action items</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </header>

        <div className="modal__body">
          {items.length > 0 && (
            <ul className="action-items-list">
              {items.map((item) => (
                <li
                  key={item.id}
                  className={`action-items-list__row${editingId === item.id ? " is-editing" : ""}`}
                >
                  <div className="action-items-list__body">
                    <span className="action-items-list__owner">@{item.ownerName}</span>
                    <span className="action-items-list__message">{item.message}</span>
                  </div>
                  <div className="action-items-list__actions">
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Edit action item for ${item.ownerName}`}
                      onClick={() => startEdit(item)}
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Delete action item for ${item.ownerName}`}
                      onClick={() => {
                        onRemove(item.id);
                        if (editingId === item.id) resetForm();
                      }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {items.length === 0 && (
            <p className="modal__lede">
              Capture a short follow-up and assign an owner. Use @ to mention someone in
              the message.
            </p>
          )}

          <div className="action-item-form">
            <label className="modal__label" htmlFor="action-item-owner">
              Owner
            </label>
            <PersonPicker
              id="action-item-owner"
              people={people}
              value={ownerId}
              onChange={setOwnerId}
              aria-label="Action item owner"
            />

            <label className="modal__label" htmlFor="action-item-message">
              Message
            </label>
            <div className="action-item-form__message-wrap">
              <input
                ref={inputRef}
                id="action-item-message"
                className="action-item-form__input"
                type="text"
                maxLength={MAX_ACTION_ITEM_MESSAGE_LENGTH}
                placeholder="Short action — type @ to mention someone"
                value={message}
                onChange={(e) => {
                  const value = e.target.value;
                  const nextCursor = e.target.selectionStart ?? value.length;
                  setMessage(value);
                  setCursor(nextCursor);
                  // Typing (including a new @) can open the menu again.
                  const nextMention = activeMentionQuery(value, nextCursor);
                  setMentionActive(
                    Boolean(
                      nextMention &&
                        filterMentionCandidates(people, nextMention.query).length > 0,
                    ),
                  );
                }}
                onClick={(e) => setCursor(e.currentTarget.selectionStart ?? 0)}
                onKeyUp={(e) => setCursor(e.currentTarget.selectionStart ?? 0)}
                onKeyDown={(e) => {
                  if (mentionOpen) {
                    if (e.key === "ArrowDown") {
                      e.preventDefault();
                      setMentionIndex((i) => (i + 1) % mentionCandidates.length);
                      return;
                    }
                    if (e.key === "ArrowUp") {
                      e.preventDefault();
                      setMentionIndex(
                        (i) => (i - 1 + mentionCandidates.length) % mentionCandidates.length,
                      );
                      return;
                    }
                    if (e.key === "Enter" || e.key === "Tab") {
                      e.preventDefault();
                      const pick = mentionCandidates[mentionIndex];
                      if (pick) applyMention(pick);
                      return;
                    }
                  }
                  if (e.key === "Enter") {
                    e.preventDefault();
                    submit();
                  }
                }}
              />
            </div>
            <div className="action-item-form__meta">
              <span>
                {message.trim().length}/{MAX_ACTION_ITEM_MESSAGE_LENGTH}
              </span>
            </div>
          </div>
        </div>

        <footer className="modal__foot">
          <button className="btn btn--ghost" onClick={onClose}>
            Done
          </button>
          <button
            className="btn btn--primary"
            disabled={!canSubmit || people.length === 0}
            onClick={submit}
          >
            {editingId ? (
              <>
                <Check size={17} aria-hidden />
                Save
              </>
            ) : (
              <>
                <Plus size={17} aria-hidden />
                Add item
              </>
            )}
          </button>
        </footer>
      </div>
      {mentionMenu && createPortal(mentionMenu, document.body)}
    </div>
  );
}
