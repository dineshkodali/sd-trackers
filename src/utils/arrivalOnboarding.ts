/**
 * Onboarding checklist for a new arrival (pure).
 *
 * A new arrival is registered together with a hotel and room. The Service User then stays a DRAFT until this checklist
 * (taken from the paper "New Arrival" form) is 100% complete: every item is mandatory, and the ones that need proof
 * (agreement, signatures...) need an uploaded file. The checklist is opened from the top of the Service User profile.
 * Saving a fully completed checklist stamps it complete, which is what makes the Service User onboarded.
 */

export type OnboardingKind = 'yesno' | 'text' | 'select' | 'file';

export interface OnboardingField {
  key: string;
  label: string;
  kind: OnboardingKind;
  hint?: string;
  /** Fixed options for 'select'. */
  options?: string[];
  /** Options come from the app (GP practices, welfare officers) - see OnboardingChoices. */
  dynamic?: 'gpSurgery';
  /** Prefilled from what is already known about the person: 'aspenCard' | 'contactNumber' | 'email' | 'dietary' | 'name'. */
  prefill?: 'aspenCard' | 'contactNumber' | 'email' | 'dietary' | 'name' | 'peep';
  /** Not needed when another answer says so (GP surgery when no GP is wanted). */
  skipWhen?: { key: string; equals: string };
  section: string;
  /** Already asked in the New Arrival form itself, so the checklist there does not ask it again. */
  inArrivalForm?: boolean;
  /** Filled in automatically with the logged-in user and not editable. */
  lockedToUser?: boolean;
  /** Shown read-only with the name on the Service User profile when the form is opened from it. */
  lockedToProfile?: boolean;
}

export const YES = 'Yes';
export const NO = 'No';

export const ONBOARDING_FIELDS: OnboardingField[] = [
  { key: 'occupancyAgreement', section: 'Agreements & induction', label: 'Occupancy agreement', kind: 'file', hint: 'Upload the signed occupancy agreement.' },
  { key: 'inductionPack', section: 'Agreements & induction', label: 'Induction pack given', kind: 'yesno' },
  { key: 'aspenCard', inArrivalForm: true, section: 'Agreements & induction', label: 'Aspen card number', kind: 'text', prefill: 'aspenCard' },
  { key: 'laundryScheduleInformed', section: 'Agreements & induction', label: 'Laundry schedule explained', kind: 'yesno' },
  { key: 'foodScheduleInformed', section: 'Agreements & induction', label: 'Food schedule explained', kind: 'yesno' },
  { key: 'welfareCheck', section: 'Health & safety', label: 'Welfare check carried out', kind: 'yesno' },
  { key: 'gpRegistrationWanted', inArrivalForm: true, section: 'Health & safety', label: 'GP registration wanted', kind: 'select', options: [YES, NO] },
  { key: 'gpSurgery', inArrivalForm: true, section: 'Health & safety', label: 'GP surgery', kind: 'select', dynamic: 'gpSurgery', skipWhen: { key: 'gpRegistrationWanted', equals: NO }, hint: 'Choose a known practice or type a new one.' },
  { key: 'fireExitShown', section: 'Health & safety', label: 'Fire exit and assembly point shown', kind: 'yesno' },
  { key: 'peep', inArrivalForm: true, prefill: 'peep', section: 'Health & safety', label: 'PEEP (personal emergency evacuation plan)', kind: 'select', options: ['Not required', 'Completed', 'Requested - to be completed'] },
  { key: 'legionellaTest', section: 'Room', label: 'Legionella compliance test in date for the room', kind: 'yesno' },
  { key: 'preArrivalRoomCheck', section: 'Room', label: 'Pre-arrival room check done', kind: 'yesno' },
  { key: 'clothing', section: 'Personal', label: 'Clothing', kind: 'select', options: ['Provided', 'Not needed', 'Requested'] },
  { key: 'contactNumber', inArrivalForm: true, section: 'Personal', label: 'Contact number', kind: 'text', prefill: 'contactNumber' },
  { key: 'email', inArrivalForm: true, section: 'Personal', label: 'Email address', kind: 'text', prefill: 'email' },
  { key: 'dietaryNeeds', inArrivalForm: true, section: 'Personal', label: 'Dietary needs', kind: 'text', prefill: 'dietary', hint: 'Write "None" if there are none.' },
  { key: 'suName', inArrivalForm: true, lockedToProfile: true, section: 'Sign-off', label: 'Service User name', kind: 'text', prefill: 'name' },
  { key: 'welfareOfficerName', section: 'Sign-off', label: 'Welfare officer', kind: 'text', lockedToUser: true, hint: 'The staff member recording this checklist (you).' },
];

