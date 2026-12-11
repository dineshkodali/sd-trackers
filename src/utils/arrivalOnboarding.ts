/**
 * New-arrival onboarding checklist (pure).
 *
 * A new arrival waits in "Awaiting Room Allocation" until the onboarding checklist is finished. Only then may a room be
 * allocated. The completed form is kept on the arrival record (`onboarding`) and shown in the Service User profile.
 */

export interface OnboardingItem { key: string; label: string; hint?: string }

export const ONBOARDING_CHECKLIST: OnboardingItem[] = [
  { key: 'identityChecked', label: 'Identity and Port reference verified', hint: 'Documents seen and the Port reference matches the arrival record.' },
  { key: 'aspenCardChecked', label: 'Aspen card checked / issued' },
  { key: 'welcomeInduction', label: 'Welcome induction and house rules explained', hint: 'In a language the person understands (interpreter used if needed).' },
  { key: 'fireSafetyBriefing', label: 'Fire safety and evacuation briefing given', hint: 'Assembly point shown; any need for a PEEP noted below.' },
  { key: 'healthScreening', label: 'Health, disability and dietary needs asked and recorded' },
  { key: 'safeguardingScreening', label: 'Safeguarding and vulnerability screening completed' },
  { key: 'gpRegistration', label: 'GP registration / healthcare access explained' },
  { key: 'emergencyContact', label: 'Emergency contact and contact details recorded' },
  { key: 'roomAgreement', label: 'Room rules, keys and inventory arrangements explained' },
  { key: 'privacyNotice', label: 'Privacy notice and consent explained' },
  { key: 'suAcknowledged', label: 'Service User understands and has acknowledged the above' },
];

export interface ArrivalOnboarding {
  checklist: Record<string, boolean>;
  interpreterUsed?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  needsIdentified?: string;
  notes?: string;
  /** Present only when the checklist was finished. */
  completedAt?: string;
  completedBy?: string;
  /** Updated on every save, finished or not. */
  updatedAt?: string;
  updatedBy?: string;
}

export const emptyOnboarding = (): ArrivalOnboarding => ({ checklist: {} });

/** Items still to do. */
export function outstandingItems(o?: Partial<ArrivalOnboarding> | null): OnboardingItem[] {
  const done = o?.checklist || {};
  return ONBOARDING_CHECKLIST.filter(i => done[i.key] !== true);
}

export function onboardingProgress(o?: Partial<ArrivalOnboarding> | null): { done: number; total: number } {
  const total = ONBOARDING_CHECKLIST.length;
  return { done: total - outstandingItems(o).length, total };
}

/** Finished = every item ticked AND it was formally completed (stamped). */
export function isOnboardingComplete(arrival?: { onboarding?: Partial<ArrivalOnboarding> | null } | null): boolean {
  const o = arrival?.onboarding;
  return !!o && !!o.completedAt && outstandingItems(o).length === 0;
}

/**
 * Arrivals that already have a room (or were checked in before this checklist existed) are not asked to onboard again.
 * `allocated` comes from isArrivalAllocated.
 */
export function needsOnboarding(arrival: { status?: string; onboarding?: Partial<ArrivalOnboarding> | null }, allocated: boolean): boolean {
  if (isOnboardingComplete(arrival)) return false;
  if (allocated) return false;
  const status = (arrival.status || '').trim().toLowerCase();
  return !(status === 'checked in' || status === 'allocated');
}

/** Why a room cannot be allocated yet, or null. */
export function allocationBlockedReason(arrival: { name?: string; status?: string; onboarding?: Partial<ArrivalOnboarding> | null }, allocated = false): string | null {
  if (!needsOnboarding(arrival, allocated)) return null;
  const left = outstandingItems(arrival.onboarding).length;
  const who = arrival.name || 'This Service User';
  return left === ONBOARDING_CHECKLIST.length
    ? `${who} cannot be allocated a room until the onboarding checklist is completed.`
    : `${who} cannot be allocated a room until the onboarding checklist is completed (${left} item${left === 1 ? '' : 's'} left).`;
}

/** Validates a finish attempt and returns the stamped record, or the problems. */
export function finishOnboarding(
  draft: ArrivalOnboarding,
  by: string,
  nowIso: string
): { ok: true; value: ArrivalOnboarding } | { ok: false; problems: string[] } {
  const problems: string[] = outstandingItems(draft).map(i => `Tick: ${i.label}`);
  if (!(draft.emergencyContactName || '').trim() || !(draft.emergencyContactPhone || '').trim()) {
    problems.push('Enter an emergency contact name and phone number (or write "None provided" in both).');
  }
  if (problems.length) return { ok: false, problems };
  return { ok: true, value: { ...draft, completedAt: nowIso, completedBy: by, updatedAt: nowIso, updatedBy: by } };
}
