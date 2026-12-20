/**
 * Attendance automation from meals (pure functions, no I/O).
 *
 * For each resident and day:
 *   - any meal taken (Breakfast, Lunch, Dinner or Fruit Box marked Accepted) -> attendance is Present, automatically;
 *   - no meal taken -> attendance is Absent by default, a welfare check is raised and a follow-up with default actions is opened.
 * A day already marked by a person is never changed. A day marked Absent by this automation becomes Present if a meal is
 * recorded later. Everything has a fixed id, so running it again creates nothing twice.
 */

export const AUTO_ACTOR = 'SDTracker automation';
export const AUTO_NOTE_PREFIX = 'Auto:';

/** Meal statuses that mean the resident took the meal. 'Provided' is an older status that also counts. */
export const MEAL_TAKEN_STATUSES: readonly string[] = ['Accepted', 'Provided'];

export interface MealRow { suId: string; mealDate: string; mealPeriod: string; status: string }
export interface AttendanceRow { suId: string; attendanceDate: string; attendanceStatus: 'Present' | 'Absent'; recordedBy?: string; additionalNotes?: string }

export const isMealTaken = (status?: string | null) => MEAL_TAKEN_STATUSES.includes(String(status || ''));

/** Records whose own words say the automation wrote them (so it may correct them, and a person's entry stays final). */
export const isAutoRecord = (r: Pick<AttendanceRow, 'recordedBy' | 'additionalNotes'>) =>
  r.recordedBy === AUTO_ACTOR || String(r.additionalNotes || '').startsWith(AUTO_NOTE_PREFIX);

export interface DayPlan {
  /** Residents to mark Present (a new record, or an automatic Absent corrected). */
  present: Array<{ suId: string; mealsTaken: string[]; correcting: boolean }>;
  /** Residents to mark Absent with a welfare check raised. */
  absent: Array<{ suId: string }>;
}

export function planDay(suIds: string[], meals: MealRow[], attendance: AttendanceRow[], date: string): DayPlan {
  const taken = new Map<string, string[]>();
  for (const m of meals) {
    if (String(m.mealDate).slice(0, 10) !== date || !isMealTaken(m.status)) continue;
    taken.set(m.suId, [...(taken.get(m.suId) || []), m.mealPeriod]);
  }
  const marked = new Map<string, AttendanceRow>();
  for (const a of attendance) if (String(a.attendanceDate).slice(0, 10) === date) marked.set(a.suId, a);

  const plan: DayPlan = { present: [], absent: [] };
  for (const suId of suIds) {
    const mealsTaken = taken.get(suId) || [];
    const existing = marked.get(suId);
    if (mealsTaken.length > 0) {
      if (!existing) plan.present.push({ suId, mealsTaken, correcting: false });
      else if (existing.attendanceStatus === 'Absent' && isAutoRecord(existing)) plan.present.push({ suId, mealsTaken, correcting: true });
    } else if (!existing) {
      plan.absent.push({ suId });
    }
  }
  return plan;
}

export const attendanceNote = (mealsTaken: string[]) => `${AUTO_NOTE_PREFIX} present because a meal was taken (${mealsTaken.join(', ')}).`;
export const ABSENT_NOTE = `${AUTO_NOTE_PREFIX} absent by default: no meal (breakfast, lunch, dinner or fruit box) was taken.`;

export const autoWelfareId = (suId: string, date: string) => `welfare-auto-${suId}-${date}`.replace(/[^a-zA-Z0-9_-]/g, '_');
export const autoFollowUpId = (suId: string, date: string) => `fu-auto-${suId}-${date}`.replace(/[^a-zA-Z0-9_-]/g, '_');

/** What the person following up must do: the default actions on every automatic welfare check. */
export const DEFAULT_FOLLOW_UP_ACTIONS: readonly string[] = [
  'Knock and check the room; record who answered and what was seen',
  'Phone the resident and any emergency or family contact',
  'Check with reception, security and CCTV for movement in or out',
  'Check hospital, police or Home Office notices for the resident',
  'Record the outcome and whether the resident is safe and well',
  'Escalate to the Service Centre and site manager if there is no contact after 3 days'
];

export const followUpNotes = () => `Default follow-up:\n${DEFAULT_FOLLOW_UP_ACTIONS.map((a, i) => `${i + 1}. ${a}`).join('\n')}`;

export interface WelfareSource {
  suId: string; firstName?: string; lastName?: string; dob?: string; gender?: string; portRef?: string; roomNo?: string; siteName?: string;
}

/** The welfare check raised for an automatic absence (columns of rfa_welfare_checks). */
export function welfareCheckFor(su: WelfareSource, date: string) {
  return {
    id: autoWelfareId(su.suId, date),
    date,
    siteName: su.siteName || '',
    roomOrFlatNo: su.roomNo || '',
    name: `${su.firstName || ''} ${su.lastName || ''}`.trim(),
    dob: su.dob || '',
    group: 'Single Adult',
    gender: su.gender || '',
    portOrNassRef: su.portRef || '',
    vulnerability: '',
    actionTaken: `Raised automatically: no meal taken on ${date}, so attendance is Absent. Follow-up opened.`,
    mhTicket: ''
  };
}
