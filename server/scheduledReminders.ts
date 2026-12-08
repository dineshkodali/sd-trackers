/**
 * Scheduled reminder rules (pure functions, no I/O).
 *
 * Decide WHICH records need a reminder right now. The runner (scheduler.ts) sends them and records each one in a
 * ledger, so a reminder is never sent twice even though the scheduler checks every few minutes.
 *
 *  - MH complaint:      before the due date, to the person managing it
 *  - Dispersal:         07:00 London time on the dispersal date
 *  - SDC compliance:    one month before the expiry date
 *  - GP appointment:    the morning of the appointment (from 07:00 London time)
 */
import { addDaysIso } from '../src/utils/operationsRules.js';

export const MORNING_TIME = '07:00';
export const DEFAULT_MH_LEAD_DAYS = 14;

export type ReminderKind = 'mh.complaint.due_soon' | 'dispersal.scheduled_today' | 'compliance.expiring_month' | 'gp.appointment_today';

export interface Reminder {
  kind: ReminderKind;
  /** Unique per reminder; stored in the ledger so it is sent once. */
  dedupeKey: string;
  recordId: string;
  site: string;
  payload: Record<string, any>;
  /** Extra people to notify besides the rule's own recipients (e.g. the person responsible). */
  extraRecipients: string[];
}

/** 'YYYY-MM-DD' from an ISO date or a UK 'DD/MM/YYYY' date; '' when it is not a date. */
export function toIsoDate(value: unknown): string {
  const t = String(value ?? '').trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(t);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return '';
}

/** The same calendar day one month later ('2026-01-31' -> '2026-02-28'). */
export function addOneMonth(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const first = new Date(Date.UTC(y, m, 1));
  const lastDay = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  return new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), Math.min(d, lastDay))).toISOString().slice(0, 10);
}

/** Same calendar day one month EARLIER, clamped to the end of a short month. */
export function subtractOneMonth(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const target = new Date(Date.UTC(y, m - 2, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  return new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), Math.min(d, lastDay))).toISOString().slice(0, 10);
}

const isEmail = (v: unknown) => typeof v === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
const str = (v: unknown) => (v === null || v === undefined ? '' : String(v).trim());
const afterMorning = (time: string) => time >= MORNING_TIME;

const MH_FINISHED = new Set(['resolved', 'closed']);

export function mhComplaintReminders(rows: any[], today: string, leadDays = DEFAULT_MH_LEAD_DAYS): Reminder[] {
  const out: Reminder[] = [];
  for (const r of rows || []) {
    const due = toIsoDate(r.dueDate);
    if (!due || str(r.closedDate) || MH_FINISHED.has(str(r.status).toLowerCase())) continue;
    if (due < today || due > addDaysIso(today, leadDays)) continue;
    const daysLeft = Math.round((Date.parse(due) - Date.parse(today)) / 86_400_000);
    out.push({
      kind: 'mh.complaint.due_soon',
      dedupeKey: `mh.complaint.due_soon|${r.id}|${due}`,
      recordId: String(r.id),
      site: str(r.siteName),
      extraRecipients: isEmail(r.responsibleEmail) ? [str(r.responsibleEmail)] : [],
      payload: {
        complaintRef: str(r.mhTicketRef) || String(r.id),
        mhTicketRef: str(r.mhTicketRef),
        suName: str(r.name),
        roomNo: str(r.roomOrFlatNo),
        complaintCategory: str(r.complaintCategory),
        status: str(r.status) || 'Open',
        receivedDate: toIsoDate(r.receivedDate) || toIsoDate(r.date),
        dueDate: due,
        daysLeft,
        responsiblePerson: str(r.responsiblePerson) || str(r.dutyStaff) || 'Not assigned',
        responsibleEmail: str(r.responsibleEmail)
      }
    });
  }
  return out;
}

const DISPERSAL_DONE = new Set(['yes', 'travelled', 'true']);

export function dispersalReminders(rows: any[], today: string, nowTime: string, nameForRef: (ref: string) => string): Reminder[] {
  if (!afterMorning(nowTime)) return [];
  const out: Reminder[] = [];
  for (const r of rows || []) {
    const slots: Array<{ date: string; travelled: string; label: string }> = [
      { date: toIsoDate(r.dispersalDate), travelled: str(r.travelled), label: 'Dispersal' },
      { date: toIsoDate(r.secondDispersalDate), travelled: str(r.secondDispersalTravelled), label: 'Second dispersal' }
    ];
    for (const s of slots) {
      if (!s.date || s.date !== today || DISPERSAL_DONE.has(s.travelled.toLowerCase())) continue;
      const ref = str(r.suPortNassRef);
      out.push({
        kind: 'dispersal.scheduled_today',
        dedupeKey: `dispersal.scheduled_today|${r.id}|${s.date}`,
        recordId: String(r.id),
        site: str(r.siteName),
        extraRecipients: [],
        payload: {
          dispersalDate: s.date,
          suName: nameForRef(ref) || ref || 'Service user',
          suPortNassRef: ref,
          roomNo: str(r.flatRoomNumber),
          typeOfDispersal: str(r.typeOfDispersal),
          dispersalLabel: s.label
        }
      });
    }
  }
  return out;
}

const COMPLIANCE_OPEN = (status: string) => !/cancel|void|not applicable|n\/a/i.test(status);

export function complianceReminders(rows: any[], today: string): Reminder[] {
  const out: Reminder[] = [];
  for (const r of rows || []) {
    const expiry = toIsoDate(r.expiryDate);
    if (!expiry || !COMPLIANCE_OPEN(str(r.status))) continue;
    // From exactly one month before the expiry date until the day it expires.
    if (today < subtractOneMonth(expiry) || today > expiry) continue;
    out.push({
      kind: 'compliance.expiring_month',
      dedupeKey: `compliance.expiring_month|${r.id}|${expiry}`,
      recordId: String(r.id),
      site: str(r.siteName),
      extraRecipients: [],
      payload: {
        suName: str(r.siteName),
        complianceType: str(r.complianceType),
        contractorName: str(r.contractorName),
        contractorKeyContact: str(r.contractorKeyContact),
        issuedDate: toIsoDate(r.issuedDate),
        expiryDate: expiry,
        status: str(r.status)
      }
    });
  }
  return out;
}

const GP_SKIP = /cancel|attended|completed|did not attend|dna/i;

export function gpAppointmentReminders(rows: any[], today: string, nowTime: string): Reminder[] {
  if (!afterMorning(nowTime)) return [];
  const out: Reminder[] = [];
  for (const r of rows || []) {
    const date = toIsoDate(r.appointmentDate);
    if (!date || date !== today || GP_SKIP.test(str(r.status))) continue;
    out.push({
      kind: 'gp.appointment_today',
      dedupeKey: `gp.appointment_today|${r.id}|${date}`,
      recordId: String(r.id),
      site: str(r.siteName),
      extraRecipients: [],
      payload: {
        suName: str(r.suName) || 'Service user',
        roomNo: str(r.roomNo),
        appointmentDate: date,
        appointmentTime: str(r.timeOfGp) || 'Time not recorded',
        appointmentDetails: str(r.comments) || 'No further details recorded',
        portReference: str(r.portReference)
      }
    });
  }
  return out;
}
