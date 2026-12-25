/**
 * One resident = one row (pure). The New Arrival save and the register's master sync can both check the same person in,
 * so they must agree on the row's id and name. Repeats already stored are only hidden and merged on screen, never deleted.
 */
import type { DailyRegisterRecord, NewArrivalRecord } from '../types';

const norm = (v?: string | null) => (v || '').trim().toLowerCase().replace(/\s+/g, ' ');
/** "-" is the placeholder last name of a single-name resident. */
const plainName = (v?: string | null) => (v || '').trim().replace(/\s+-$/, '');

export const residentName = (firstName?: string, lastName?: string) =>
  plainName(`${firstName || ''} ${lastName || ''}`.trim());

/** Same person + same check-in date = same id, so a second save updates the row instead of adding one. */
export function registerEntryId(portRef: string | undefined, name: string, checkInDate: string): string {
  const who = norm(portRef) || norm(plainName(name));
  return `dr-${who.replace(/[^a-z0-9]+/g, '-')}-${(checkInDate || '').slice(0, 10)}`;
}

const newest = <T extends { createdAt?: string; checkInDate?: string }>(a: T, b: T) => {
  const stamp = (r: T) => `${String(r.checkInDate || '').slice(0, 10)}|${r.createdAt || ''}`;
  return stamp(b) >= stamp(a) ? b : a;
};

/** The newest row per person, with its blank fields filled from that person's other rows. */
export function dedupeResidents(records: DailyRegisterRecord[]): DailyRegisterRecord[] {
  const nameKey = (r: DailyRegisterRecord) => norm(plainName(r.name));
  // A row without a Port Ref belongs to the referenced row of the same name, when there is exactly one.
  const refsByName = new Map<string, Set<string>>();
  records.forEach(r => {
    if (!norm(r.portRef)) return;
    refsByName.set(nameKey(r), (refsByName.get(nameKey(r)) || new Set<string>()).add(norm(r.portRef)));
  });

  const groups = new Map<string, DailyRegisterRecord[]>();
  records.forEach(r => {
    const refs = refsByName.get(nameKey(r));
    const ref = norm(r.portRef) || (refs && refs.size === 1 ? [...refs][0] : '');
    const key = ref ? `ref:${ref}` : nameKey(r) ? `name:${nameKey(r)}|${(r.dob || '').slice(0, 10)}` : `id:${r.id}`;
    groups.set(key, [...(groups.get(key) || []), r]);
  });

  return [...groups.values()].map(rows => {
    const main = rows.reduce(newest);
    const merged: any = { ...main, name: plainName(main.name) };
    rows.forEach(other => Object.entries(other).forEach(([k, v]) => {
      if ((merged[k] === undefined || merged[k] === null || merged[k] === '') && v !== '' && v !== undefined && v !== null) merged[k] = v;
    }));
    return merged as DailyRegisterRecord;
  });
}

const arrivalKey = (a: NewArrivalRecord) =>
  norm(a.portReference) ? `ref:${norm(a.portReference)}` : `name:${norm(a.name)}|${(a.dob || '').slice(0, 10)}`;

/** One queue line per person: the newest record wins. */
export function dedupeArrivals(arrivals: NewArrivalRecord[]): NewArrivalRecord[] {
  const out = new Map<string, NewArrivalRecord>();
  arrivals.forEach(a => {
    const cur = out.get(arrivalKey(a));
    if (!cur || (a.createdAt || '') > (cur.createdAt || '')) out.set(arrivalKey(a), a);
  });
  return [...out.values()];
}

interface ProfileRef { externalReference?: string; suReference?: string; caseReference?: string; firstName: string; lastName: string; dateOfBirth?: string }

/** Arrivals that never became a Service User, so they are missing from the Service Users list. */
export function arrivalsWithoutProfile(arrivals: NewArrivalRecord[], users: ProfileRef[]): NewArrivalRecord[] {
  return dedupeArrivals(arrivals).filter(a => {
    if (a.status === 'Cancelled' || a.status === 'Transferred' || !norm(a.name)) return false;
    const ref = norm(a.portReference);
    return !users.some(u => {
      if (ref && [u.externalReference, u.suReference, u.caseReference].some(r => norm(r) === ref)) return true;
      if (norm(residentName(u.firstName, u.lastName)) !== norm(a.name)) return false;
      return !ref || (!!a.dob && u.dateOfBirth === a.dob);
    });
  });
}

interface ResidentProfile extends ProfileRef { status?: string; archiveStatus?: string }

/** The Service User behind a register row: by Port Ref (or SU / case reference), else by name when the row has none that matches. */
export function findProfile<T extends ProfileRef>(record: { portRef?: string; name?: string }, users: T[]): T | undefined {
  const ref = norm(record.portRef);
  const name = norm(plainName(record.name));
  return (ref ? users.find(u => [u.externalReference, u.suReference, u.caseReference].some(r => norm(r) === ref)) : undefined)
    || (name ? users.find(u => norm(residentName(u.firstName, u.lastName)) === name && (!ref || !norm(u.externalReference))) : undefined);
}

/** Who lives here now, one row each: checked-out rows and people who have left or been archived are not listed. */
export function currentResidents(records: DailyRegisterRecord[], users: ResidentProfile[]): DailyRegisterRecord[] {
  return dedupeResidents(records.filter(r => r.occupied !== 'No')).filter(r => {
    const u = findProfile(r, users);
    // An entry typed in by hand, with no profile, is still a current resident.
    return !u || !(u.status === 'Discharged' || u.status === 'Inactive' || u.status === 'Archived' || u.archiveStatus === 'Archived');
  });
}
