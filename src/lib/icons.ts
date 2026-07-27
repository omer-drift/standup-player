import { icons, Circle, type LucideIcon } from "lucide-react";

// Map an icon-name string from the JSON (kebab-case, snake_case, PascalCase, or
// camelCase) to a lucide-react component. Unknown names fall back to Circle.
function toPascalCase(name: string): string {
  return name
    .trim()
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");
}

const registry = icons as Record<string, LucideIcon>;

export function resolveIcon(name: string | undefined): LucideIcon {
  if (!name) return Circle;
  const pascal = toPascalCase(name);
  return registry[pascal] ?? Circle;
}
