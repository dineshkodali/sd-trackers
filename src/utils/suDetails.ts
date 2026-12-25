/** Everything held about a resident outside the profile itself, as labelled rows for the profile page. Pure. */
import { ONBOARDING_FIELDS, type ArrivalOnboarding, type OnboardingAttachment } from './arrivalOnboarding';
import { maskNhsNumber } from './nhsNumber';
import type { NewArrivalRecord, DailyRegisterRecord } from '../types';

export interface DetailItem { label: string; value: string; files?: OnboardingAttachment[] }
export interface DetailSection { title: string; items: DetailItem[] }

export interface SuDetailsInput {
  arrival?: NewArrivalRecord | null;
  /** This resident's register rows, newest first. */
  register?: DailyRegisterRecord[];
  onboarding?: ArrivalOnboarding | null;
  gp?: { gpPractice?: string; pharmacy?: string; nhsNumber?: string; notes?: string } | null;
  needs?: { vulnerabilityFlags?: string; medicalConditions?: string[]; dietaryNeeds?: string[]; mobilityNeeds?: string } | null;
  showNhs: boolean;
}

const item = (label: string, value: unknown, files?: OnboardingAttachment[]): DetailItem => {
  const text = String(value ?? '').trim();
  return { label, value: text || (files?.length ? '' : '—'), ...(files?.length ? { files } : {}) };
};

export function suDetailSections({ arrival, register = [], onboarding, gp, needs, showNhs }: SuDetailsInput): DetailSection[] {
  const sections: DetailSection[] = [{
    title: 'Health & needs',
    items: [
      item('GP practice', gp?.gpPractice),
      item('Pharmacy', gp?.pharmacy),
      item('NHS number', showNhs ? gp?.nhsNumber : maskNhsNumber(gp?.nhsNumber)),
      item('Medical conditions', needs?.medicalConditions?.join(', ')),
      item('Dietary needs', needs?.dietaryNeeds?.join(', ')),
      item('Mobility needs', needs?.mobilityNeeds),
      item('Safeguarding comments', needs?.vulnerabilityFlags),
      ...(showNhs ? [item('GP notes', gp?.notes)] : []),
    ],
  }];

  if (arrival) {
    sections.push({
      title: 'Arrival details',
      items: [
        item('Check-in date', arrival.checkInDate),
        item('Property', arrival.hotel),
        item('Room', arrival.room),
        item('Arrival status', arrival.status),
        item('Contact number', arrival.contactNumber),
        item('Email', arrival.email),
        item('Aspen card', arrival.aspenCard),
        item('Country', arrival.country),
        item('Language', arrival.language),
      ],
    });
  }

  const current = register[0];
  if (current) {
    sections.push({
      title: 'Daily register',
      items: [
        item('Property', current.hotel),
        item('Room', current.roomNo),
        item('Floor', current.floor),
        item('Check-in date', current.checkInDate),
        item('Occupied', current.occupied),
        item('Contact number', current.contactNo),
        item('Email', current.email),
        item('Aspen card', current.aspenCard),
        item('Room make-up', current.roomMakeup),
        item('Resident make-up', current.suMakeup),
        item('Comments', current.suComments),
        item('Available to book', current.availableToBook),
        item('Allocation to be reviewed', current.allocationToBeReviewed),
      ],
    });
  }

  if (onboarding) {
    const answered = ONBOARDING_FIELDS.map(f => item(f.label, onboarding.values?.[f.key], onboarding.files?.[f.key]));
    const added = (onboarding.custom || []).map((c: any) => item(c.title, c.value, c.files));
    sections.push({ title: 'Onboarding checklist', items: [...answered, ...added] });
  }

  return sections;
}
