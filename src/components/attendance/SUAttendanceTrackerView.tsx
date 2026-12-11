import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  IconPlus as Plus, IconSearch as Search, IconPencil as Pencil, IconHistory as History,
  IconX as X, IconLock as Lock, IconTrash as Trash2, IconCalendarCheck as CalendarCheck,
  IconEye as Eye, IconChevronDown as ChevronDown, IconDownload as Download,
  IconFileText as FileText, IconFileSpreadsheet as FileSpreadsheet, IconCalendar as Calendar, IconUser as UserRound } from '@tabler/icons-react';
import { useApp } from '../../context/AppContext';
import {
  suTrackerService, type AttendanceRecord, type AbsenceFollowUp, type SuDirectoryRow
} from '../../services/suTrackerService';
import { canEditSuTrackers, canViewAttendanceNotes, formatUkDate } from '../../utils/suTrackerAccess';
import {
  addDays, todayIso, dayCounts, currentAbsenceEpisode, DEFAULT_ABSENCE_POLICY, type AttendanceEntry
} from '../../utils/attendanceLogic';
import { SuReportModal } from '../common/SuReportModal';
import { SiteFilterSelect, ResetFiltersButton, filterInputCls, type TrackerExportColumn } from '../common/TrackerToolbar';
import {
  TrackerHeader, TabSwitcher, CustomizeTableButton, PrimaryButton, TablePanel, SortableTh, ActionsTh, actionsTdCls, EmptyRow, SkeletonRows,
  theadRowCls, tbodyCls, tdCls, AuditAccountability
} from '../common/TrackerLayout';
import { ExportModal, type ExportColumnOption, type ExportFormat, type ExportOrientation, type ExportScope } from '../common/ExportModal';
import { exportTableToCsv } from '../../utils/csvExport';
import { exportTableToPdf } from '../../utils/pdfExport';
import { useTableSchema } from '../../hooks/useTableSchema';
import { TableSchemaEditorModal } from '../common/TableSchemaEditorModal';
import type { TableColumnConfig } from '../../types/tableSchema';
import { useNavigationIntent } from '../../hooks/useNavigationIntent';
import { operationsRealtime } from '../../services/operationsRealtime';
import { slotKey, attendanceRecordId, upsertRecord, removeSlot, applyLiveEvent, reconcile } from '../../utils/attendanceMerge';

const inputCls = 'w-full px-2.5 py-1.5 bg-white border border-[#e5e5e5] rounded-xs text-xs focus:outline-none focus:border-[#0d9488]';
const lockedCls = 'w-full px-2.5 py-1.5 bg-neutral-100 border border-[#e5e5e5] rounded-xs text-xs text-neutral-700';
const policy = DEFAULT_ABSENCE_POLICY;

const toColumnOptions = (columns: ExportColumnOption[]): ExportColumnOption[] =>
  columns.map(({ id, label, defaultSelected }) => ({ id, label, defaultSelected }));

type Tab = 'roll' | 'records' | 'followups';

const statusBadge = (s?: string) =>
  s === 'Present' ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
    : s === 'Absent' ? 'bg-red-50 text-red-800 border-red-200'
    : 'bg-neutral-100 text-neutral-600 border-neutral-200';

/** Default columns of the attendance records table, in the required order (Customize Table can rename / hide / reorder). */
const ROLL_TABLE_COLUMNS: TableColumnConfig<any>[] = [
  ['room', 'Room No'], ['port', 'Port reference'], ['name', 'Name'], ['status', 'Status'], ['notes', 'Notes']
].map(([key, label]) => ({ key, label, type: 'text' as const }));

const FOLLOWUP_TABLE_COLUMNS: TableColumnConfig<any>[] = [
  ['port', 'Port reference'], ['name', 'Name'], ['room', 'Room No'], ['since', 'Absent since'], ['days', 'Days'], ['threshold', 'Threshold'], ['status', 'Status'], ['assigned', 'Assigned to'], ['last', 'Last action']
].map(([key, label]) => ({ key, label, type: 'text' as const }));

const ATTENDANCE_TABLE_COLUMNS: TableColumnConfig<any>[] = [
  ['port', 'Port reference'], ['name', 'Name'], ['dob', 'DOB'], ['room', 'Room No'], ['date', 'Date'], ['status', 'Attendance'], ['notes', 'Additional notes']
].map(([key, label]) => ({ key, label, type: 'text' as const }));

type RecRow = { r: AttendanceRecord; d: SuDirectoryRow };
const REC_SORT: Record<string, (x: RecRow) => string> = {
  port: x => x.d.su.externalReference || x.d.su.suReference || '',
  name: x => `${x.d.su.firstName} ${x.d.su.lastName}`,
  dob: x => x.d.su.dateOfBirth || '',
  room: x => x.d.roomNo || '',
  date: x => x.r.attendanceDate,
  status: x => x.r.attendanceStatus,
  notes: x => x.r.additionalNotes || ''
};