export interface OnboardingAttachment { id: string; name: string; size: number; type: string; dataUrl?: string; url?: string; uploadedBy: string; uploadedAt: string }

export interface CustomOnboardingItem { id: string; title: string; kind: 'text' | 'file'; text?: string; files?: OnboardingAttachment[] }

export interface ArrivalOnboarding {
  /** Answers by field key (text, Yes/No, chosen option). */
  values?: Record<string, string>;
  /** Uploaded proof by field key. */
  files?: Record<string, OnboardingAttachment[]>;
  /** Extra items added by staff: a title with a text answer or uploaded files. Optional, but a titled item must have content. */
  custom?: CustomOnboardingItem[];
  /** Older checklist format (tick boxes). Kept so records saved before the form change still read. */
  checklist?: Record<string, boolean>;
  /** Present only when the checklist was 100% complete when saved. */
  completedAt?: string;
  completedBy?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export const emptyOnboarding = (): ArrivalOnboarding => ({ values: {}, files: {}, custom: [] });

export const newCustomItem = (kind: 'text' | 'file'): CustomOnboardingItem => ({ id: `cus-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, title: '', kind, text: '', files: [] });

/** A custom item that has a problem (it must have a title and its text or file), or null. Untouched blank items are ignored. */
export function customItemProblem(i: CustomOnboardingItem): string | null {
  const title = clean(i.title);
  const has = i.kind === 'file' ? (i.files || []).length > 0 : !!clean(i.text);
  if (!title && !has) return null;
  if (!title) return 'Extra item: give it a title.';
  return has ? null : `${title}: ${i.kind === 'file' ? 'upload the file' : 'enter the text'}, or remove the item.`;
}

const clean = (v: unknown) => String(v ?? '').trim();
const PHONE_RE = /^\+?[0-9 ()\-]{6,25}$/;
const EMAIL_RE = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;

/** Not asked because another answer makes it unnecessary. */
export function isSkipped(f: OnboardingField, o?: Partial<ArrivalOnboarding> | null): boolean {
  return !!f.skipWhen && clean(o?.values?.[f.skipWhen.key]) === f.skipWhen.equals;
}

/** Why a field is not satisfied yet, or null. Yes/No items must be "Yes"; a "No" means the step is not done. */
export function fieldProblem(f: OnboardingField, o?: Partial<ArrivalOnboarding> | null): string | null {
  if (isSkipped(f, o) || f.lockedToUser) return null;
  if (f.kind === 'file') return (o?.files?.[f.key] || []).length > 0 ? null : `${f.label}: upload the document.`;
  const v = clean(o?.values?.[f.key]);
  if (!v) return `${f.label}: required.`;
  if (f.kind === 'yesno' && v !== YES) return `${f.label}: must be done (answer Yes) before onboarding is complete.`;
  if (f.key === 'contactNumber' && !PHONE_RE.test(v)) return 'Contact number: enter a valid phone number.';
  if (f.key === 'email' && !EMAIL_RE.test(v)) return 'Email address: enter a valid email address.';
  return null;
}

export function outstandingFields(o?: Partial<ArrivalOnboarding> | null): OnboardingField[] {
  return ONBOARDING_FIELDS.filter(f => !f.lockedToUser && fieldProblem(f, o) !== null);
}

/** Done / total (items that do not apply are left out of both) and a whole-number percentage. */
export function onboardingProgress(o?: Partial<ArrivalOnboarding> | null): { done: number; total: number; percent: number } {
  if (o?.completedAt) return { done: ONBOARDING_FIELDS.length, total: ONBOARDING_FIELDS.length, percent: 100 };
  const applicable = ONBOARDING_FIELDS.filter(f => !isSkipped(f, o) && !f.lockedToUser);
  const done = applicable.filter(f => fieldProblem(f, o) === null).length;
  return { done, total: applicable.length, percent: applicable.length ? Math.floor((done / applicable.length) * 100) : 100 };
}

/** Onboarded = the checklist was saved while 100% complete (stamped). */
export function isOnboardingComplete(arrival?: { onboarding?: Partial<ArrivalOnboarding> | null } | null): boolean {
  return !!arrival?.onboarding?.completedAt;
}

/**
 * A Service User registered through New Arrivals is a Draft until onboarding is complete. Records from before the checklist
 * existed have no onboarding at all and are not drafts.
 */
export function isDraftArrival(arrival?: { onboarding?: Partial<ArrivalOnboarding> | null } | null): boolean {
  return !!arrival && !!arrival.onboarding && !arrival.onboarding.completedAt;
}

/** Stamps the checklist when (and only when) it is 100% complete. Anything else is saved as progress. */
export function saveOnboarding(draft: ArrivalOnboarding, by: string, nowIso: string): { value: ArrivalOnboarding; complete: boolean; problems: string[] } {
  const base: ArrivalOnboarding = { ...draft, values: { ...(draft.values || {}), welfareOfficerName: by }, custom: (draft.custom || []).filter(i => clean(i.title) || clean(i.text) || (i.files || []).length), updatedAt: nowIso, updatedBy: by };
  // The welfare officer is always the person recording the checklist
  const withOfficer: ArrivalOnboarding = { ...draft, values: { ...(draft.values || {}), welfareOfficerName: by } };
  const problems = [
    ...ONBOARDING_FIELDS.map(f => fieldProblem(f, withOfficer)),
    ...(draft.custom || []).map(customItemProblem)
  ].filter((p): p is string => !!p);
  if (problems.length) {
    delete base.completedAt; delete base.completedBy;
    return { value: base, complete: false, problems };
  }
  return { value: { ...base, completedAt: nowIso, completedBy: by }, complete: true, problems: [] };
}

/** The PEEP answer implied by the person's disability: a recorded disability needs a plan, none does not. */
export function peepFromDisability(category?: string): string {
  const c = clean(category).toLowerCase();
  return c && !['none', 'no', 'n/a'].includes(c) ? 'Requested - to be completed' : 'Not required';
}

/** Values to start the form with, from what is already known (the form always shows and lets staff correct them). */
export function onboardingPrefill(known: { aspenCard?: string; contactNumber?: string; email?: string; dietary?: string; name?: string; peep?: string }, current?: Partial<ArrivalOnboarding> | null): Record<string, string> {
  const out: Record<string, string> = { ...(current?.values || {}) };
  for (const f of ONBOARDING_FIELDS) {
    if (f.prefill && !clean(out[f.key]) && clean(known[f.prefill])) out[f.key] = clean(known[f.prefill]);
  }
  return out;
}

/** The checklist items that are asked on their own in the New Arrival form (the rest are already answered by the form fields). */
export const checklistOnlyFields = (): OnboardingField[] => ONBOARDING_FIELDS.filter(f => !f.inArrivalForm);

/**
 * The checklist answers for a new arrival: what was typed in the arrival form (contact details, Aspen card, dietary needs,
 * GP) plus the checklist-only answers. Nothing is asked twice; the stored checklist is always the full set.
 */
export function mergeArrivalFormIntoOnboarding(
  form: { name?: string; contactNumber?: string; email?: string; aspenCard?: string; dietaryRequirements?: string; gpRegistered?: string; gpPractice?: string; disabilityCategory?: string },
  checklist: Partial<ArrivalOnboarding> | null | undefined
): ArrivalOnboarding {
  const values: Record<string, string> = { ...(checklist?.values || {}) };
  values.suName = clean(form.name);
  values.contactNumber = clean(form.contactNumber);
  values.email = clean(form.email);
  values.aspenCard = clean(form.aspenCard);
  values.dietaryNeeds = clean(form.dietaryRequirements);
  values.gpRegistrationWanted = clean(form.gpRegistered);
  values.gpSurgery = clean(form.gpPractice);
  // PEEP follows the disability recorded in the form (nothing extra to ask)
  values.peep = clean(checklist?.values?.peep) || peepFromDisability(form.disabilityCategory);
  return { ...(checklist || {}), values, files: { ...(checklist?.files || {}) } };
}

/** A stored checklist row (su_onboarding) as the form state. */
export function onboardingFromRow(row?: { answers?: Record<string, string>; documents?: Record<string, any[]>; customItems?: CustomOnboardingItem[]; completedAt?: string; completedBy?: string; updatedBy?: string; updatedAt?: string } | null): ArrivalOnboarding | null {
  if (!row) return null;
  return { values: { ...(row.answers || {}) }, files: { ...(row.documents || {}) }, custom: Array.isArray(row.customItems) ? row.customItems : [], completedAt: row.completedAt || undefined, completedBy: row.completedBy || undefined, updatedBy: row.updatedBy, updatedAt: row.updatedAt };
}
