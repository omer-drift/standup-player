import type { Phase } from "../types";

interface Props {
  phase: Phase;
}

const INSIGHTS_KEYS: Array<[string, string]> = [
  ["→ / Space", "Next"],
  ["←", "Previous"],
  ["Enter", "Start walker"],
  ["A", "Actions"],
  ["L", "Load"],
  ["?", "Shortcuts"],
];

const PEOPLE_KEYS: Array<[string, string]> = [
  ["→ / N", "Next person"],
  ["← / P", "Previous"],
  ["S", "Remove"],
  ["T", "Timer"],
  ["A", "Actions"],
  ["I", "Insights"],
  ["?", "Shortcuts"],
];
export function Footer({ phase }: Props) {
  const keys = phase === "insights" ? INSIGHTS_KEYS : PEOPLE_KEYS;
  return (
    <footer className="foot">
      {keys.map(([key, action]) => (
        <span className="foot__hint" key={key}>
          <kbd>{key}</kbd>
          <span>{action}</span>
        </span>
      ))}
    </footer>
  );
}
