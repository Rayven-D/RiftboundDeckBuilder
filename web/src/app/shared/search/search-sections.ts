/**
 * How the SPEC-014 groups are laid out on screen (Brief H-706 A2, A3, A5), shared by the toolbar's menus and the phone
 * Filters sheet. Pure; no Angular.
 */
import {
  CardFilters,
  FilterGroup,
  FilterGroupId,
  activeCount,
} from './card-search';

/** One section of a menu or of the sheet: a group, or the "Include rules text" switch (SEARCH-011). */
export type SearchSection = { readonly kind: 'group'; readonly group: FilterGroup } | { readonly kind: 'rules' };

/** A toolbar button (desktop) / a sheet section heading: Domain, Type, ..., Cost (Energy + Power rows), More. */
export interface SearchButton {
  readonly id: string;
  readonly label: string;
  readonly sections: readonly SearchSection[];
  /** The ids its count covers ("Cost · 3"). */
  readonly ids: readonly FilterGroupId[];
}

/**
 * Main row in group order with Energy and Power folded into one **Cost** button (SEARCH-026), then **More** (always: it
 * holds the rules-text switch): Owned, Ban status, Include rules text, then the other More groups (brief A3).
 */
export function searchButtons(groups: readonly FilterGroup[]): SearchButton[] {
  const out: SearchButton[] = [];
  const main = groups.filter((g) => !g.more);
  const more = groups.filter((g) => g.more);
  let cost: FilterGroup[] | null = null;
  for (const g of main) {
    if (g.id === 'energy' || g.id === 'power') {
      if (!cost) {
        cost = [];
        out.push({ id: 'cost', label: 'Cost', sections: [], ids: [] }); // filled below
      }
      cost.push(g);
      continue;
    }
    out.push({ id: g.id, label: g.label, sections: [{ kind: 'group', group: g }], ids: [g.id] });
  }
  if (cost) {
    const i = out.findIndex((b) => b.id === 'cost');
    out[i] = {
      id: 'cost',
      label: 'Cost',
      sections: cost.map((group) => ({ kind: 'group', group })),
      ids: cost.map((g) => g.id),
    };
  }
  const choice = more.filter((g) => g.kind === 'choice');
  const rest = more.filter((g) => g.kind !== 'choice');
  out.push({
    id: 'more',
    label: 'More',
    sections: [
      ...choice.map((group): SearchSection => ({ kind: 'group', group })),
      { kind: 'rules' },
      ...rest.map((group): SearchSection => ({ kind: 'group', group })),
    ],
    ids: more.map((g) => g.id),
  });
  return out;
}

/** "Domain · 2"; More also counts the rules-text switch. */
export function buttonCount(b: SearchButton, f: CardFilters): number {
  return activeCount(f, b.ids) + (b.id === 'more' && f.includeRulesText ? 1 : 0);
}
