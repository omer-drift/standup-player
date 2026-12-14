import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  Info,
  Medal,
  Minus,
  Sparkles,
  Star,
  Trophy,
} from "lucide-react";
import type {
  ColorToken,
  InsightCard,
  LeaderboardEntry,
  LeaderboardVisualization,
} from "../types";
import { resolveIcon } from "../lib/icons";
import { entryAccent, podiumEntries, resolveDisplay } from "../lib/leaderboard";
import { usePrefersReducedMotion } from "../hooks/usePrefersReducedMotion";
import { Avatar } from "./Avatar";

interface Props {
  visualization: LeaderboardVisualization;
  card: InsightCard;
  accent: ColorToken;
  style?: CSSProperties;
}

function MovementIndicator({ entry }: { entry: LeaderboardEntry }) {
  switch (entry.movement) {
    case "up":
      return (
        <span className="lb-move lb-move--up">
          <ArrowUp size={13} aria-hidden />
          {entry.movementDelta ? `+${entry.movementDelta}` : "Up"}
        </span>
      );
    case "down":
      return (
        <span className="lb-move lb-move--down">
          <ArrowDown size={13} aria-hidden />
          {entry.movementDelta ? `-${entry.movementDelta}` : "Down"}
        </span>
      );
    case "new":
      return <span className="lb-move lb-move--new">NEW</span>;
    case "same":
      return (
        <span className="lb-move lb-move--same">
          <Minus size={13} aria-hidden />
          Same
        </span>
      );
    default:
      return null;
  }
}

function ScoreBlock({
  entry,
  scoreLabel,
}: {
  entry: LeaderboardEntry;
  scoreLabel?: string;
}) {
  const value = entry.scoreDisplay ?? (typeof entry.score === "number" ? String(entry.score) : null);
  if (value == null) return null;
  return (
    <span className="lb-score">
      <span className="lb-score__value">{value}</span>
      {scoreLabel && <span className="lb-score__label">{scoreLabel}</span>}
    </span>
  );
}

const MAX_STARS = 5;

function Stars({ count }: { count?: number }) {
  if (typeof count !== "number") return null;
  const filled = Math.min(MAX_STARS, Math.max(0, Math.round(count)));
  return (
    <span className="lb-stars" role="img" aria-label={`${filled} of ${MAX_STARS} stars`}>
      {Array.from({ length: MAX_STARS }, (_, i) => (
        <Star
          key={i}
          size={15}
          aria-hidden
          className={i < filled ? "lb-star lb-star--filled" : "lb-star"}
        />
      ))}
    </span>
  );
}

function Badge({ badge }: { badge: NonNullable<LeaderboardEntry["badge"]> }) {
  const Icon = resolveIcon(badge.icon);
  return (
    <span className="lb-badge" data-accent={badge.color ?? "slate"}>
      <Icon size={12} aria-hidden />
      {badge.label}
    </span>
  );
}

function announce(entry: LeaderboardEntry, showScores: boolean, showMovement: boolean): string {
  const parts = [`Rank ${entry.rankLabel ?? entry.rank}`, entry.displayName || entry.name];
  if (typeof entry.stars === "number") parts.push(`${entry.stars} of ${MAX_STARS} stars`);
  parts.push(entry.headline);
  if (showScores) {
    const value = entry.scoreDisplay ?? (typeof entry.score === "number" ? String(entry.score) : null);
    if (value != null) parts.push(`score ${value}`);
  }
  if (showMovement && entry.movement) parts.push(`movement ${entry.movement}`);
  return parts.join(", ");
}

