import { useEffect, useMemo, useState } from "react";
import { ArrowRight } from "lucide-react";
import type { InsightSection } from "../types";
import { resolveIcon } from "../lib/icons";
import { useKeyboard } from "../hooks/useKeyboard";
import { InsightCardView } from "./InsightCard";

interface Props {
  sections: InsightSection[];
  onFinish: () => void;
  onSectionChange?: (sectionId: string | null) => void;
  keyboardEnabled: boolean;
}

export function InsightsPhase({
  sections,
  onFinish,
  onSectionChange,
  keyboardEnabled,
}: Props) {
  const [index, setIndex] = useState(0);

  const count = sections.length;
  const safeIndex = Math.min(index, Math.max(0, count - 1));
  const atLast = safeIndex >= count - 1;
  const section = sections[safeIndex];

  useEffect(() => {
    if (index > safeIndex) setIndex(safeIndex);
  }, [index, safeIndex]);

  // Report the visible section so the recap can attribute time to it.
  useEffect(() => {
    onSectionChange?.(section?.id ?? null);
  }, [section?.id, onSectionChange]);

  const next = () => {
    if (count === 0 || atLast) onFinish();
    else setIndex((i) => i + 1);
  };
  const prev = () => setIndex((i) => Math.max(0, i - 1));

  const keys = useMemo(
    () => ({
      ArrowRight: next,
      " ": next,
      ArrowLeft: prev,
      Enter: () => onFinish(),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [count, atLast],
  );
  useKeyboard(keys, keyboardEnabled);

  if (count === 0) {
    return (
      <section className="insights insights--empty">
        <p className="empty-note">No insights in this brief.</p>
        <button className="btn btn--primary" onClick={onFinish}>
          Go to the people walker
          <ArrowRight size={18} aria-hidden />
        </button>
      </section>
    );
  }

  const SectionIcon = resolveIcon(section.icon);

  return (
    <section className="insights" data-accent={section.accent ?? "slate"}>
      <div className="insights__head">
        <div className="insights__heading">
          <span className="insights__icon">
            <SectionIcon size={22} aria-hidden />
          </span>
          <div>
            <h2 className="insights__title">{section.title}</h2>
            {section.subtitle && <p className="insights__subtitle">{section.subtitle}</p>}
          </div>
        </div>
        <div className="insights__count">
          {safeIndex + 1} of {count} sections
        </div>
      </div>

      <div className="insights__cards" key={section.id}>
        {section.cards.length === 0 ? (
          <p className="empty-note">No cards in this section.</p>
        ) : (
          section.cards.map((card, i) => (
            <InsightCardView
              key={card.id}
              card={card}
              accent={section.accent ?? "slate"}
              style={{ animationDelay: `${i * 55}ms` }}
            />
          ))
        )}
      </div>

      <div className="insights__nav">
        <div className="dots" role="tablist" aria-label="Insight sections">
          {sections.map((s, i) => (
            <button
              key={s.id}
              role="tab"
              aria-selected={i === safeIndex}
              aria-label={`Section ${i + 1}: ${s.title}`}
              className={`dot${i === safeIndex ? " is-active" : ""}`}
              onClick={() => setIndex(i)}
            />
          ))}
        </div>
        <button className="btn btn--primary" onClick={next}>
          {atLast ? "Start the walker" : "Next section"}
          <ArrowRight size={18} aria-hidden />
        </button>
      </div>
    </section>
  );
}
