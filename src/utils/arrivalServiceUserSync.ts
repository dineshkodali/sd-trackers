import { suPropertyService } from '../services/suPropertyService';
import { pickActivePlacement } from './placementSelection';
import { suPropertyDetailsService } from '../services/suPropertyDetailsService';
import { planContactWrite, contactAfterArrivalEdit } from './suContactSync';
import type { ServiceUserMaster } from '../types/masterData';

export interface ArrivalSyncInput {
  portReference?: string;
  name: string;
  dob?: string;
  gender?: string;
  country?: string;
  language?: string;
  contactNumber?: string;
  email?: string;
  hotel: string;
  room?: string;
  checkInDate?: string;
  disabilityCategory?: string;
  disabilityType?: string;
}

export interface ArrivalSyncResult {
  serviceUser?: ServiceUserMaster;
  created: boolean;
  placed: boolean;
  /** Human-readable problems that did not stop the arrival being saved. */
  warnings: string[];
}

const norm = (s?: string) => (s || '').trim().toLowerCase();

/**
 * Makes sure a newly recorded arrival exists as a Service User and, when a room is given,
 * has an active placement in the Rooms module. Re-running for the same person never duplicates them.
 */
/**
 * Makes sure the phone and email typed on the arrival are on the Service User's contact row (created when missing, blanks
 * filled when it exists). Returns a warning when they could not be saved, so nothing is lost silently.
 */
export async function ensureSuContact(suId: string, typed: { mobile?: string; email?: string }): Promise<string | null> {
  if (!suId || (!typed.mobile?.trim() && !typed.email?.trim())) return null;
  const existing = (await suPropertyDetailsService.getSUContacts(suId))[0] || null;
  const next = planContactWrite(suId, existing, typed);
  if (!next) return null;
  const res = await suPropertyDetailsService.saveSUContact(next);
  return res.success ? null : `The contact details could not be saved to the profile: ${res.error || 'unknown error'}`;
}

/** A phone or email corrected on an existing arrival is carried to that person's profile. */
export async function syncArrivalContactEdit(
  before: { portReference?: string; contactNumber?: string; email?: string },
  after: { portReference?: string; contactNumber?: string; email?: string }
): Promise<string | null> {
  const ref = norm(after.portReference || before.portReference);
  if (!ref || (norm(before.contactNumber) === norm(after.contactNumber) && norm(before.email) === norm(after.email))) return null;
  const res = await suPropertyService.getServiceUsers(undefined, { includeArchived: true });
  const su = (res.data || []).find(u => [u.externalReference, u.suReference, u.caseReference].some(r => norm(r) === ref));
  if (!su) return null;
  const existing = (await suPropertyDetailsService.getSUContacts(su.id))[0] || null;
  const next = contactAfterArrivalEdit(su.id, existing, before, after);
  if (!next) return null;
  const saved = await suPropertyDetailsService.saveSUContact(next);
  return saved.success ? null : `The contact details could not be saved to the profile: ${saved.error || 'unknown error'}`;
}

export async function syncArrivalToServiceUser(arrival: ArrivalSyncInput, sites: { id: string; name: string }[]): Promise<ArrivalSyncResult> {
  const result = await syncArrivalCore(arrival, sites);
  if (result.serviceUser) {
    const warning = await ensureSuContact(result.serviceUser.id, { mobile: arrival.contactNumber, email: arrival.email });
    if (warning) result.warnings.push(warning);
  }
  return result;
}

