import { AlertTriangle } from "lucide-react";
import type { Scope } from "../types";
import { resolveIcon } from "../lib/icons";

interface Props {
  scope: Scope | undefined;
  rawKey: string;
}

// Renders the scope catalog chip, or a visible warning chip when the agenda
// item references a scope key that isn't in the catalog (does not crash).
export function ScopeChip({ scope, rawKey }: Props) {
  if (!scope) {
    return (
      <span className="scope-chip scope-chip--unknown" title={`Unknown scope: ${rawKey}`}>
        <AlertTriangle size={13} aria-hidden />
        Unknown scope: {rawKey}
      </span>
    );
  }
  const Icon = resolveIcon(scope.icon);
  return (
    <span className="scope-chip" data-accent={scope.color}>
      <Icon size={13} aria-hidden />
      {scope.label}
    </span>
  );
}
