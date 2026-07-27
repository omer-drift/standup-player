import type { AgendaItem, InsightSection, Person, Scope } from "../types";

// Stable sort by a numeric key, falling back to original order for ties.
function byNumberStable<T>(
  items: T[],
  getKey: (item: T) => number | undefined,
  tieBreak?: (a: T, b: T) => number,
): T[] {
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => {
      const ka = getKey(a.item);
      const kb = getKey(b.item);
      const va = ka ?? Number.POSITIVE_INFINITY;
      const vb = kb ?? Number.POSITIVE_INFINITY;
      if (va !== vb) return va - vb;
      if (tieBreak) {
        const t = tieBreak(a.item, b.item);
        if (t !== 0) return t;
      }
      return a.index - b.index;
    })
    .map((entry) => entry.item);
}

export function sortSections(sections: InsightSection[]): InsightSection[] {
  return byNumberStable(sections, (s) => s.priority);
}

export function sortPeople(people: Person[]): Person[] {
  return byNumberStable(people, (p) => p.sortOrder);
}

// Sort agenda by sortOrder asc; on ties prefer blockers / highlights first.
export function sortAgenda(agenda: AgendaItem[], blockerScopeKeys: Set<string>): AgendaItem[] {
  const weight = (item: AgendaItem): number => {
    let w = 0;
    if (blockerScopeKeys.has(item.scope)) w -= 2;
    if (item.highlight) w -= 1;
    return w;
  };
  return byNumberStable(agenda, (a) => a.sortOrder, (a, b) => weight(a) - weight(b));
}

export function sortScopes(scopes: Scope[]): Scope[] {
  return byNumberStable(scopes, (s) => s.sortOrder);
}

export function isPresent(person: Person): boolean {
  return person.status === "active";
}
