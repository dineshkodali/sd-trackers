import type { ServiceUserContact } from '../types/masterData';

const clean = (v?: string | null) => String(v ?? '').trim();

/**
 * What to write to a Service User's contact row from the phone / email typed on an arrival or checklist.
 * Typed values only fill blanks: a number or email already on the profile is never overwritten, and an empty value
 * never erases anything. Returns null when there is nothing to write.
 */
export function planContactWrite(
  suId: string,
  existing: ServiceUserContact | null | undefined,
  typed: { mobile?: string; email?: string },
  newId: () => string = () => contactRowId(suId),
  now: string = new Date().toISOString()
): ServiceUserContact | null {
  const mobile = clean(typed.mobile);
  const email = clean(typed.email);
  if (!mobile && !email) return null;
  if (!existing) {
    return { id: newId(), suId, mobile, alternativePhone: '', email, preferredContactMethod: 'Mobile', emergencyContactName: '', emergencyContactRelationship: '', emergencyContactPhone: '', emergencyContactEmail: '', createdAt: now, updatedAt: now };
  }
  const fillMobile = !clean(existing.mobile) && !!mobile;
  const fillEmail = !clean(existing.email) && !!email;
  if (!fillMobile && !fillEmail) return null;
  return { ...existing, mobile: fillMobile ? mobile : existing.mobile, email: fillEmail ? email : existing.email, updatedAt: now };
}

const CONTACT_FIELDS = ['mobile', 'alternativePhone', 'email', 'preferredContactMethod', 'emergencyContactName', 'emergencyContactRelationship', 'emergencyContactPhone', 'emergencyContactEmail'] as const;

/** The one contact row id a Service User should have. */
export const contactRowId = (suId: string) => `ct-${suId}`;

/**
 * A Service User can hold more than one contact row (older saves used different ids). Reading only the first could show a
 * blank one, so the rows are combined: each field takes the newest value that is not blank.
 */
export function mergeContacts(rows: ServiceUserContact[] | null | undefined): ServiceUserContact | null {
  if (!rows?.length) return null;
  const stamp = (r: ServiceUserContact) => String(r.updatedAt || r.createdAt || '');
  const newestFirst = [...rows].sort((a, b) => stamp(b).localeCompare(stamp(a)));
  const main = newestFirst.find(r => r.id === contactRowId(r.suId)) || newestFirst[0];
  const merged: ServiceUserContact = { ...main };
  for (const field of CONTACT_FIELDS) merged[field] = newestFirst.map(r => r[field]).find(v => clean(v)) || '';
  return merged;
}

export function mergeContactsBySu(rows: ServiceUserContact[]): ServiceUserContact[] {
  const bySu = new Map<string, ServiceUserContact[]>();
  for (const r of rows || []) bySu.set(r.suId, [...(bySu.get(r.suId) || []), r]);
  return Array.from(bySu.values()).map(list => mergeContacts(list)!);
}

/** The contact row to show: blanks are filled from the other places the phone / email were typed, first one first. */
export function fillContactBlanks(suId: string, contact: ServiceUserContact | null, others: { mobile?: string; email?: string }[]): ServiceUserContact | null {
  const mobile = clean(contact?.mobile) || others.map(o => clean(o.mobile)).find(Boolean) || '';
  const email = clean(contact?.email) || others.map(o => clean(o.email)).find(Boolean) || '';
  if (!contact && !mobile && !email) return null;
  return { ...(contact || { id: contactRowId(suId), suId }), mobile, email };
}

/** A phone or email corrected on the arrival replaces the profile's. Returns null when neither was changed. */
export function contactAfterArrivalEdit(
  suId: string,
  existing: ServiceUserContact | null,
  before: { contactNumber?: string; email?: string },
  after: { contactNumber?: string; email?: string }
): ServiceUserContact | null {
  const mobile = clean(after.contactNumber) !== clean(before.contactNumber) ? clean(after.contactNumber) : '';
  const email = clean(after.email) !== clean(before.email) ? clean(after.email) : '';
  if (!mobile && !email) return null;
  const base = existing || planContactWrite(suId, null, { mobile, email })!;
  return { ...base, mobile: mobile || base.mobile, email: email || base.email, updatedAt: new Date().toISOString() };
}