export function LeaderboardCard({ visualization, card, accent, style }: Props) {
  const reduceMotion = usePrefersReducedMotion();
  const display = useMemo(
    () => resolveDisplay(visualization, Boolean(card.highlight), reduceMotion),
    [visualization, card.highlight, reduceMotion],
  );

  const [showAll, setShowAll] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [methodologyOpen, setMethodologyOpen] = useState(false);
  const regionRef = useRef<HTMLDivElement>(null);

  const entries = visualization.entries;
  const visible = showAll ? entries : entries.slice(0, display.maxVisible);
  const hiddenCount = entries.length - visible.length;

  const toggleExpand = useCallback((id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
  }, []);

  const openUrl = (url?: string) => {
    if (url) window.open(url, "_blank", "noopener,noreferrer");
  };

  const onEntryKeyDown = (e: KeyboardEvent<HTMLElement>, entry: LeaderboardEntry) => {
    switch (e.key) {
      case "Enter":
      case " ":
      case "d":
        e.preventDefault();
        e.stopPropagation();
        toggleExpand(entry.id);
        break;
      case "o":
        if (entry.url) {
          e.preventDefault();
          e.stopPropagation();
          openUrl(entry.url);
        }
        break;
      case "Escape":
        if (expandedId === entry.id) {
          e.stopPropagation();
          setExpandedId(null);
        }
        break;
      // Ritual navigation must not fire while focus is inside an entry.
      case "ArrowLeft":
      case "ArrowRight":
        e.stopPropagation();
        break;
      default:
        break;
    }
  };

  // j / k move focus between entries only when focus is already in the region.
  const onRegionKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "j" && e.key !== "k") return;
    const buttons = Array.from(
      regionRef.current?.querySelectorAll<HTMLButtonElement>("[data-lb-entry]") ?? [],
    );
    const currentIndex = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (currentIndex === -1) return;
    e.preventDefault();
    e.stopPropagation();
    const nextIndex =
      e.key === "j"
        ? Math.min(buttons.length - 1, currentIndex + 1)
        : Math.max(0, currentIndex - 1);
    buttons[nextIndex]?.focus();
  };

  const usePodium = display.layout === "podium" || display.layout === "podium_and_list";
  const podium = usePodium ? podiumEntries(visible) : [];
  const podiumIds = new Set(podium.map((e) => e.id));
  const listEntries =
    display.layout === "ranked_list"
      ? visible
      : display.layout === "podium"
        ? []
        : visible.filter((e) => !podiumIds.has(e.id));

  const regionLabel = [card.title, visualization.rankingLabel].filter(Boolean).join(" — ");

  const renderDetail = (entry: LeaderboardEntry, shownHighlights: number) => {
    const remaining = (entry.highlights ?? []).slice(shownHighlights);
    const hasContent = entry.detail || remaining.length > 0 || (entry.stats && entry.stats.length > 0);
    if (!hasContent) return null;
    return (
      <div className="lb-detail" id={`lb-detail-${entry.id}`} hidden={expandedId !== entry.id}>
        {entry.detail && <p className="lb-detail__text">{entry.detail}</p>}
        {remaining.length > 0 && (
          <ul className="lb-detail__highlights">
            {remaining.map((h, i) => (
              <li key={i}>{h}</li>
            ))}
          </ul>
        )}
        {entry.stats && entry.stats.length > 0 && (
          <div className="lb-detail__stats">
            {entry.stats.map((s, i) => (
              <div className="lb-stat" key={i}>
                <span className="lb-stat__value">{s.value}</span>
                <span className="lb-stat__label">{s.label}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  const entranceStyle = (i: number): CSSProperties =>
    display.celebration === "subtle" ? { animationDelay: `${i * 50}ms` } : {};

  const renderPodiumTile = (entry: LeaderboardEntry, i: number) => {
    const acc = entryAccent(entry, accent);
    const inlineHighlights = (entry.highlights ?? []).slice(0, 2);
    const expanded = expandedId === entry.id;
    const MedalIcon = entry.rank === 1 ? Trophy : Medal;
    return (
      <li
        key={entry.id}
        className={`lb-podium__item lb-podium__item--${entry.rank}${entry.rank === 1 && display.celebration === "subtle" ? " is-champion" : ""}`}
        data-accent={acc}
      >
        <button
          type="button"
          data-lb-entry
          className="lb-tile"
          aria-expanded={expanded}
          aria-controls={`lb-detail-${entry.id}`}
          aria-label={announce(entry, display.showScores, display.showMovement)}
          style={entranceStyle(i)}
          onClick={() => toggleExpand(entry.id)}
          onKeyDown={(e) => onEntryKeyDown(e, entry)}
        >
          {display.showRank && (
            <span className="lb-tile__rank">
              <MedalIcon size={18} aria-hidden />
              <span aria-hidden>{entry.rankLabel ?? `#${entry.rank}`}</span>
            </span>
          )}
          {display.showAvatars && (
            <Avatar
              className="lb-tile__avatar"
              name={entry.displayName || entry.name}
              url={entry.avatarUrl}
              emoji={entry.emoji}
            />
          )}
          <span className="lb-tile__name">{entry.displayName || entry.name}</span>
          <Stars count={entry.stars} />
          <span className="lb-tile__headline">{entry.headline}</span>
          {entry.badge && <Badge badge={entry.badge} />}
          {display.showScores && <ScoreBlock entry={entry} scoreLabel={visualization.scoreLabel} />}
          {display.showMovement && <MovementIndicator entry={entry} />}
          {inlineHighlights.length > 0 && (
            <span className="lb-tile__chips">
              {inlineHighlights.map((h, idx) => (
                <span className="lb-chip" key={idx}>
                  {h}
                </span>
              ))}
            </span>
          )}
        </button>
        {entry.url && (
          <a
            className="lb-extlink"
            href={entry.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
          >
            <ExternalLink size={13} aria-hidden />
            Open
          </a>
        )}
        {renderDetail(entry, 2)}
      </li>
    );
  };

  const renderRow = (entry: LeaderboardEntry, i: number) => {
    const acc = entryAccent(entry, accent);
    const expanded = expandedId === entry.id;
    return (
      <li key={entry.id} className="lb-row-item" data-accent={acc}>
        <div className="lb-row-line">
          <button
            type="button"
            data-lb-entry
            className="lb-row"
            aria-expanded={expanded}
            aria-controls={`lb-detail-${entry.id}`}
            aria-label={announce(entry, display.showScores, display.showMovement)}
            style={entranceStyle(i)}
            onClick={() => toggleExpand(entry.id)}
            onKeyDown={(e) => onEntryKeyDown(e, entry)}
          >
            {display.showRank && (
              <span className="lb-row__rank" aria-hidden>
                {entry.rankLabel ?? entry.rank}
              </span>
            )}
            {display.showAvatars && (
              <Avatar
                className="lb-row__avatar"
                name={entry.displayName || entry.name}
                url={entry.avatarUrl}
                emoji={entry.emoji}
              />
            )}
            <span className="lb-row__body">
              <span className="lb-row__name">{entry.displayName || entry.name}</span>
              <Stars count={entry.stars} />
              <span className="lb-row__headline">{entry.headline}</span>
            </span>
            {entry.badge && <Badge badge={entry.badge} />}
            {display.showMovement && <MovementIndicator entry={entry} />}
            {display.showScores && <ScoreBlock entry={entry} scoreLabel={visualization.scoreLabel} />}
          </button>
          {entry.url && (
            <a
              className="lb-extlink lb-extlink--row"
              href={entry.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Open ${entry.displayName || entry.name} in a new tab`}
              onClick={(e) => e.stopPropagation()}
            >
              <ExternalLink size={14} aria-hidden />
            </a>
          )}
        </div>
        {renderDetail(entry, 0)}
      </li>
    );
  };

  return (
    <article
      className={`card leaderboard-card${card.highlight ? " is-highlight" : ""}`}
      data-accent={accent}
      data-density={display.density}
      style={style}
    >
      {display.celebration === "confetti" && (
        <div className="lb-confetti" aria-hidden>
          {Array.from({ length: 14 }).map((_, i) => (
            <span key={i} className={`lb-confetti__piece lb-confetti__piece--${i % 6}`} />
          ))}
        </div>
      )}

      <header className="lb-header">
        <div className="lb-header__titlerow">
          {card.emoji && (
            <span className="lb-header__emoji" aria-hidden>
              {card.emoji}
            </span>
          )}
          <h3 className="lb-header__title">{card.title}</h3>
        </div>
        {(visualization.rankingLabel || visualization.periodLabel) && (
          <div className="lb-header__chips">
            {visualization.rankingLabel && (
              <span className="lb-meta-chip">{visualization.rankingLabel}</span>
            )}
            {visualization.periodLabel && (
              <span className="lb-meta-chip lb-meta-chip--muted">{visualization.periodLabel}</span>
            )}
          </div>
        )}
        <p className="lb-header__summary">{card.summary}</p>
        {visualization.methodology && (
          <div className="lb-method">
            <button
              type="button"
              className="lb-method__toggle"
              aria-expanded={methodologyOpen}
              aria-controls="lb-methodology"
              onClick={() => setMethodologyOpen((v) => !v)}
            >
              <Info size={14} aria-hidden />
              How ranking works
            </button>
            <p className="lb-method__body" id="lb-methodology" hidden={!methodologyOpen}>
              {visualization.methodology}
            </p>
          </div>
        )}
      </header>

      <div
        ref={regionRef}
        className="lb-region"
        role="region"
        aria-label={regionLabel || "Leaderboard"}
        onKeyDown={onRegionKeyDown}
      >
        {podium.length > 0 && (
          <ol className={`lb-podium lb-podium--${podium.length}`}>
            {podium.map((entry, i) => renderPodiumTile(entry, i))}
          </ol>
        )}

        {listEntries.length > 0 && (
          <ol className="lb-list">
            {listEntries.map((entry, i) => renderRow(entry, podium.length + i))}
          </ol>
        )}
      </div>

      {hiddenCount > 0 && !showAll && (
        <button type="button" className="btn btn--ghost lb-showall" onClick={() => setShowAll(true)}>
          <Sparkles size={15} aria-hidden />
          Show all ({entries.length})
        </button>
      )}
    </article>
  );
}