export const SUAttendanceTrackerView: React.FC = () => {
  const { sites, isSitePermitted, currentUserRole, currentUserName, defaultSiteFilter, canDeleteRecord, requestConfirmation, canPageAction, activePage } = useApp();
  const canEdit = canEditSuTrackers(currentUserRole);
  const canSeeNotes = canViewAttendanceNotes(currentUserRole);
  const { columns, visibleColumns, saveColumns, resetToDefault } = useTableSchema<any>('suAttendance', ATTENDANCE_TABLE_COLUMNS);
  const rollSchema = useTableSchema<any>('suAttendanceRoll', ROLL_TABLE_COLUMNS);
  const fuSchema = useTableSchema<any>('suAttendanceFollowups', FOLLOWUP_TABLE_COLUMNS);

  const [tab, setTab] = useState<Tab>('roll');
  const [allDirectory, setDirectory] = useState<SuDirectoryRow[]>([]);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [followUps, setFollowUps] = useState<AbsenceFollowUp[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const today = todayIso();

  // Filters (shared where they make sense across the three tabs)
  const [siteFilter, setSiteFilter] = useState<string>(defaultSiteFilter);
  useEffect(() => { setSiteFilter(defaultSiteFilter); }, [defaultSiteFilter]);
  const [search, setSearch] = useState('');
  const [room, setRoom] = useState('all');
  const [rollDate, setRollDate] = useState(todayIso());
  const [rollStatus, setRollStatus] = useState<'all' | 'Present' | 'Absent' | 'Not recorded'>('all');
  type DatePreset = 'all' | 'today' | 'yesterday' | '7d' | '30d' | 'month' | '90d' | 'ytd' | 'custom';
  const [datePreset, setDatePreset] = useState<DatePreset>('30d');
  const [recFrom, setRecFrom] = useState(addDays(todayIso(), -30));
  const [recTo, setRecTo] = useState(todayIso());
  const [recStatus, setRecStatus] = useState('all');
  const [fuShow, setFuShow] = useState<'open' | 'all'>('open');
  const [sortKey, setSortKey] = useState('date');
  const [sortAsc, setSortAsc] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const applyDatePreset = (preset: DatePreset) => {
    setDatePreset(preset);
    setPage(1);
    switch (preset) {
      case 'today':
        setRecFrom(todayIso());
        setRecTo(todayIso());
        break;
      case 'yesterday': {
        const y = addDays(todayIso(), -1);
        setRecFrom(y);
        setRecTo(y);
        break;
      }
      case '7d':
        setRecFrom(addDays(todayIso(), -7));
        setRecTo(todayIso());
        break;
      case '30d':
        setRecFrom(addDays(todayIso(), -30));
        setRecTo(todayIso());
        break;
      case 'month': {
        const firstDay = `${todayIso().slice(0, 7)}-01`;
        setRecFrom(firstDay);
        setRecTo(todayIso());
        break;
      }
      case '90d':
        setRecFrom(addDays(todayIso(), -90));
        setRecTo(todayIso());
        break;
      case 'ytd': {
        const ytdStart = `${new Date().getFullYear()}-01-01`;
        setRecFrom(ytdStart);
        setRecTo(todayIso());
        break;
      }
      case 'all':
        setRecFrom('');
        setRecTo('');
        break;
      case 'custom':
        break;
    }
  };

  const [editFor, setEditFor] = useState<{ suId?: string; date?: string } | null>(null);
  const [historyFor, setHistoryFor] = useState<string | null>(null);
  const [followUpFor, setFollowUpFor] = useState<AbsenceFollowUp | null>(null);
  const [isSchemaOpen, setIsSchemaOpen] = useState(false);
  // Per-row feedback for the daily roll: saving -> saved, or not saved (with a retry). Never a whole-page loading state.
  type RowPhase = { phase: 'saving' | 'saved' | 'error'; message?: string; retry?: { status: 'Present' | 'Absent' } | null };
  const [rowPhase, setRowPhase] = useState<Record<string, RowPhase>>({});
  const setPhase = (suId: string, p: RowPhase | null) => setRowPhase(m => { if (!p) { const { [suId]: _g, ...rest } = m; return rest; } return { ...m, [suId]: p }; });
  const flash = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const [rollNotes, setRollNotes] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    const [dir, att, fu] = await Promise.all([
      suTrackerService.loadSuDirectory((sites || []).map((s: any) => ({ id: s.id, name: s.name }))),
      suTrackerService.listAttendance(),
      suTrackerService.listFollowUps()
    ]);
    if (!dir.success) { setError(dir.error || 'Could not load Service Users.'); setLoading(false); return; }
    if (!att.success) { setError(att.error || 'Could not load attendance.'); setLoading(false); return; }
    if (!fu.success) { setError(fu.error || 'Could not load absence follow-ups.'); setLoading(false); return; }
    const permitted = dir.data.filter(r => isSitePermitted(r.siteName, 'all'));
    const ids = new Set(permitted.map(r => r.su.id));
    const myRecords = att.data.filter(r => ids.has(r.suId));
    let myFollowUps = fu.data.filter(f => ids.has(f.suId));

    // Persist a follow-up for every absence run that has reached a threshold (idempotent: same id each time)
    if (canEdit) {
      const entries: AttendanceEntry[] = myRecords.map(r => ({ suId: r.suId, date: r.attendanceDate, status: r.attendanceStatus, updatedAt: r.updatedAt }));
      const ensured = await suTrackerService.ensureFollowUps(permitted.map(r => r.su.id), entries, myFollowUps, todayIso(), currentUserName, policy);
      if (ensured.success && ensured.data.length > 0) myFollowUps = [...ensured.data, ...myFollowUps];
      else if (!ensured.success) setNotice(`Absence follow-ups could not be updated: ${ensured.error}`);
    }
    setDirectory(permitted); setRecords(myRecords); setFollowUps(myFollowUps);
    setLoading(false);
  }, [sites, isSitePermitted, canEdit, currentUserName]);
  useEffect(() => { load(); }, [load]);

  // Opened from a link naming an absence follow-up (e.g. the operations dashboard): show it once the data has loaded.
  const [openFollowUpId, setOpenFollowUpId] = useState<string | null>(null);
  useNavigationIntent('suAttendance', intent => setOpenFollowUpId(intent.recordId || null));
  useEffect(() => {
    if (!openFollowUpId || loading) return;
    const fu = followUps.find(f => f.id === openFollowUpId);
    if (fu) { setTab('followups'); setFuShow('all'); setFollowUpFor(fu); }
    setOpenFollowUpId(null);
  }, [openFollowUpId, loading, followUps]);

  // Every card, list and form works on the residents of the chosen site(s)
  const directory = useMemo(() => allDirectory.filter(r => isSitePermitted(r.siteName, siteFilter)), [allDirectory, siteFilter, isSitePermitted]);
  const byId = useMemo(() => new Map(directory.map(d => [d.su.id, d] as const)), [directory]);
  const entries: AttendanceEntry[] = useMemo(
    () => records.map(r => ({ suId: r.suId, date: r.attendanceDate, status: r.attendanceStatus, updatedAt: r.updatedAt })),
    [records]
  );
  const rooms = useMemo(() => Array.from(new Set(directory.map(d => d.roomNo).filter(Boolean))).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })), [directory]);

  const summary = useMemo(() => {
    const ids = directory.map(d => d.su.id);
    const counts = dayCounts(ids, entries, today);
    const episodes = ids.map(id => currentAbsenceEpisode(id, entries, today, policy)).filter(Boolean);
    const open = followUps.filter(f => f.status !== 'Resolved' && byId.has(f.suId));
    return {
      ...counts,
      followUpRequired: open.length,
      threshold3: episodes.filter(e => e!.thresholdsReached.includes(policy.thresholds[0])).length,
      threshold7: episodes.filter(e => e!.thresholdsReached.includes(policy.thresholds[1])).length,
      overdue: open.filter(f => f.dueDate && String(f.dueDate).slice(0, 10) < today).length
    };
  }, [directory, entries, followUps, byId, today]);

  const q = search.trim().toLowerCase();
  const matchesSearch = (d: SuDirectoryRow) => !q || `${d.su.firstName} ${d.su.lastName} ${d.su.externalReference || ''} ${d.su.suReference} ${d.roomNo}`.toLowerCase().includes(q);

  // ---- Daily roll rows
  const forDay = useMemo(() => new Map(records.filter(r => r.attendanceDate === rollDate).map(r => [r.suId, r] as const)), [records, rollDate]);
  const rollRows = useMemo(() => directory
    .filter(d => room === 'all' || d.roomNo === room)
    .filter(d => rollStatus === 'all' || (forDay.get(d.su.id)?.attendanceStatus || 'Not recorded') === rollStatus)
    .filter(matchesSearch)
    .sort((a, b) => a.roomNo.localeCompare(b.roomNo, undefined, { numeric: true }) || a.su.lastName.localeCompare(b.su.lastName)),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [directory, room, rollStatus, forDay, q]);

  // ---- Records rows
  const recRows = useMemo<RecRow[]>(() => {
    const val = REC_SORT[sortKey] || REC_SORT.date;
    return records
      .filter(r => byId.has(r.suId))
      .map(r => ({ r, d: byId.get(r.suId)! }))
      .filter(({ r }) => (!recFrom || r.attendanceDate >= recFrom) && (!recTo || r.attendanceDate <= recTo))
      .filter(({ r }) => recStatus === 'all' || r.attendanceStatus === recStatus)
      .filter(({ d }) => room === 'all' || d.roomNo === room)
      .filter(({ d }) => matchesSearch(d))
      .sort((a, b) => val(a).localeCompare(val(b), undefined, { numeric: true, sensitivity: 'base' }) * (sortAsc ? 1 : -1));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [records, byId, recFrom, recTo, recStatus, room, q, sortKey, sortAsc]);

  // ---- Follow-up rows
  const fuRows = useMemo(() => followUps
    .filter(f => byId.has(f.suId) && (fuShow === 'all' || f.status !== 'Resolved'))
    .filter(f => matchesSearch(byId.get(f.suId)!))
    .sort((a, b) => (b.thresholdDays - a.thresholdDays) || String(b.absenceStartDate).localeCompare(String(a.absenceStartDate))),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [followUps, byId, fuShow, q]);

  const total = tab === 'roll' ? rollRows.length : tab === 'records' ? recRows.length : fuRows.length;
  const from = (page - 1) * pageSize;

  const defaultRecFrom = addDays(todayIso(), -30);
  const filtersActive =
    siteFilter !== defaultSiteFilter || !!search || room !== 'all' ||
    (tab === 'roll' && (rollDate !== todayIso() || rollStatus !== 'all')) ||
    (tab === 'records' && (datePreset !== '30d' || recFrom !== defaultRecFrom || recTo !== todayIso() || recStatus !== 'all')) ||
    (tab === 'followups' && fuShow !== 'open');
  const resetFilters = () => {
    setSiteFilter(defaultSiteFilter); setSearch(''); setRoom('all'); setRollDate(todayIso()); setRollStatus('all');
    setDatePreset('30d');
    setRecFrom(defaultRecFrom); setRecTo(todayIso()); setRecStatus('all'); setFuShow('open'); setPage(1);
  };
  const switchTab = (id: string) => { setTab(id as Tab); setPage(1); };
  const sortBy = (k: string) => { if (k === sortKey) setSortAsc(a => !a); else { setSortKey(k); setSortAsc(true); } setPage(1); };

  // ---- Marking works like Meal Marking: the tap changes ONE row in state at once, the save runs in the background, and the
  // row goes back to the last confirmed value if it fails. Nothing is reloaded and no filter, date or section is reset.
  type Desired = { status: 'Present' | 'Absent'; notes: string } | null;     // null = remove the record (back to Not recorded)
  const recordsRef = useRef<AttendanceRecord[]>([]);
  recordsRef.current = records;
  const followUpsRef = useRef<AbsenceFollowUp[]>([]);
  followUpsRef.current = followUps;
  const directoryIds = useRef<Set<string>>(new Set());
  directoryIds.current = new Set(allDirectory.map(d => d.su.id));
  const inFlight = useRef(new Set<string>());
  const queued = useRef(new Map<string, Desired>());
  // What each resident's day was before the last mark made on this screen, so Undo can put it back.
  const [lastMark, setLastMark] = useState<Record<string, { date: string; previous: Desired }>>({});

  const announce = (suId: string) => window.dispatchEvent(new CustomEvent('sdtracker:attendanceChanged', { detail: { suId } }));

  /** Opens the absence follow-ups that this resident's attendance now calls for (only this resident; same idempotent rule). */
  const ensureFollowUpsFor = async (suId: string) => {
    if (!canEdit) return;
    const entries: AttendanceEntry[] = recordsRef.current.filter(r => r.suId === suId).map(r => ({ suId: r.suId, date: r.attendanceDate, status: r.attendanceStatus, updatedAt: r.updatedAt }));
    const res = await suTrackerService.ensureFollowUps([suId], entries, followUpsRef.current.filter(f => f.suId === suId), todayIso(), currentUserName, policy);
    if (res.success && res.data.length > 0) setFollowUps(prev => [...res.data.filter(n => !prev.some(p => p.id === n.id)), ...prev]);
    else if (!res.success) setNotice(`Absence follow-ups could not be updated: ${res.error}`);
  };

  const commit = async (suId: string, date: string, desired: Desired): Promise<string | null> => {
    const key = slotKey(suId, date);
    const match = (r: AttendanceRecord) => r.suId === suId && String(r.attendanceDate).slice(0, 10) === date;
    const previous = recordsRef.current.find(match) || null;

    const stamp = new Date().toISOString();
    if (desired) {
      const optimistic: AttendanceRecord = {
        ...(previous || { id: attendanceRecordId(suId, date), suId, attendanceDate: date, recordedBy: currentUserName, createdAt: stamp }),
        attendanceStatus: desired.status, additionalNotes: desired.notes, updatedBy: currentUserName, updatedAt: stamp
      };
      setRecords(prev => upsertRecord(prev, optimistic));
    } else {
      setRecords(prev => removeSlot(prev, suId, date));
    }
    setNotice(null);
    setPhase(suId, { phase: 'saving' });
    clearTimeout(flash.current.get(suId));

    // A save for this day is already running: remember the latest choice and send it when that one finishes (no duplicate rows)
    if (inFlight.current.has(key)) { queued.current.set(key, desired); return null; }

    inFlight.current.add(key);
    let err: string | null = null;
    let confirmed: AttendanceRecord | null = previous;         // the last value the database confirmed
    let next: Desired | undefined = desired;
    while (next !== undefined) {
      queued.current.delete(key);
      const res = next
        ? await suTrackerService.saveAttendance({ suId, date, status: next.status, notes: next.notes }, currentUserName, confirmed)
        : (confirmed ? await suTrackerService.deleteAttendance(confirmed.id) : { success: true as const, data: null });
      if (!res.success) { err = res.error || 'Could not save.'; break; }
      if (next) {
        confirmed = res.data as AttendanceRecord;
        setRecords(prev => upsertRecord(prev, { ...(res.data as AttendanceRecord), attendanceDate: date }));
      } else {
        confirmed = null;
      }
      next = queued.current.has(key) ? queued.current.get(key) : undefined;
    }
    inFlight.current.delete(key);
    queued.current.delete(key);

    if (err) {
      // Back to what the database last confirmed; the row says so and offers a retry.
      setRecords(prev => (confirmed ? upsertRecord(prev, confirmed) : removeSlot(prev, suId, date)));
      setPhase(suId, { phase: 'error', message: err, retry: desired ? { status: desired.status } : null });
      return err;
    }
    setPhase(suId, { phase: 'saved' });
    flash.current.set(suId, setTimeout(() => setPhase(suId, null), 2500));
    announce(suId);
    void ensureFollowUpsFor(suId);
    return null;
  };

  const mark = (suId: string, status: 'Present' | 'Absent') => {
    const before = recordsRef.current.find(r => r.suId === suId && String(r.attendanceDate).slice(0, 10) === rollDate);
    if (before?.attendanceStatus === status) return;                      // already that status: nothing to save
    setLastMark(m => ({ ...m, [suId]: { date: rollDate, previous: before ? { status: before.attendanceStatus as 'Present' | 'Absent', notes: before.additionalNotes || '' } : null } }));
    void commit(suId, rollDate, { status, notes: rollNotes[suId] ?? before?.additionalNotes ?? '' });
  };

  /** Puts the day back as it was before the last mark on this screen (or Not recorded if it had no record). */
  const undoMark = (suId: string) => {
    const last = lastMark[suId];
    if (!last || last.date !== rollDate) return;
    setLastMark(m => { const { [suId]: _gone, ...rest } = m; return rest; });
    void commit(suId, rollDate, last.previous);
  };

  const retryMark = (suId: string) => { const r = rowPhase[suId]?.retry; void commit(suId, rollDate, r ? { status: r.status, notes: rollNotes[suId] ?? '' } : null); };

  /** For a mark made earlier (not on this screen): remove it so the day shows Not recorded again. */
  const clearMark = (rec: AttendanceRecord, name: string) => requestConfirmation({
    title: 'Clear attendance',
    message: `Clear the attendance marked for ${name} on ${formatUkDate(rec.attendanceDate)}? It will show as Not recorded.`,
    confirmLabel: 'Clear',
    isDanger: true,
    onConfirm: async () => { const err = await commit(rec.suId, String(rec.attendanceDate).slice(0, 10), null); if (err) setNotice(err); }
  });

  const confirmDelete = (r: AttendanceRecord, name: string) => requestConfirmation({
    title: 'Delete attendance record',
    message: `Delete the attendance record for ${name} on ${formatUkDate(r.attendanceDate)}? It will then show as Not recorded.`,
    confirmLabel: 'Delete record',
    isDanger: true,
    onConfirm: async () => { const err = await commit(r.suId, String(r.attendanceDate).slice(0, 10), null); if (err) setNotice(err); }
  });

  // ---- Live: another user's change is merged into the row it concerns. A row being saved here is never overwritten, a late
  // or repeated event never replaces a newer row, and a reconnect re-reads once (not on every click).
  useEffect(() => {
    const quietReload = async () => {
      const res = await suTrackerService.listAttendance();
      if (!res.success) return;
      setRecords(prev => reconcile(prev, res.data.filter(r => directoryIds.current.has(r.suId)), inFlight.current));
    };
    const release = operationsRealtime.acquire({
      onChange: c => {
        if (c.table !== 'su_attendance_records') return;
        setRecords(prev => applyLiveEvent(prev, { eventType: c.eventType, row: c.row }, inFlight.current, id => directoryIds.current.has(id)));
      },
      onResync: () => { void quietReload(); }
    });
    return () => { release(); flash.current.forEach(t => clearTimeout(t)); };
  }, []);

  const recCell = (key: string, { r, d }: RecRow) => {
    switch (key) {
      case 'port': return <span className="font-mono text-[11px]">{d.su.externalReference || d.su.suReference}</span>;
      case 'name': return <span className="font-medium whitespace-nowrap">{d.su.firstName} {d.su.lastName}</span>;
      case 'dob': return d.su.dateOfBirth ? <span className="font-mono text-[11px]">{formatUkDate(d.su.dateOfBirth)}</span> : <span className="text-neutral-400 italic">Not set</span>;
      case 'room': return d.roomNo || <span className="text-neutral-400 italic">Not placed</span>;
      case 'date': return <span className="font-mono text-[11px]">{formatUkDate(r.attendanceDate)}</span>;
      case 'status': return <span className={`inline-block px-2 py-0.5 rounded border font-semibold ${statusBadge(r.attendanceStatus)}`}>{r.attendanceStatus}</span>;
      case 'notes': return <span className="block max-w-[260px]">{canSeeNotes ? (r.additionalNotes || '') : <span className="text-neutral-400 italic">Restricted</span>}</span>;
      default: return '';
    }
  };

  const cards: Array<[string, number, string]> = [
    ['Present today', summary.present, 'text-emerald-700'],
    ['Absent today', summary.absent, 'text-red-700'],
    ['Attendance not recorded', summary.notRecorded, 'text-neutral-700'],
    ['Absence follow-up required', summary.followUpRequired, 'text-amber-700'],
    [`${policy.thresholds[0]}-day threshold reached`, summary.threshold3, 'text-amber-700'],
    [`${policy.thresholds[1]}-day threshold reached`, summary.threshold7, 'text-red-700'],
    ['Overdue follow-up actions', summary.overdue, 'text-red-700']
  ];

  const countLabel = loading || error ? undefined
    : tab === 'roll' ? `${rollRows.length} Residents` : tab === 'records' ? `${recRows.length} Records` : `${fuRows.length} Follow-ups`;

  const recExportCols: TrackerExportColumn<RecRow>[] = [
    { id: 'port', label: 'Port reference', defaultSelected: true, get: (x: RecRow) => x.d.su.externalReference || x.d.su.suReference },
    { id: 'name', label: 'Service User Name', defaultSelected: true, get: (x: RecRow) => `${x.d.su.firstName} ${x.d.su.lastName}` },
    { id: 'dob', label: 'DOB', defaultSelected: true, get: (x: RecRow) => formatUkDate(x.d.su.dateOfBirth) },
    { id: 'room', label: 'Room No', defaultSelected: true, get: (x: RecRow) => x.d.roomNo || 'Not placed' },
    { id: 'site', label: 'Property / Site', defaultSelected: true, get: (x: RecRow) => x.d.siteName || '—' },
    { id: 'date', label: 'Attendance Date', defaultSelected: true, get: (x: RecRow) => formatUkDate(x.r.attendanceDate) },
    { id: 'status', label: 'Attendance Status', defaultSelected: true, get: (x: RecRow) => x.r.attendanceStatus },
    { id: 'notes', label: 'Additional notes', defaultSelected: true, get: (x: RecRow) => (canSeeNotes ? (x.r.additionalNotes || '—') : 'Restricted') },
    { id: 'recordedBy', label: 'Recorded By', defaultSelected: false, get: (x: RecRow) => x.r.recordedBy || '—' },
    { id: 'updatedAt', label: 'Last Updated', defaultSelected: false, get: (x: RecRow) => x.r.updatedAt ? new Date(x.r.updatedAt).toLocaleString('en-GB') : '—' }
  ];

  const rollExportCols: TrackerExportColumn<SuDirectoryRow>[] = [
    { id: 'room', label: 'Room No', defaultSelected: true, get: d => d.roomNo || 'Not placed' },
    { id: 'port', label: 'Port reference', defaultSelected: true, get: d => d.su.externalReference || d.su.suReference },
    { id: 'name', label: 'Service User Name', defaultSelected: true, get: d => `${d.su.firstName} ${d.su.lastName}` },
    { id: 'dob', label: 'DOB', defaultSelected: true, get: d => formatUkDate(d.su.dateOfBirth) },
    { id: 'site', label: 'Property / Site', defaultSelected: true, get: d => d.siteName || '—' },
    { id: 'date', label: 'Roll Date', defaultSelected: true, get: () => formatUkDate(rollDate) },
    { id: 'status', label: 'Attendance Status', defaultSelected: true, get: d => forDay.get(d.su.id)?.attendanceStatus || 'Not recorded' },
    { id: 'notes', label: 'Notes', defaultSelected: true, get: d => canSeeNotes ? (rollNotes[d.su.id] ?? forDay.get(d.su.id)?.additionalNotes ?? '—') : 'Restricted' },
    { id: 'recordedBy', label: 'Recorded By', defaultSelected: false, get: d => forDay.get(d.su.id)?.recordedBy || '—' }
  ];

  const fuExportCols: TrackerExportColumn<AbsenceFollowUp>[] = [
    { id: 'port', label: 'Port reference', defaultSelected: true, get: f => byId.get(f.suId)?.su.externalReference || byId.get(f.suId)?.su.suReference || '—' },
    { id: 'name', label: 'Service User Name', defaultSelected: true, get: f => { const d = byId.get(f.suId); return d ? `${d.su.firstName} ${d.su.lastName}` : '—'; } },
    { id: 'room', label: 'Room No', defaultSelected: true, get: f => byId.get(f.suId)?.roomNo || '—' },
    { id: 'site', label: 'Property / Site', defaultSelected: true, get: f => byId.get(f.suId)?.siteName || '—' },
    { id: 'since', label: 'Absent Since', defaultSelected: true, get: f => formatUkDate(String(f.absenceStartDate).slice(0, 10)) },
    { id: 'days', label: 'Consecutive Days', defaultSelected: true, get: f => String(f.consecutiveDays ?? '') },
    { id: 'threshold', label: 'Threshold Days', defaultSelected: true, get: f => `${f.thresholdDays} days` },
    { id: 'status', label: 'Follow-up Status', defaultSelected: true, get: f => f.status },
    { id: 'assigned', label: 'Assigned To', defaultSelected: true, get: f => f.assignedTo || 'Unassigned' },
    { id: 'dueDate', label: 'Due Date', defaultSelected: false, get: f => f.dueDate ? formatUkDate(String(f.dueDate).slice(0, 10)) : '—' },
    { id: 'last', label: 'Last Action', defaultSelected: true, get: f => f.lastActionAt ? new Date(f.lastActionAt).toLocaleString('en-GB') : '—' }
  ];

  const allRecRows = useMemo(() => records.filter(r => byId.has(r.suId)).map(r => ({ r, d: byId.get(r.suId)! })), [records, byId]);
  const allFuRows = useMemo(() => followUps.filter(f => byId.has(f.suId)), [followUps, byId]);

  const [exportModal, setExportModal] = useState<{
    open: boolean;
    mode: 'roll' | 'records' | 'followups';
    defaultFormat: ExportFormat;
  }>({ open: false, mode: 'roll', defaultFormat: 'pdf' });
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);
  const [suReportOpen, setSuReportOpen] = useState(false);
  const exportDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (exportDropdownRef.current && !exportDropdownRef.current.contains(e.target as Node)) {
        setIsExportMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const openExport = (mode: 'roll' | 'records' | 'followups', format: ExportFormat = 'pdf') => {
    setExportModal({ open: true, mode, defaultFormat: format });
    setIsExportMenuOpen(false);
  };

  const buildRollExport = (scope: ExportScope, selected?: string[]) => {
    const cols = selected && selected.length > 0 ? rollExportCols.filter(c => selected.includes(c.id)) : rollExportCols;
    const rows = scope === 'filtered' ? rollRows : directory;
    return {
      headers: cols.map(c => c.label),
      rows: rows.map(r => cols.map(c => String(c.get(r) ?? '')))
    };
  };

  const buildRecordsExport = (scope: ExportScope, selected?: string[], start?: string, end?: string) => {
    const cols = selected && selected.length > 0 ? recExportCols.filter(c => selected.includes(c.id)) : recExportCols;
    let rows = allRecRows;
    if (scope === 'filtered') rows = recRows;
    else if (scope === 'custom' && start && end) {
      rows = allRecRows.filter(x => {
        const d = (x.r.attendanceDate || '').slice(0, 10);
        return d >= start && d <= end;
      });
    }
    return {
      headers: cols.map(c => c.label),
      rows: rows.map(r => cols.map(c => String(c.get(r) ?? '')))
    };
  };

  const buildFuExport = (scope: ExportScope, selected?: string[], start?: string, end?: string) => {
    const cols = selected && selected.length > 0 ? fuExportCols.filter(c => selected.includes(c.id)) : fuExportCols;
    let rows = allFuRows;
    if (scope === 'filtered') rows = fuRows;
    else if (scope === 'custom' && start && end) {
      rows = allFuRows.filter(f => {
        const d = (String(f.absenceStartDate) || '').slice(0, 10);
        return d >= start && d <= end;
      });
    }
    return {
      headers: cols.map(c => c.label),
      rows: rows.map(r => cols.map(c => String(c.get(r) ?? '')))
    };
  };

  const handlePerformExport = ({
    format, scope, orientation = 'landscape', startDate, endDate, selectedColumns, isCompact
  }: {
    format: ExportFormat; scope: ExportScope; orientation: ExportOrientation; startDate?: string; endDate?: string; selectedColumns?: string[]; isCompact?: boolean;
  }) => {
    if (exportModal.mode === 'roll') {
      const { headers, rows } = buildRollExport(scope, selectedColumns);
      const filename = `SU_Daily_Roll_${rollDate}`;
      if (format === 'csv') exportTableToCsv({ filename: `${filename}.xlsx`, headers, rows });
      else exportTableToPdf({ filename: `${filename}.pdf`, title: `SU Daily Attendance Roll - ${formatUkDate(rollDate)}`, headers, rows, orientation, isCompact });
    } else if (exportModal.mode === 'records') {
      const { headers, rows } = buildRecordsExport(scope, selectedColumns, startDate, endDate);
      const filename = 'SU_Attendance_Records';
      if (format === 'csv') exportTableToCsv({ filename: `${filename}.xlsx`, headers, rows });
      else exportTableToPdf({ filename: `${filename}.pdf`, title: 'SU Attendance Records Registry', headers, rows, orientation, isCompact });
    } else {
      const { headers, rows } = buildFuExport(scope, selectedColumns, startDate, endDate);
      const filename = 'SU_Absence_Followups';
      if (format === 'csv') exportTableToCsv({ filename: `${filename}.xlsx`, headers, rows });
      else exportTableToPdf({ filename: `${filename}.pdf`, title: 'Absence Follow-ups Registry', headers, rows, orientation, isCompact });
    }
  };

  const getExportPreviewData = ({
    scope, startDate, endDate, selectedColumns
  }: {
    scope: ExportScope; startDate?: string; endDate?: string; selectedColumns?: string[]; orientation: ExportOrientation; isCompact: boolean;
  }) => {
    if (exportModal.mode === 'roll') {
      const { headers, rows } = buildRollExport(scope, selectedColumns);
      return { headers, rows: rows.slice(0, 5) };
    }
    if (exportModal.mode === 'records') {
      const { headers, rows } = buildRecordsExport(scope, selectedColumns, startDate, endDate);
      return { headers, rows: rows.slice(0, 5) };
    }
    const { headers, rows } = buildFuExport(scope, selectedColumns, startDate, endDate);
    return { headers, rows: rows.slice(0, 5) };
  };


  const rollCell = (key: string, d: SuDirectoryRow, rec: AttendanceRecord | undefined): React.ReactNode => {
    switch (key) {
      case 'room': return <td className={tdCls}>{d.roomNo || <span className="text-neutral-400 italic">Not placed</span>}</td>;
      case 'port': return <td className={`${tdCls} font-mono text-[11px]`}>{d.su.externalReference || d.su.suReference}</td>;
      case 'name': return <td className={`${tdCls} font-medium`}><button type="button" className="hover:underline text-left cursor-pointer" onClick={() => setHistoryFor(d.su.id)}>{d.su.firstName} {d.su.lastName}</button></td>;
      case 'status': return <td className={tdCls}><span className={`inline-block px-2 py-0.5 rounded border font-semibold ${statusBadge(rec?.attendanceStatus)}`}>{rec?.attendanceStatus || 'Not recorded'}</span></td>;
      case 'notes': return (
        <td className={`${tdCls} min-w-[200px]`}>
          {canEdit && canSeeNotes
            ? <input className={inputCls} placeholder="Optional note" value={rollNotes[d.su.id] ?? rec?.additionalNotes ?? ''} onChange={e => setRollNotes(n => ({ ...n, [d.su.id]: e.target.value }))} aria-label={`Note for ${d.su.firstName} ${d.su.lastName}`} />
            : <span className="text-neutral-500">{canSeeNotes ? rec?.additionalNotes || '' : (rec ? 'Restricted' : '')}</span>}
        </td>
      );
      default: return <td className={tdCls} />;
    }
  };

  const fuCell = (key: string, f: AbsenceFollowUp, d: SuDirectoryRow, overdue: boolean): React.ReactNode => {
    switch (key) {
      case 'port': return <td className={`${tdCls} font-mono text-[11px]`}>{d.su.externalReference || d.su.suReference}</td>;
      case 'name': return <td className={`${tdCls} font-medium whitespace-nowrap`}>{d.su.firstName} {d.su.lastName}</td>;
      case 'room': return <td className={tdCls}>{d.roomNo || '—'}</td>;
      case 'since': return <td className={`${tdCls} font-mono text-[11px]`}>{formatUkDate(String(f.absenceStartDate).slice(0, 10))}</td>;
      case 'days': return <td className={tdCls}>{f.consecutiveDays ?? ''}</td>;
      case 'threshold': return <td className={tdCls}><span className={`inline-block px-2 py-0.5 rounded border font-semibold ${f.thresholdDays >= 7 ? 'bg-red-50 text-red-800 border-red-200' : 'bg-amber-50 text-amber-800 border-amber-200'}`}>{f.thresholdDays} days</span></td>;
      case 'status': return <td className={tdCls}>{f.status}{overdue && <span className="ml-1.5 text-[9px] font-bold bg-red-100 text-red-800 px-1 py-0.5 rounded">OVERDUE</span>}</td>;
      case 'assigned': return <td className={tdCls}>{f.assignedTo || <span className="text-neutral-400 italic">Unassigned</span>}</td>;
      case 'last': return <td className={`${tdCls} text-[11px] text-neutral-500`}>{f.lastActionAt ? new Date(f.lastActionAt).toLocaleString('en-GB') : '—'}</td>;
      default: return <td className={tdCls} />;
    }
  };

  return (
    <div className="space-y-4">
      <TrackerHeader
        icon={<CalendarCheck className="w-5 h-5" />}
        title="SU Attendance Tracker"
        countLabel={countLabel}
        description="Daily attendance, absence monitoring and follow-up. A day with no record is “Not recorded”, never an absence."
        actions={
          <>
            {currentUserRole === 'Super Admin' && <CustomizeTableButton onClick={() => setIsSchemaOpen(true)} />}
            {canPageAction(activePage, 'export') && (
              <div className="relative inline-block text-left" ref={exportDropdownRef}>
                <div className="inline-flex items-stretch h-8">
                  <button
                    type="button"
                    onClick={() => openExport(tab, 'pdf')}
                    className="flex items-center gap-1.5 px-3 text-xs font-semibold rounded-l-xs border border-r-0 border-[#8a8886] bg-white hover:bg-[#edebe9] text-[#323130] transition-colors cursor-pointer"
                    title="Export attendance data"
                  >
                    <Download className="w-3.5 h-3.5 text-inherit" />
                    <span>Export</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsExportMenuOpen(prev => !prev)}
                    className="inline-flex w-7 items-center justify-center text-xs font-semibold rounded-r-xs border border-[#8a8886] bg-white hover:bg-[#edebe9] text-[#323130] transition-colors cursor-pointer"
                    title="Export options & formats"
                    aria-expanded={isExportMenuOpen}
                  >
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>
                </div>

                {isExportMenuOpen && (
                  <div className="absolute right-0 mt-1 w-64 bg-white border border-[#edebe9] rounded-xs shadow-lg py-1 z-30 animate-in fade-in duration-100 text-xs text-[#323130]">
                    <button
                      type="button"
                      onClick={() => { setIsExportMenuOpen(false); setSuReportOpen(true); }}
                      className="w-full px-3 py-2 text-left flex items-center gap-2.5 hover:bg-[#f3f8fd] text-[#323130] transition-colors cursor-pointer border-b border-[#edebe9]"
                    >
                      <UserRound className="w-4 h-4 text-[#0d9488]" />
                      <div>
                        <div className="font-semibold">Export individual SU report...</div>
                        <div className="text-[10px] text-[#605e5c]">One resident's attendance, any date range</div>
                      </div>
                    </button>
                    {tab === 'roll' && (
                      <>
                        <div className="px-3 py-1.5 text-[10px] font-bold text-[#605e5c] uppercase tracking-wider border-b border-[#edebe9]">
                          Daily Roll ({formatUkDate(rollDate)})
                        </div>
                        <button
                          type="button"
                          onClick={() => openExport('roll', 'pdf')}
                          className="w-full px-3 py-2 text-left flex items-center gap-2.5 hover:bg-[#f3f8fd] text-[#323130] transition-colors cursor-pointer"
                        >
                          <FileText className="w-4 h-4 text-[#7f6000]" />
                          <div>
                            <div className="font-semibold">Export Daily Roll (PDF)...</div>
                            <div className="text-[10px] text-[#605e5c]">Formatted roll for {formatUkDate(rollDate)}</div>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => openExport('roll', 'csv')}
                          className="w-full px-3 py-2 text-left flex items-center gap-2.5 hover:bg-[#f3f8fd] text-[#323130] transition-colors cursor-pointer"
                        >
                          <FileSpreadsheet className="w-4 h-4 text-[#107c10]" />
                          <div>
                            <div className="font-semibold">Export Daily Roll (Excel)...</div>
                            <div className="text-[10px] text-[#605e5c]">Excel / data spreadsheet</div>
                          </div>
                        </button>
                        <div className="my-1 border-t border-[#edebe9]" />
                        <div className="px-3 py-1.5 text-[10px] font-bold text-[#605e5c] uppercase tracking-wider border-b border-[#edebe9]">
                          Attendance Records
                        </div>
                        <button
                          type="button"
                          onClick={() => openExport('records', 'pdf')}
                          className="w-full px-3 py-2 text-left flex items-center gap-2.5 hover:bg-[#faf9f8] text-[#0d9488] transition-colors cursor-pointer font-medium text-[11px]"
                        >
                          <Calendar className="w-4 h-4 text-amber-600" />
                          <div>
                            <div className="font-semibold text-[#0d9488]">Export Attendance History...</div>
                            <div className="text-[10px] text-[#605e5c]">Custom Date Range, presets & full scope</div>
                          </div>
                        </button>
                      </>
                    )}

                    {tab === 'records' && (
                      <>
                        <div className="px-3 py-1.5 text-[10px] font-bold text-[#605e5c] uppercase tracking-wider border-b border-[#edebe9]">
                          Attendance Records
                        </div>
                        <button
                          type="button"
                          onClick={() => openExport('records', 'pdf')}
                          className="w-full px-3 py-2 text-left flex items-center gap-2.5 hover:bg-[#f3f8fd] text-[#323130] transition-colors cursor-pointer"
                        >
                          <FileText className="w-4 h-4 text-[#7f6000]" />
                          <div>
                            <div className="font-semibold">Export as PDF...</div>
                            <div className="text-[10px] text-[#605e5c]">Portrait / Landscape document</div>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => openExport('records', 'csv')}
                          className="w-full px-3 py-2 text-left flex items-center gap-2.5 hover:bg-[#f3f8fd] text-[#323130] transition-colors cursor-pointer"
                        >
                          <FileSpreadsheet className="w-4 h-4 text-[#107c10]" />
                          <div>
                            <div className="font-semibold">Export as Excel (.xlsx)...</div>
                            <div className="text-[10px] text-[#605e5c]">Excel / data spreadsheet</div>
                          </div>
                        </button>
                        <div className="my-1 border-t border-[#edebe9]" />
                        <button
                          type="button"
                          onClick={() => openExport('records', 'pdf')}
                          className="w-full px-3 py-1.5 text-left flex items-center gap-2 hover:bg-[#faf9f8] text-[#0d9488] transition-colors font-medium text-[11px] cursor-pointer"
                        >
                          <Calendar className="w-3.5 h-3.5 text-amber-600" />
                          <span>Custom Date Range / Full Scope...</span>
                        </button>
                      </>
                    )}

                    {tab === 'followups' && (
                      <>
                        <div className="px-3 py-1.5 text-[10px] font-bold text-[#605e5c] uppercase tracking-wider border-b border-[#edebe9]">
                          Absence Follow-ups
                        </div>
                        <button
                          type="button"
                          onClick={() => openExport('followups', 'pdf')}
                          className="w-full px-3 py-2 text-left flex items-center gap-2.5 hover:bg-[#f3f8fd] text-[#323130] transition-colors cursor-pointer"
                        >
                          <FileText className="w-4 h-4 text-[#7f6000]" />
                          <div>
                            <div className="font-semibold">Export as PDF...</div>
                            <div className="text-[10px] text-[#605e5c]">Follow-ups report</div>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => openExport('followups', 'csv')}
                          className="w-full px-3 py-2 text-left flex items-center gap-2.5 hover:bg-[#f3f8fd] text-[#323130] transition-colors cursor-pointer"
                        >
                          <FileSpreadsheet className="w-4 h-4 text-[#107c10]" />
                          <div>
                            <div className="font-semibold">Export as Excel (.xlsx)...</div>
                            <div className="text-[10px] text-[#605e5c]">Excel spreadsheet</div>
                          </div>
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            )}
            {canEdit && <PrimaryButton onClick={() => setEditFor({})} label="+ Record Attendance" />}
          </>
        }
        tabs={
          <TabSwitcher label="Attendance sections" active={tab} onChange={switchTab}
            tabs={[{ id: 'roll', label: 'Daily Roll' }, { id: 'records', label: 'Attendance Records' }, { id: 'followups', label: `Absence Follow-ups (${summary.followUpRequired})` }]} />
        }
        summary={!loading && !error ? (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-2.5 mt-3">
              {cards.map(([label, n, cls]) => (
                <div key={label} className="border border-[#e5e5e5] rounded-xs px-3 py-2">
                  <div className="text-[10px] uppercase tracking-wider text-neutral-500 leading-tight">{label}</div>
                  <div className={`text-xl font-bold ${cls}`}>{n}</div>
                </div>
              ))}
            </div>
            <p className="text-[10px] text-neutral-400 mt-2">
              Absence thresholds: {policy.thresholds.join(' and ')} consecutive recorded days. Counts use recorded attendance dates only, and are for {formatUkDate(today)}.
            </p>
          </>
        ) : null}
        notice={notice ? <div className="mt-3 p-2 bg-amber-50 border border-amber-200 text-amber-900 text-xs rounded-xs">{notice}</div> : null}
        filtersClassName="flex flex-wrap lg:flex-nowrap items-center gap-2"
        filters={
          <>
            <div className="relative flex-[2] min-w-[140px]">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} placeholder="Search Resident, Port Ref, Room..." className={`${filterInputCls} pl-7`} aria-label="Search" />
            </div>
            <SiteFilterSelect value={siteFilter} onChange={v => { setSiteFilter(v); setPage(1); }} />
            {tab !== 'followups' && (
              <select className={filterInputCls} value={room} onChange={e => { setRoom(e.target.value); setPage(1); }} aria-label="Room">
                <option value="all">All Rooms</option>{rooms.map(r => <option key={r} value={r}>Room {r}</option>)}
              </select>
            )}
            {tab === 'roll' && (
              <>
                <div className="inline-flex items-stretch border border-[#e5e5e5] rounded-xs bg-white overflow-hidden shadow-2xs h-7">
                  <button
                    type="button"
                    onClick={() => { setRollDate(todayIso()); setPage(1); }}
                    className={`h-full px-2.5 text-[11px] font-semibold transition-colors cursor-pointer border-r border-[#e5e5e5] whitespace-nowrap flex items-center ${
                      rollDate === todayIso()
                        ? 'bg-[#0d9488] text-white'
                        : 'bg-white hover:bg-neutral-50 text-neutral-700'
                    }`}
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => { setRollDate(addDays(todayIso(), -1)); setPage(1); }}
                    className={`h-full px-2.5 text-[11px] font-semibold transition-colors cursor-pointer border-r border-[#e5e5e5] whitespace-nowrap flex items-center ${
                      rollDate === addDays(todayIso(), -1)
                        ? 'bg-[#0d9488] text-white border-r-[#0d9488]'
                        : 'bg-white hover:bg-neutral-50 text-neutral-700'
                    }`}
                  >
                    Yesterday
                  </button>
                  <div className="flex items-center gap-1.5 px-2 h-full bg-[#fbfbfa]">
                    <span className="text-[10px] text-neutral-400 uppercase font-semibold">Date:</span>
                    <input
                      type="date"
                      value={rollDate}
                      max={todayIso()}
                      onChange={e => { setRollDate(e.target.value || todayIso()); setPage(1); }}
                      className="text-[11px] text-[#242424] bg-transparent outline-none cursor-pointer p-0"
                      aria-label="Roll Date"
                    />
                  </div>
                </div>
                <select className={filterInputCls} value={rollStatus} onChange={e => { setRollStatus(e.target.value as any); setPage(1); }} aria-label="Status">
                  <option value="all">All Statuses</option><option>Present</option><option>Absent</option><option>Not recorded</option>
                </select>
              </>
            )}
            {tab === 'records' && (
              <>
                <select
                  className={filterInputCls}
                  value={datePreset}
                  onChange={e => applyDatePreset(e.target.value as DatePreset)}
                  aria-label="Date range preset"
                  title="Quick date range presets"
                >
                  <option value="30d">Last 30 Days</option>
                  <option value="7d">Last 7 Days</option>
                  <option value="today">Today</option>
                  <option value="yesterday">Yesterday</option>
                  <option value="month">This Month</option>
                  <option value="90d">Quarter (90 Days)</option>
                  <option value="ytd">Year to Date (YTD)</option>
                  <option value="all">All Historic Records</option>
                  <option value="custom">Custom Date Range</option>
                </select>
                <div className="inline-flex items-center gap-1.5 px-2 border border-[#e5e5e5] rounded-xs bg-[#fbfbfa] h-7 text-[11px]">
                  <span className="text-neutral-400 text-[10px] uppercase font-semibold">From:</span>
                  <input
                    type="date"
                    value={recFrom}
                    onChange={e => { setRecFrom(e.target.value); setDatePreset('custom'); setPage(1); }}
                    className="bg-transparent text-[11px] text-[#242424] outline-none cursor-pointer p-0"
                    aria-label="From Date"
                  />
                  <span className="text-neutral-300">—</span>
                  <span className="text-neutral-400 text-[10px] uppercase font-semibold">To:</span>
                  <input
                    type="date"
                    value={recTo}
                    onChange={e => { setRecTo(e.target.value); setDatePreset('custom'); setPage(1); }}
                    className="bg-transparent text-[11px] text-[#242424] outline-none cursor-pointer p-0"
                    aria-label="To Date"
                  />
                </div>
                <select className={filterInputCls} value={recStatus} onChange={e => { setRecStatus(e.target.value); setPage(1); }} aria-label="Attendance status">
                  <option value="all">All Statuses</option><option>Present</option><option>Absent</option>
                </select>
              </>
            )}
            {tab === 'followups' && (
              <select className={filterInputCls} value={fuShow} onChange={e => { setFuShow(e.target.value as any); setPage(1); }} aria-label="Show">
                <option value="open">Open and in progress</option><option value="all">All, including resolved</option>
              </select>
            )}
            <ResetFiltersButton onClick={resetFilters} active={filtersActive} />
          </>
        }
      />

      <TablePanel totalItems={total} page={page} pageSize={pageSize} onPage={setPage} onPageSize={s => { setPageSize(s); setPage(1); }} error={error} onRetry={load} errorTitle="Could not load attendance">
        {tab === 'roll' && (
          <table className="w-full text-left text-xs border-collapse min-w-[900px]">
            <thead><tr className={theadRowCls}>
              {rollSchema.visibleColumns.map(col => <th key={String(col.key)} className="p-2.5">{col.key === 'status' ? `${col.label} for ${formatUkDate(rollDate)}` : col.label}</th>)}
              {canEdit && <th className="p-2.5 text-right sticky right-0 bg-[#faf9f8] shadow-[-2px_0_4px_rgba(0,0,0,0.04)]">Record</th>}
            </tr></thead>
            <tbody className={tbodyCls}>
              {loading ? <SkeletonRows cols={rollSchema.visibleColumns.length + (canEdit ? 1 : 0)} /> : rollRows.length === 0 ? (
                <EmptyRow colSpan={rollSchema.visibleColumns.length + 1} icon={<CalendarCheck className="w-8 h-8" />} title="No Service Users to show" hint="Change the site or filters to see residents." />
              ) : rollRows.slice(from, from + pageSize).map(d => {
                const rec = forDay.get(d.su.id);
                const phase = rowPhase[d.su.id];
                return (
                  <tr key={d.su.id} className="hover:bg-[#f3f8fd] transition-colors">
                    {rollSchema.visibleColumns.map(col => <React.Fragment key={String(col.key)}>{rollCell(String(col.key), d, rec)}</React.Fragment>)}
                    {canEdit && (
                      <td className={actionsTdCls}>
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          <button type="button" aria-pressed={rec?.attendanceStatus === 'Present'} onClick={() => mark(d.su.id, 'Present')} className={`px-2.5 py-1 rounded-xs border font-semibold cursor-pointer ${rec?.attendanceStatus === 'Present' ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white text-emerald-700 border-emerald-300 hover:bg-emerald-50'}`}>Present</button>
                          <button type="button" aria-pressed={rec?.attendanceStatus === 'Absent'} onClick={() => mark(d.su.id, 'Absent')} className={`px-2.5 py-1 rounded-xs border font-semibold cursor-pointer ${rec?.attendanceStatus === 'Absent' ? 'bg-red-600 text-white border-red-600' : 'bg-white text-red-700 border-red-300 hover:bg-red-50'}`}>Absent</button>
                          {rec && !phase && (
                            lastMark[d.su.id]?.date === rollDate
                              ? <button type="button" onClick={() => undoMark(d.su.id)} title="Put this day back as it was before your last change" className="px-2.5 py-1 rounded-xs border border-[#8a8886] bg-white text-[#323130] font-semibold hover:bg-[#edebe9] cursor-pointer">Undo</button>
                              : <button type="button" onClick={() => clearMark(rec, `${d.su.firstName} ${d.su.lastName}`)} title="Remove this mark so the day shows Not recorded" className="px-2.5 py-1 rounded-xs border border-[#8a8886] bg-white text-[#323130] font-semibold hover:bg-[#edebe9] cursor-pointer">Clear</button>
                          )}
                          <span role="status" aria-live="polite" className="min-w-[4.5rem] text-left text-[11px]">
                            {phase?.phase === 'saving' && <span className="text-[#605e5c]">Saving…</span>}
                            {phase?.phase === 'saved' && <span className="font-semibold text-emerald-700">Saved</span>}
                            {phase?.phase === 'error' && (
                              <span className="text-[#a4262c]" title={phase.message}>Not saved <button type="button" onClick={() => retryMark(d.su.id)} className="font-semibold underline cursor-pointer">Retry</button></span>
                            )}
                          </span>
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {tab === 'records' && (
          <table className="w-full text-left text-xs border-collapse min-w-[900px]">
            <thead><tr className={theadRowCls}>
              {visibleColumns.map(col => <SortableTh key={String(col.key)} label={col.label} active={sortKey === col.key} asc={sortAsc} onSort={() => sortBy(String(col.key))} />)}
              <ActionsTh />
            </tr></thead>
            <tbody className={tbodyCls}>
              {loading ? <SkeletonRows cols={visibleColumns.length + 1} /> : recRows.length === 0 ? (
                <EmptyRow colSpan={visibleColumns.length + 1} icon={<CalendarCheck className="w-8 h-8" />} title="No attendance records found" hint="Use the Daily Roll or '+ Record Attendance' to record attendance." />
              ) : recRows.slice(from, from + pageSize).map(x => (
                <tr key={x.r.id} className="hover:bg-[#f3f8fd] transition-colors">
                  {visibleColumns.map(col => <td key={String(col.key)} className={tdCls}>{recCell(String(col.key), x)}</td>)}
                  <td className={actionsTdCls}>
                    <div className="flex items-center justify-end gap-1.5">
                      <button type="button" title="Attendance history" onClick={() => setHistoryFor(x.r.suId)} className="p-1 hover:bg-[#edebe9] text-[#605e5c] hover:text-[#242424] rounded-xs transition-colors cursor-pointer"><History className="w-3.5 h-3.5" /></button>
                      {canEdit && <button type="button" title="Edit" onClick={() => setEditFor({ suId: x.r.suId, date: x.r.attendanceDate })} className="p-1 hover:bg-[#f0fdfa] text-[#0d9488] rounded-xs transition-colors cursor-pointer"><Pencil className="w-3.5 h-3.5" /></button>}
                      {canDeleteRecord() && <button type="button" title="Delete" onClick={() => confirmDelete(x.r, `${x.d.su.firstName} ${x.d.su.lastName}`)} className="p-1 hover:bg-[#fdf3f4] text-[#a4262c] rounded-xs transition-colors cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {tab === 'followups' && (
          <table className="w-full text-left text-xs border-collapse min-w-[1000px]">
            <thead><tr className={theadRowCls}>
              {fuSchema.visibleColumns.map(col => <th key={String(col.key)} className="p-2.5">{col.label}</th>)}
              <ActionsTh />
            </tr></thead>
            <tbody className={tbodyCls}>
              {loading ? <SkeletonRows cols={fuSchema.visibleColumns.length + 1} /> : fuRows.length === 0 ? (
                <EmptyRow colSpan={fuSchema.visibleColumns.length + 1} icon={<CalendarCheck className="w-8 h-8" />} title="No absence follow-ups" hint="A follow-up opens automatically when a resident's recorded absence reaches a threshold." />
              ) : fuRows.slice(from, from + pageSize).map(f => {
                const d = byId.get(f.suId)!;
                const overdue = f.status !== 'Resolved' && f.dueDate && String(f.dueDate).slice(0, 10) < today;
                return (
                  <tr key={f.id} className={overdue ? 'bg-red-50/60' : 'hover:bg-[#f3f8fd] transition-colors'}>
                    {fuSchema.visibleColumns.map(col => <React.Fragment key={String(col.key)}>{fuCell(String(col.key), f, d, !!overdue)}</React.Fragment>)}
                    <td className={actionsTdCls}>
                      <div className="flex items-center justify-end gap-1.5">
                        <button type="button" title="Open follow-up" onClick={() => setFollowUpFor(f)} className="p-1 hover:bg-[#f0fdfa] text-[#0d9488] rounded-xs transition-colors cursor-pointer"><Eye className="w-3.5 h-3.5" /></button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </TablePanel>

      {editFor && (
        <AttendanceForm directory={directory} records={records} initial={editFor} user={currentUserName} canSeeNotes={canSeeNotes}
          onClose={() => setEditFor(null)} onSaved={saved => { setEditFor(null); if (saved) { setRecords(prev => upsertRecord(prev, saved)); announce(saved.suId); void ensureFollowUpsFor(saved.suId); } }} />
      )}
      {historyFor && byId.get(historyFor) && (
        <HistoryDialog row={byId.get(historyFor)!} records={records.filter(r => r.suId === historyFor)} entries={entries} canSeeNotes={canSeeNotes} onClose={() => setHistoryFor(null)} />
      )}
      {followUpFor && (
        <FollowUpDialog followUp={followUpFor} row={byId.get(followUpFor.suId)} user={currentUserName} canEdit={canEdit}
          onClose={() => setFollowUpFor(null)} onSaved={() => { setFollowUpFor(null); load(); }} />
      )}

      <ExportModal
        isOpen={exportModal.open}
        onClose={() => setExportModal(prev => ({ ...prev, open: false }))}
        title={
          exportModal.mode === 'roll'
            ? `Export Daily Attendance Roll (${formatUkDate(rollDate)})`
            : exportModal.mode === 'records'
              ? 'Export SU Attendance Records'
              : 'Export Absence Follow-ups Registry'
        }
        moduleName={
          exportModal.mode === 'roll'
            ? 'SU Daily Roll'
            : exportModal.mode === 'records'
              ? 'SU Attendance'
              : 'Absence Follow-ups'
        }
        defaultFormat={exportModal.defaultFormat}
        defaultOrientation="landscape"
        totalRecordCount={
          exportModal.mode === 'roll'
            ? directory.length
            : exportModal.mode === 'records'
              ? allRecRows.length
              : allFuRows.length
        }
        filteredRecordCount={
          exportModal.mode === 'roll'
            ? rollRows.length
            : exportModal.mode === 'records'
              ? recRows.length
              : fuRows.length
        }
        dateRangeRecordCount={
          exportModal.mode === 'records'
            ? (s, e) => allRecRows.filter(x => { const d = x.r.attendanceDate; return (!s || d >= s) && (!e || d <= e); }).length
            : exportModal.mode === 'followups'
              ? (s, e) => allFuRows.filter(f => { const d = String(f.absenceStartDate).slice(0, 10); return (!s || d >= s) && (!e || d <= e); }).length
              : undefined
        }
        availableColumns={toColumnOptions(
          exportModal.mode === 'roll'
            ? rollExportCols
            : exportModal.mode === 'records'
              ? recExportCols
              : fuExportCols
        )}
        getPreviewData={getExportPreviewData}
        onExport={handlePerformExport}
      />

      <TableSchemaEditorModal<any>
        isOpen={isSchemaOpen}
        onClose={() => setIsSchemaOpen(false)}
        moduleTitle={tab === 'roll' ? 'SU Attendance Daily Roll' : tab === 'followups' ? 'SU Absence Follow-ups' : 'SU Attendance Records'}
        columns={tab === 'roll' ? rollSchema.columns : tab === 'followups' ? fuSchema.columns : columns}
        onSaveColumns={tab === 'roll' ? rollSchema.saveColumns : tab === 'followups' ? fuSchema.saveColumns : saveColumns}
        onResetToDefault={tab === 'roll' ? rollSchema.resetToDefault : tab === 'followups' ? fuSchema.resetToDefault : resetToDefault}
        currentUserRole={currentUserRole}
      />
      <SuReportModal isOpen={suReportOpen} onClose={() => setSuReportOpen(false)} moduleName="SU Attendance" records={records} dateKey="attendanceDate" />
    </div>
  );
};

/* ------------------------------------------------------------------------------------------------ Dialogs */
const Modal: React.FC<{ title: string; subtitle?: string; onClose: () => void; children: React.ReactNode; wide?: boolean }> = ({ title, subtitle, onClose, children, wide }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" role="dialog" aria-modal="true" aria-label={title}>
    <div className={`bg-white rounded-xs border border-[#e5e5e5] shadow-2xl w-full ${wide ? 'max-w-3xl' : 'max-w-lg'} max-h-[90vh] flex flex-col overflow-hidden`}>
      <div className="px-5 py-3.5 border-b border-[#e5e5e5] bg-[#faf9f8] flex items-center justify-between">
        <div><h3 className="font-bold text-sm text-[#242424]">{title}</h3></div>
        <button type="button" onClick={onClose} aria-label="Close" className="p-1.5 text-neutral-400 hover:text-neutral-700 cursor-pointer"><X className="w-4 h-4" /></button>
      </div>
      <div className="p-5 space-y-3.5 overflow-y-auto text-xs">{children}</div>
    </div>
  </div>
);

const AttendanceForm: React.FC<{
  directory: SuDirectoryRow[]; records: AttendanceRecord[]; initial: { suId?: string; date?: string }; user: string; canSeeNotes: boolean;
  onClose: () => void; onSaved: (saved: AttendanceRecord | null) => void;
}> = ({ directory, records, initial, user, canSeeNotes, onClose, onSaved }) => {
  const [suId, setSuId] = useState(initial.suId || '');
  const [date, setDate] = useState(initial.date || todayIso());
  const [status, setStatus] = useState<'Present' | 'Absent' | ''>('');
  const [notes, setNotes] = useState('');
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const selected = directory.find(d => d.su.id === suId);
  const existing = records.find(r => r.suId === suId && r.attendanceDate === date);

  // Picking another resident or date loads that day's existing record (or clears the form): nothing carries over
  // A day that already has a record loads it; otherwise what was typed so far is kept (the form is open from the start)
  const hadRecord = React.useRef(false);
  useEffect(() => {
    setError('');
    if (existing) { setStatus(existing.attendanceStatus); setNotes(existing.additionalNotes || ''); hadRecord.current = true; }
    else if (hadRecord.current) { setStatus(''); setNotes(''); hadRecord.current = false; }
  }, [suId, date, existing?.id, existing?.attendanceStatus, existing?.additionalNotes]);

  const matches = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (q ? directory.filter(d => `${d.su.firstName} ${d.su.lastName} ${d.su.suReference} ${d.su.externalReference || ''}`.toLowerCase().includes(q)) : directory).slice(0, 200);
  }, [directory, search]);

  const save = async () => {
    setError('');
    if (!suId) { setError('Choose a Service User.'); return; }
    if (!status) { setError('Choose Present or Absent.'); return; }
    setSaving(true);
    const res = await suTrackerService.saveAttendance({ suId, date, status, notes }, user, existing || null);
    setSaving(false);
    if (!res.success) setError(res.error || 'Could not save.'); else onSaved(res.data);
  };

  return (
    <Modal title={existing ? 'Edit Attendance' : 'Record Attendance'} subtitle="One record per resident per day. Saving the same day again updates it." onClose={onClose}>
      {error && <div className="p-2.5 bg-red-50 border border-red-200 text-red-700 rounded-xs" role="alert">{error}</div>}
      {!initial.suId && (
        <div>
          <label className="block text-neutral-600 font-medium mb-1">Service User <span className="text-red-500">*</span></label>
          <select className={inputCls} value={suId} onChange={e => setSuId(e.target.value)}>
            <option value="">Select Service User...</option>
            {matches.map(d => <option key={d.su.id} value={d.su.id}>{d.su.firstName} {d.su.lastName} - {d.su.externalReference || d.su.suReference}{d.roomNo ? ` - Room ${d.roomNo}` : ''}</option>)}
          </select>
        </div>
      )}
      <div>
          <div className="flex items-center gap-1.5 text-[10px] font-semibold text-neutral-500 uppercase tracking-wider mb-1.5"><Lock className="w-3 h-3" /> From the Service User profile</div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div><label className="block text-neutral-600 mb-1">Port reference</label><div className={lockedCls}>{selected?.su.externalReference || selected?.su.suReference}</div></div>
            <div><label className="block text-neutral-600 mb-1">Name</label><div className={lockedCls}>{selected?.su.firstName} {selected?.su.lastName}</div></div>
            <div><label className="block text-neutral-600 mb-1">DOB</label><div className={lockedCls}>{formatUkDate(selected?.su.dateOfBirth) || '—'}</div></div>
            <div><label className="block text-neutral-600 mb-1">Room No</label><div className={lockedCls}>{selected?.roomNo || 'Not placed'}</div></div>
          </div>
        </div>
      <div className="grid grid-cols-2 gap-3">
        <div><label className="block text-neutral-600 mb-1">Date <span className="text-red-500">*</span></label><input type="date" className={inputCls} value={date} max={todayIso()} onChange={e => setDate(e.target.value)} /></div>
        <div><label className="block text-neutral-600 mb-1">Attendance <span className="text-red-500">*</span></label>
          <select className={inputCls} value={status} onChange={e => setStatus(e.target.value as any)}><option value="">-- Select --</option><option>Present</option><option>Absent</option></select>
          {!existing && suId && <p className="text-[10px] text-neutral-500 mt-1">Not recorded yet for this date.</p>}
        </div>
      </div>
      <div><label className="block text-neutral-600 mb-1">Additional notes</label>
        {canSeeNotes ? <textarea className={inputCls} rows={3} value={notes} onChange={e => setNotes(e.target.value)} /> : <div className={lockedCls}>Restricted</div>}
      </div>
      <AuditAccountability userName={user} createdBy={existing?.recordedBy} updatedBy={existing?.updatedBy} updatedAt={existing?.updatedAt} />
      <div className="flex justify-end gap-2 pt-2 border-t border-[#e5e5e5]">
        <button type="button" onClick={onClose} className="px-3.5 py-1.5 border border-[#e5e5e5] rounded-xs text-neutral-700 hover:bg-neutral-100 cursor-pointer">Cancel</button>
        <button type="button" onClick={save} disabled={saving} className="px-4 py-1.5 bg-[#0d9488] hover:bg-teal-700 text-white rounded-xs font-semibold disabled:opacity-50 cursor-pointer">{saving ? 'Saving...' : 'Save'}</button>
      </div>
    </Modal>
  );
};

const HistoryDialog: React.FC<{ row: SuDirectoryRow; records: AttendanceRecord[]; entries: AttendanceEntry[]; canSeeNotes: boolean; onClose: () => void }> = ({ row, records, entries, canSeeNotes, onClose }) => {
  const episode = currentAbsenceEpisode(row.su.id, entries, todayIso(), policy);
  const sorted = [...records].sort((a, b) => b.attendanceDate.localeCompare(a.attendanceDate));
  return (
    <Modal title={`Attendance history - ${row.su.firstName} ${row.su.lastName}`} subtitle={`${row.su.externalReference || row.su.suReference} · ${row.roomNo ? `Room ${row.roomNo}` : 'Not placed'}`} onClose={onClose} wide>
      <div className={`p-3 rounded-xs border ${episode ? 'bg-amber-50 border-amber-200' : 'bg-neutral-50 border-[#e5e5e5]'}`}>
        {episode ? (
          <>
            <b>{episode.days}</b> consecutive recorded absent day{episode.days === 1 ? '' : 's'} since <b>{formatUkDate(episode.startDate)}</b>
            {episode.thresholdsReached.length > 0 && <>, threshold reached: <b>{episode.thresholdsReached.join(', ')} days</b></>}
            {episode.nextThreshold && <> (next: {episode.nextThreshold} days)</>}
            {!episode.isCurrent && <div className="text-[11px] text-neutral-600 mt-1">Days after {formatUkDate(episode.endDate)} are not recorded, so the run is not confirmed beyond that date.</div>}
          </>
        ) : 'No current run of recorded absences.'}
        {episode?.lastPresentDate && <div className="text-[11px] text-neutral-600 mt-1">Last recorded present: {formatUkDate(episode.lastPresentDate)}</div>}
      </div>
      <table className="w-full text-left border-collapse">
        <thead><tr className="bg-[#faf9f8] border-b border-[#e5e5e5] text-neutral-600 font-semibold"><th className="py-2 px-3">Date</th><th className="py-2 px-3">Attendance</th><th className="py-2 px-3">Notes</th><th className="py-2 px-3">Recorded by</th></tr></thead>
        <tbody className="divide-y divide-[#f0f0f0]">
          {sorted.length === 0 ? <tr><td colSpan={4} className="py-6 text-center text-neutral-500">No attendance recorded.</td></tr> : sorted.map(r => (
            <tr key={r.id}><td className="py-2 px-3 font-mono text-[11px]">{formatUkDate(r.attendanceDate)}</td>
              <td className="py-2 px-3"><span className={`inline-block px-2 py-0.5 rounded border font-semibold ${statusBadge(r.attendanceStatus)}`}>{r.attendanceStatus}</span></td>
              <td className="py-2 px-3">{canSeeNotes ? r.additionalNotes : <span className="text-neutral-400 italic">Restricted</span>}</td>
              <td className="py-2 px-3 text-neutral-500">{r.updatedBy || r.recordedBy}</td></tr>
          ))}
        </tbody>
      </table>
    </Modal>
  );
};

const FollowUpDialog: React.FC<{ followUp: AbsenceFollowUp; row?: SuDirectoryRow; user: string; canEdit: boolean; onClose: () => void; onSaved: () => void }> = ({ followUp, row, user, canEdit, onClose, onSaved }) => {
  const [status, setStatus] = useState(followUp.status);
  const [assignedTo, setAssignedTo] = useState(followUp.assignedTo || '');
  const [dueDate, setDueDate] = useState(String(followUp.dueDate || '').slice(0, 10));
  const [action, setAction] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const save = async () => {
    setError('');
    if (status === 'Resolved' && !action.trim() && !followUp.followUpNotes && (followUp.actionHistory || []).filter(h => h.by !== 'System').length === 0) {
      setError('Record the action taken before resolving this follow-up.'); return;
    }
    setSaving(true);
    const res = await suTrackerService.updateFollowUp(followUp, { status, assignedTo, dueDate: dueDate || undefined, action }, user);
    setSaving(false);
    if (!res.success) setError(res.error || 'Could not save.'); else onSaved();
  };
  return (
    <Modal title={`Absence follow-up - ${row ? `${row.su.firstName} ${row.su.lastName}` : followUp.suId}`} subtitle={`${followUp.thresholdDays}-day threshold · absent since ${formatUkDate(String(followUp.absenceStartDate).slice(0, 10))}`} onClose={onClose} wide>
      {error && <div className="p-2.5 bg-red-50 border border-red-200 text-red-700 rounded-xs" role="alert">{error}</div>}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div><label className="block text-neutral-600 mb-1">Status</label><select className={inputCls} value={status} disabled={!canEdit} onChange={e => setStatus(e.target.value as any)}><option>Open</option><option>In Progress</option><option>Resolved</option></select></div>
        <div><label className="block text-neutral-600 mb-1">Responsible staff member</label><input className={inputCls} value={assignedTo} disabled={!canEdit} onChange={e => setAssignedTo(e.target.value)} /></div>
        <div><label className="block text-neutral-600 mb-1">Follow-up due</label><input type="date" className={inputCls} value={dueDate} disabled={!canEdit} onChange={e => setDueDate(e.target.value)} /></div>
      </div>
      {canEdit && <div><label className="block text-neutral-600 mb-1">Action taken / note</label><textarea className={inputCls} rows={3} value={action} onChange={e => setAction(e.target.value)} placeholder="What was done (calls, visits, referrals, contacts)..." /></div>}
      <div>
        <div className="text-[10px] font-semibold text-neutral-500 uppercase tracking-wider mb-1.5">Activity</div>
        <ul className="border border-[#e5e5e5] rounded-xs divide-y divide-[#f0f0f0] max-h-48 overflow-y-auto">
          {[...(followUp.actionHistory || [])].reverse().map((h, i) => (
            <li key={i} className="px-3 py-1.5"><div className="text-neutral-800">{h.action}</div><div className="text-[10px] text-neutral-500">{h.by} · {new Date(h.at).toLocaleString('en-GB')}</div></li>
          ))}
        </ul>
        {followUp.resolvedAt && <p className="text-[11px] text-neutral-500 mt-1">Resolved {new Date(followUp.resolvedAt).toLocaleString('en-GB')}</p>}
      </div>
      <AuditAccountability userName={user} createdBy={followUp.createdBy} updatedBy={followUp.updatedBy} updatedAt={followUp.updatedAt} />
      <div className="flex justify-end gap-2 pt-2 border-t border-[#e5e5e5]">
        <button type="button" onClick={onClose} className="px-3.5 py-1.5 border border-[#e5e5e5] rounded-xs text-neutral-700 hover:bg-neutral-100 cursor-pointer">{canEdit ? 'Cancel' : 'Close'}</button>
        {canEdit && <button type="button" onClick={save} disabled={saving} className="px-4 py-1.5 bg-[#0d9488] hover:bg-teal-700 text-white rounded-xs font-semibold disabled:opacity-50 cursor-pointer">{saving ? 'Saving...' : 'Save'}</button>}
      </div>
    </Modal>
  );
};
