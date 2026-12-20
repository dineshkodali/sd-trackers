/**
 * Departure statuses: the only statuses to use when confirming a Service User's departure. The chosen status goes in the
 * Subject Line of the email to the CRH Service Centre. Plain TypeScript, no imports.
 */
export interface DepartureStatus { value: string; description: string; color: string }

export const DEPARTURE_STATUSES: DepartureStatus[] = [
  { value: 'Absent', color: 'amber', description: 'When SU has been absent for more than 7 days. Please inform Service Centre on the 8th day. (SU would need to make a fresh claim via MH please do not let the SU back on site, unless instructed by the Service Centre)' },
  { value: 'Detained', color: 'slate', description: 'We use this booking status type when a Service User is in prison or remanded in custody.' },
  { value: 'Dispersed', color: 'purple', description: 'We use this booking status type when a Service User has dispersed out of the IA and moved to DA.' },
  { value: 'Evicted', color: 'red', description: 'We only use this booking status when SU has been evicted based on their Section 98 claim (when they first arrive) not their NTV (Asylum decision please use Move-On Completed for NTV).' },
  { value: 'Gone to Contact', color: 'amber', description: 'We use this booking status type when a Service User has left their accommodation and gone to stay with family/friends. Please note a forwarding address MUST be provided.' },
  { value: 'Booking-Social Services', color: 'blue', description: 'We use this booking status type when a Service User has declared they are a minor and gone to Social Services for an Age Assessment.' },
  { value: 'Move on Completed', color: 'emerald', description: 'We use this booking Status Type when a Service User has received a decision on their claim and have successfully moved on following their NTV.' }
];

export const DEPARTURE_STATUS_VALUES = DEPARTURE_STATUSES.map(s => s.value);

/** Records saved before the status list changed. */
const LEGACY: Record<string, string> = {
  'NTV (Move on Completed)': 'Move on Completed',
  'Eviction': 'Evicted',
  'Dispersal': 'Dispersed',
  'Self-Departure (Gone to Contact)': 'Gone to Contact'
};

export const normalizeDepartureStatus = (value?: string | null): string => LEGACY[String(value || '').trim()] || String(value || '').trim();

export const departureStatusDescription = (value?: string | null): string =>
  DEPARTURE_STATUSES.find(s => s.value === normalizeDepartureStatus(value))?.description || '';

/** Subject line for the email to the CRH Service Centre: only the departure status is allowed in it. */
export const departureEmailSubject = (status?: string | null, portRef?: string | null): string =>
  [normalizeDepartureStatus(status) || 'Departure', portRef ? `(${portRef})` : ''].filter(Boolean).join(' ');
