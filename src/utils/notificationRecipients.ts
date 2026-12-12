/**
 * Who a notification email goes to. Pure functions, used by the server when it sends and by the Notifications page when it
 * shows what is locked.
 *
 * Roles come in two kinds:
 *  - organisation-wide (Super Admin, Admin, Regional Manager): everyone with the role gets it;
 *  - property roles (General Manager, Area Manager, Staff): only people working at the property the item belongs to.
 *
 * Expiries, overdue items and alerts are MANDATORY for the property team: the property's staff, its managers and its
 * General Managers always receive them, whatever the rule's role list says. Admins can add more roles on top.
 */

export const ORG_WIDE_ROLES = ['Super Admin', 'Admin', 'Regional Manager'] as const;
export const PROPERTY_ROLES = ['General Manager', 'Area Manager', 'Staff'] as const;
export const ALL_NOTIFICATION_ROLES: string[] = [...ORG_WIDE_ROLES, ...PROPERTY_ROLES];
/** Always notified (for their own property) on expiry / overdue / alert rules. */
export const MANDATORY_PROPERTY_ROLES: string[] = [...PROPERTY_ROLES];

export const ROLE_LABELS: Record<string, string> = {
  'General Manager': 'General Managers of the property',
  'Area Manager': 'Property / Area Managers',
  Staff: 'Property staff',
  'Super Admin': 'Super Admins (all properties)',
  Admin: 'Admins (all properties)',
  'Regional Manager': 'Regional Managers (all properties)'
};

/** Event codes that are expiries, overdue items, deadlines or alerts The General Managers' daily digest and account security notices are not. */
const MANDATORY_EVENT_RE = /(expir|overdue|due_soon|due_today|scheduled_today|appointment_today|urgent|critical|emergency|breach|missed|failed_to_travel|flagged|mental_health|not_received|alert)/i;
const NOT_MANDATORY_RE = /^(user\.|ops\.daily_digest)/i;

export function isMandatoryPropertyRule(rule: { eventCode?: string; mandatoryProperty?: boolean } | undefined | null): boolean {
  if (!rule) return false;
  if (typeof rule.mandatoryProperty === 'boolean') return rule.mandatoryProperty;
  const code = String(rule.eventCode || '');
  return !NOT_MANDATORY_RE.test(code) && MANDATORY_EVENT_RE.test(code);
}

/** The roles a rule really uses: its own list plus, for mandatory rules, the property team. */
export function effectiveRecipientRoles(rule: { eventCode?: string; recipientRoles?: string[]; mandatoryProperty?: boolean }): string[] {
  const own = Array.isArray(rule.recipientRoles) ? rule.recipientRoles : [];
  return Array.from(new Set(isMandatoryPropertyRule(rule) ? [...own, ...MANDATORY_PROPERTY_ROLES] : own));
}

export interface ProfileLite { email?: string; role?: string; assignedSite?: string; status?: string }
export interface AssignmentLite { propertyName?: string; userEmail?: string; role?: string }

const key = (v: unknown) => String(v ?? '').trim().toLowerCase();
const isActive = (p: ProfileLite) => !p.status || key(p.status) === 'active';
const isAllSites = (s?: string) => ['all sites', 'all', ''].includes(key(s));

/** True when the person works at the property: assigned to it, or covering every property. */
export function worksAtProperty(p: ProfileLite, site: string, assignments: AssignmentLite[]): boolean {
  const s = key(site);
  if (!s) return true;
  if (key(p.assignedSite) === 'pending assignment') return false;
  if (isAllSites(p.assignedSite)) return true;
  if (key(p.assignedSite) === s) return true;
  const email = key(p.email);
  return assignments.some(a => key(a.userEmail) === email && key(a.propertyName) === s);
}

export interface RecipientInput {
  rule: { eventCode?: string; recipientRoles?: string[]; mandatoryProperty?: boolean; notifySiteManager?: boolean };
  /** The property the item belongs to ('' when it is not tied to one). */
  site?: string;
  profiles: ProfileLite[];
  assignments: AssignmentLite[];
  /** The manager e-mail kept on the property record itself. */
  siteManagerEmails?: string[];
}

/** E-mail addresses (de-duplicated, lower-cased) that the rule's roles resolve to for this property. */
export function resolveRoleRecipients(input: RecipientInput): string[] {
  const { rule, profiles, assignments } = input;
  const site = String(input.site || '').trim();
  const roles = new Set(effectiveRecipientRoles(rule));
  const out = new Set<string>();
  const add = (e?: string) => { const v = String(e || '').trim().toLowerCase(); if (v.includes('@')) out.add(v); };

  for (const p of profiles) {
    if (!isActive(p) || !p.role || !roles.has(p.role)) continue;
    const orgWide = (ORG_WIDE_ROLES as readonly string[]).includes(p.role);
    if (orgWide || !site || worksAtProperty(p, site, assignments)) add(p.email);
  }
  // Managers named on the property (assignment role "...manager") and the property's own manager e-mail
  if (site && (isMandatoryPropertyRule(rule) || rule.notifySiteManager)) {
    for (const a of assignments) if (key(a.propertyName) === key(site) && /manager/i.test(String(a.role || ''))) add(a.userEmail);
    (input.siteManagerEmails || []).forEach(add);
  }
  return Array.from(out);
}
