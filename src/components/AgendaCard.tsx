import type { CSSProperties } from "react";
import { ExternalLink, GitPullRequest, Clock, Lightbulb } from "lucide-react";
import type { AgendaItem, Scope } from "../types";
import { ScopeChip } from "./ScopeChip";

interface Props {
  item: AgendaItem;
  scope: Scope | undefined;
  style?: CSSProperties;
}

const PRIORITY_LABEL: Record<string, string> = {
  highest: "Highest",
  high: "High",
  medium: "Medium",
  low: "Low",
  lowest: "Lowest",
};

export function AgendaCard({ item, scope, style }: Props) {
  const accent = scope?.color ?? "slate";
  return (
    <article
      className={`card agenda-card${item.highlight ? " is-highlight" : ""}`}
      data-accent={accent}
      style={style}
    >
      <div className="agenda-card__head">
        <ScopeChip scope={scope} rawKey={item.scope} />
        <div className="agenda-card__meta">
          {item.priority && (
            <span className={`prio prio--${item.priority}`}>
              {PRIORITY_LABEL[item.priority] ?? item.priority}
            </span>
          )}
          {item.jiraKey && (
            <span className="jira-key">
              {item.url ? (
                <a href={item.url} target="_blank" rel="noopener noreferrer">
                  {item.jiraKey}
                </a>
              ) : (
                item.jiraKey
              )}
            </span>
          )}
        </div>
      </div>

      <h3 className="agenda-card__title">
        {item.emoji && <span aria-hidden>{item.emoji} </span>}
        {item.url && !item.jiraKey ? (
          <a href={item.url} target="_blank" rel="noopener noreferrer">
            {item.title}
            <ExternalLink size={14} aria-hidden />
          </a>
        ) : (
          item.title
        )}
      </h3>

      <p className="agenda-card__summary">{item.summary}</p>

      {(item.status || typeof item.daysInStatus === "number" || item.prUrl) && (
        <div className="agenda-card__status">
          {item.status && <span className="status-pill">{item.status}</span>}
          {typeof item.daysInStatus === "number" && (
            <span className="days">
              <Clock size={12} aria-hidden />
              {item.daysInStatus}d in status
            </span>
          )}
          {item.prUrl && (
            <a className="pr-link" href={item.prUrl} target="_blank" rel="noopener noreferrer">
              <GitPullRequest size={13} aria-hidden />
              PR
            </a>
          )}
        </div>
      )}

      {item.labels && item.labels.length > 0 && (
        <div className="agenda-card__labels">
          {item.labels.map((label) => (
            <span className="label" key={label}>
              {label}
            </span>
          ))}
        </div>
      )}

      {item.talkTrack && (
        <p className="talk-track">
          <Lightbulb size={13} aria-hidden />
          <span>{item.talkTrack}</span>
        </p>
      )}
    </article>
  );
}
