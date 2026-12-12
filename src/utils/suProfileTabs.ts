/**
 * Order of the Service User profile tabs, most important first. The first few stay on the tab strip, the rest go in the
 * "More" menu. A tab that is not listed here goes after the listed ones, so a new tab is never lost.
 */
export const SU_TAB_PRIORITY: string[] = [
  'overview',
  'onboarding',
  'personal',
  'accommodation',
  'support',
  'welfare',
  'incidents',
  'referrals',
  'peep',
  'gp',
  'household',
  'documents',
  'attendance',
  'education',
  'roomChecks',
  'foodSurveys',
  'transport',
  'reports',
  'reg:visits',
  'reg:audits',
  'reg:actionPlans',
  'reg:meetings',
  'activity'
];

/** How many tabs stay on the strip before the rest move into the More menu. */
export const SU_TABS_VISIBLE = 8;

export interface ProfileTab { id: string; label: string }

export function orderTabs<T extends ProfileTab>(tabs: T[]): T[] {
  const rank = (id: string) => { const i = SU_TAB_PRIORITY.indexOf(id); return i === -1 ? SU_TAB_PRIORITY.length : i; };
  return tabs.map((t, i) => ({ t, i })).sort((a, b) => rank(a.t.id) - rank(b.t.id) || a.i - b.i).map(x => x.t);
}

/**
 * Splits the ordered tabs into those shown on the strip and those in the More menu. The open tab is always findable: when it
 * is in the menu, the menu button shows its name.
 */
export function splitTabs<T extends ProfileTab>(tabs: T[], visible: number = SU_TABS_VISIBLE): { strip: T[]; more: T[] } {
  const ordered = orderTabs(tabs);
  if (ordered.length <= visible) return { strip: ordered, more: [] };
  return { strip: ordered.slice(0, visible), more: ordered.slice(visible) };
}
