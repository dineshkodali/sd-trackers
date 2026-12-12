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
  newId: () => string = () => crypto.randomUUID(),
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