async function syncArrivalCore(
  arrival: ArrivalSyncInput,
  sites: { id: string; name: string }[]
): Promise<ArrivalSyncResult> {
  const warnings: string[] = [];
  const parts = arrival.name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { created: false, placed: false, warnings: ['Arrival has no name, so no Service User was created.'] };
  const firstName = parts[0];
  const lastName = parts.slice(1).join(' ') || '-';

  const site = sites.find(s => s.name === arrival.hotel || s.id === arrival.hotel);
  const siteId = site?.id || '';
  if (!siteId) warnings.push(`Site "${arrival.hotel}" was not found, so no room placement was made.`);

  // Resolve property + room by room number within the site
  let propertyId = '';
  let roomId = '';
  if (siteId && arrival.room?.trim()) {
    const props = await suPropertyService.getProperties(siteId);
    for (const prop of props.data || []) {
      const rooms = await suPropertyService.getRooms(prop.id);
      const match = (rooms.data || []).find(r => norm(r.roomNumber) === norm(arrival.room));
      if (match) { propertyId = prop.id; roomId = match.id; break; }
    }
    if (!roomId) warnings.push(`Room ${arrival.room} was not found in the Rooms module for ${arrival.hotel}, so no placement was made.`);
  }

  // Reuse an existing Service User if this person is already registered
  const all = await suPropertyService.getServiceUsers(undefined, { includeArchived: true });
  const ref = norm(arrival.portReference);
  const fullName = norm(`${firstName} ${lastName}`);
  let su = (all.data || []).find(u =>
    (ref && norm(u.externalReference) === ref) ||
    (arrival.dob && u.dateOfBirth === arrival.dob && norm(`${u.firstName} ${u.lastName}`) === fullName) ||
    // Nothing else to tell them apart: the same name at the same site is the same person, not a second profile.
    (!ref && !arrival.dob && u.siteId === siteId && norm(`${u.firstName} ${u.lastName}`) === fullName)
  );
  if (su && (su.status === 'Archived' || su.archiveStatus === 'Archived')) {
    return { serviceUser: su, created: false, placed: false, warnings: [...warnings, `${arrival.name} has an archived profile (${su.suReference}). Restore it to show them in the Service Users list.`] };
  }
  let created = false;
  // Only a real category is sent: "None" is the profile's default, so there is nothing to record for it.
  const hasDisability = !!arrival.disabilityCategory && !['none', 'no', 'n/a'].includes(arrival.disabilityCategory.trim().toLowerCase());
  const disability = hasDisability ? { disabilityCategory: arrival.disabilityCategory, disabilityType: arrival.disabilityType || undefined } : {};

  const checkIn = arrival.checkInDate || new Date().toISOString().slice(0, 10);
  const placementData = siteId && propertyId && roomId ? {
    siteId, propertyId, roomId,
    startDate: new Date(checkIn).toISOString(),
    notes: 'Created automatically from New Arrivals.'
  } : undefined;

  if (!su) {
    const res = await suPropertyService.createServiceUser({
      firstName, lastName,
      dateOfBirth: arrival.dob || undefined,
      gender: arrival.gender || undefined,
      nationality: arrival.country || undefined,
      preferredLanguage: arrival.language || 'English',
      status: 'Active',
      externalReference: arrival.portReference?.trim() || undefined,
      referralDate: checkIn,
      arrivalDate: checkIn,
      siteId: siteId || undefined,
      ...disability
    }, { mobile: arrival.contactNumber || '', email: arrival.email || '' }, [], placementData);

    if (!res.success || !res.record) {
      // A failed placement (e.g. room full) must not lose the person: retry without it.
      const retry = await suPropertyService.createServiceUser({
        firstName, lastName,
        dateOfBirth: arrival.dob || undefined,
      gender: arrival.gender || undefined,
        nationality: arrival.country || undefined,
        preferredLanguage: arrival.language || 'English',
        status: 'Active',
        externalReference: arrival.portReference?.trim() || undefined,
        referralDate: checkIn, arrivalDate: checkIn,
        siteId: siteId || undefined,
        ...disability
      }, { mobile: arrival.contactNumber || '', email: arrival.email || '' }, []);
      if (!retry.success || !retry.record) {
        return { created: false, placed: false, warnings: [...warnings, retry.error || res.error || 'Could not create the Service User.'] };
      }
      if (placementData) warnings.push(res.error || 'Room placement failed.');
      return { serviceUser: retry.record, created: true, placed: false, warnings };
    }
    su = res.record;
    created = true;
    return { serviceUser: su, created, placed: !!placementData, warnings };
  }

  // Existing Service User: the room chosen on the arrival is their room. No placement yet -> place them;
  // placed elsewhere -> move them; already in that room -> nothing to do.
  if (placementData) {
    // A returning resident is active again, otherwise the register would release their bed straight away.
    if (su.status === 'Discharged' || su.status === 'Inactive') {
      const res = await suPropertyService.updateServiceUser(su.id, { status: 'Active' });
      if (!res.success) warnings.push(res.error || 'The profile could not be set back to Active.');
    }
    const active = await suPropertyService.getPlacements({ suId: su.id, status: 'Active' });
    const current = pickActivePlacement(active.data || []);
    if (!current) {
      const res = await suPropertyService.createPlacement({ suId: su.id, ...placementData, reason: 'New arrival check-in' });
      if (!res.success) { warnings.push(res.error || 'Room placement failed.'); return { serviceUser: su, created, placed: false, warnings }; }
      return { serviceUser: su, created, placed: true, warnings };
    }
    if (current.roomId !== roomId) {
      const res = await suPropertyService.moveServiceUser(su.id, siteId, propertyId, roomId, new Date().toISOString(), 'New arrival: room chosen at intake');
      if (!res.success) { warnings.push(res.error || 'Room change failed.'); return { serviceUser: su, created, placed: false, warnings }; }
      return { serviceUser: su, created, placed: true, warnings };
    }
    return { serviceUser: su, created, placed: true, warnings };
  }
  return { serviceUser: su, created, placed: false, warnings };
}
