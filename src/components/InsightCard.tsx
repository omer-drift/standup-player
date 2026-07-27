import type { CSSProperties } from "react";
import { ExternalLink } from "lucide-react";
import type { ColorToken, InsightCard } from "../types";
import { LeaderboardCard } from "./LeaderboardCard";

interface Props {
  card: InsightCard;
  accent: ColorToken;
  style?: CSSProperties;
}

function assertNever(value: never): never {
  throw new Error(`Unhandled card visualization: ${JSON.stringify(value)}`);
}

// Dispatches to a specialized renderer when the card declares a visualization,
// otherwise renders the standard insight card. The switch is exhaustive: adding
// a new CardVisualization member forces a compile error here until handled.
export function InsightCardView({ card, accent, style }: Props) {
  const viz = card.visualization;
  if (viz) {
    switch (viz.type) {
      case "leaderboard":
        return <LeaderboardCard visualization={viz} card={card} accent={accent} style={style} />;
      default:
        return assertNever(viz.type);
    }
  }
  return <StandardInsightCard card={card} accent={accent} style={style} />;
}

function StandardInsightCard({ card, accent, style }: Props) {
  return (
    <article
      className={`card insight-card${card.highlight ? " is-highlight" : ""}`}
      data-accent={accent}
      style={style}
    >
      <div className="insight-card__top">
        {card.emoji && (
          <span className="insight-card__emoji" aria-hidden>
            {card.emoji}
          </span>
        )}
        <h3 className="insight-card__title">
          {card.url ? (
            <a href={card.url} target="_blank" rel="noopener noreferrer">
              {card.title}
              <ExternalLink size={14} aria-hidden />
            </a>
          ) : (
            card.title
          )}
        </h3>
      </div>

      <p className="insight-card__summary">{card.summary}</p>

      {card.metrics && card.metrics.length > 0 && (
        <div className="metrics">
          {card.metrics.map((m, i) => (
            <div className="metric" key={i}>
              <span className="metric__value">{m.value}</span>
              <span className="metric__label">{m.label}</span>
            </div>
          ))}
        </div>
      )}

      {((card.tags && card.tags.length > 0) || card.source) && (
        <div className="insight-card__foot">
          {card.tags?.map((tag) => (
            <span className="tag" key={tag}>
              {tag}
            </span>
          ))}
          {card.source && <span className="source">{card.source}</span>}
        </div>
      )}
    </article>
  );
}
