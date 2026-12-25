import React, { useEffect, useMemo, useState } from 'react';
import { IconDownload as Download, IconX as X, IconChevronDown as ChevronDown, IconChevronRight as ChevronRight } from '@tabler/icons-react';
import { useApp } from '../../context/AppContext';
import { apiService } from '../../services/apiService';
import { suTrackerService } from '../../services/suTrackerService';
import { suEnhancementsService } from '../../services/suEnhancementsService';
import { reportHistoryService } from '../../services/reportHistoryService';
import { SITE_REGISTER_BY_KEY, SU_PROFILE_GROUPS } from '../../config/siteRegisters';
import { recordsConcerningSu } from '../../utils/suRecordMatch';
import { canEditSuTrackers, canViewNhsNumber } from '../../utils/suTrackerAccess';
import { maskNhsNumber } from '../../utils/nhsNumber';
import { isChildByDob } from '../../utils/suEnhancementsLogic';
import { buildExportTables, sectionColumns, type ExportSection } from '../../utils/suExport';
import { downloadSuPdf, downloadSuXlsx } from '../../utils/suExportFiles';
import type { ServiceUserMaster } from '../../types/masterData';

interface Props {
  serviceUser: ServiceUserMaster;
  /** Sections already loaded by the profile page. */
  loaded: ExportSection[];
  /** Ticked when the window opens; left out = everything. */
  initialSectionIds?: string[];
  onClose: () => void;
}

/** Section order in the window and in the file: the same as the profile tabs. */
const ORDER = [
  'profile', 'details', 'onboarding', 'accommodation', 'household', 'family', 'support', 'welfare', 'welfareRfa', 'welfareMh',
  'incidents', 'challenging', 'referrals', 'peep', 'gpRegistration', 'gp', 'documents', 'attendance', 'foodIntake', 'education',
  'roomChecks', 'foodSurveys', 'transport', 'oyster', 'reports', 'registers', 'activity'
];
const rank = (id: string) => {
  const i = ORDER.indexOf(id.split(':')[0]);
  return i === -1 ? ORDER.length : i;
};

/** Sections that only load when their tab is opened are fetched here, so an export never depends on what was viewed. */
function useRemainingSections(su: ServiceUserMaster) {
  const { canAccessPage, canPageAction, currentUserRole } = useApp();
  const [state, setState] = useState<{ loading: boolean; sections: ExportSection[]; failed: string[] }>({ loading: true, sections: [], failed: [] });

  useEffect(() => {
    let live = true;
    const sections: ExportSection[] = [];
    const failed: string[] = [];
    const add = async (id: string, title: string, dateKey: string, load: () => Promise<any>, pick: (rows: any[]) => any[] = r => r) => {
      try {
        const res = await load();
        if (res && (res.success === false || res.ok === false)) { if (!res.tableMissing) failed.push(title); return; }
        const rows = Array.isArray(res) ? res : res?.data || [];
        sections.push({ id, title, kind: 'records', dateKey, records: pick(rows) });
      } catch {
        failed.push(title);
      }
    };

    const jobs: Promise<void>[] = [
      add('reports', 'Reports History', 'generatedAt', () => reportHistoryService.fetchSUReports(su.id, { includeArchived: true })),
      add('peep', 'PEEP', 'reviewDate', () => suTrackerService.listPeepPlans(), r => r.filter(p => p.suId === su.id)),
      add('family', 'Linked Family Members', '', () => suEnhancementsService.listFamilyMembers({ suId: su.id })),
      add('oyster', 'Oyster Card Transactions', 'createdAt', () => suEnhancementsService.listOysterTransactions({ suId: su.id })),
    ];
    if (canAccessPage('suAttendance')) jobs.push(add('attendance', 'Attendance', 'attendanceDate', () => suTrackerService.listAttendance({ suId: su.id })));
    if (canAccessPage('food') && canEditSuTrackers(currentUserRole)) jobs.push(add('foodIntake', 'Food Intake', 'mealDate', () => suEnhancementsService.listMealsForSu(su.id, 20000)));
    if (isChildByDob(su.dateOfBirth)) jobs.push(add('education', 'Education', 'startDate', () => suEnhancementsService.listEducation(su.id)));
    if (canAccessPage('compliance')) {
      for (const key of SU_PROFILE_GROUPS.flatMap(g => g.registers)) {
        const reg = SITE_REGISTER_BY_KEY[key];
        if (!reg || !canPageAction(reg.hostPage, 'view')) continue;
        jobs.push(add(`registers:${key}`, /meeting/i.test(reg.title) ? reg.title : `Visit - ${reg.title}`, reg.dateKey, () => apiService.fetchEntityRecordsFresh<any>(reg.key as any), r => recordsConcerningSu(r, su)));
      }
    }

    Promise.all(jobs).then(() => { if (live) setState({ loading: false, sections, failed }); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [su.id]);

  return state;
}

export const SUExportModal: React.FC<Props> = ({ serviceUser, loaded, initialSectionIds, onClose }) => {
  const { currentUserName, currentUserRole } = useApp();
  const rest = useRemainingSections(serviceUser);
  const [off, setOff] = useState<Set<string>>(new Set());
  const [seeded, setSeeded] = useState(false);
  const [fields, setFields] = useState<Record<string, string[]>>({});
  const [open, setOpen] = useState('');
  const [period, setPeriod] = useState<'all' | 'range'>('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [format, setFormat] = useState<'xlsx' | 'pdf'>('xlsx');
  const [error, setError] = useState('');

  const sections = useMemo(() => {
    const showNhs = canViewNhsNumber(currentUserRole);
    const safe = (s: ExportSection): ExportSection => (s.kind !== 'records' || showNhs ? s : {
      ...s, records: s.records.map(r => (r?.nhsNumber ? { ...r, nhsNumber: maskNhsNumber(r.nhsNumber) } : r))
    });
    return [...loaded, ...rest.sections].map(safe).sort((a, b) => rank(a.id) - rank(b.id) || a.title.localeCompare(b.title));
  }, [loaded, rest.sections, currentUserRole]);

  // "Export this section" opens with only that section ticked, once everything has arrived
  useEffect(() => {
    if (seeded || rest.loading) return;
    setSeeded(true);
    if (initialSectionIds) setOff(new Set(sections.filter(s => !initialSectionIds.includes(s.id.split(':')[0])).map(s => s.id)));
  }, [rest.loading, seeded, sections, initialSectionIds]);

  const count = (s: ExportSection) => (s.kind === 'fields' ? s.items.length : s.records.length);
  const chosen = sections.filter(s => !off.has(s.id));
  const badRange = period === 'range' && (!from && !to || Boolean(from && to && from > to));

  const toggle = (id: string) => setOff(prev => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  const toggleField = (s: ExportSection, id: string) => setFields(prev => {
    const current = prev[s.id] || sectionColumns(s).map(c => c.id);
    return { ...prev, [s.id]: current.includes(id) ? current.filter(x => x !== id) : [...current, id] };
  });

  const run = () => {
    setError('');
    const tables = buildExportTables(sections, {
      sectionIds: chosen.map(s => s.id), fields,
      range: period === 'range' ? { from: from || undefined, to: to || undefined } : undefined
    }).filter(t => t.headers.length);
    if (!tables.length) { setError('Choose at least one section with at least one field.'); return; }
    const reference = serviceUser.externalReference || serviceUser.suReference;
    const heading = {
      name: `${serviceUser.firstName} ${serviceUser.lastName}`.trim(),
      reference,
      period: period === 'all' ? 'All records' : `${from || 'start'} to ${to || 'today'}`,
      generatedBy: currentUserName || 'Staff'
    };
    try {
      (format === 'pdf' ? downloadSuPdf : downloadSuXlsx)(tables, heading);
      apiService.recordAuditTrail({
        action: 'EXPORT', entityType: 'service_users', entityId: serviceUser.id,
        details: `Exported ${reference} as ${format.toUpperCase()} (${heading.period}): ${tables.map(t => t.title).join(', ')}`
      }).catch(() => undefined);
      onClose();
    } catch (e: any) {
      setError(`The export failed: ${e?.message || e}`);
    }
  };

  const link = 'text-[11px] font-semibold text-[#0f766e] hover:underline cursor-pointer';

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Export Service User records">
      <div className="bg-white rounded-xs shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col text-xs">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#e5e5e5]">
          <h3 className="font-bold text-sm text-[#242424]">Export records — {serviceUser.firstName} {serviceUser.lastName}</h3>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1 text-neutral-500 hover:text-neutral-900 cursor-pointer"><X className="w-4 h-4" /></button>
        </div>

        <div className="px-4 py-3 space-y-3 overflow-y-auto">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-bold text-neutral-700 w-14">Period</span>
            <label className="flex items-center gap-1.5 cursor-pointer"><input type="radio" checked={period === 'all'} onChange={() => setPeriod('all')} /> All records</label>
            <label className="flex items-center gap-1.5 cursor-pointer"><input type="radio" checked={period === 'range'} onChange={() => setPeriod('range')} /> Date range</label>
            {period === 'range' && (
              <span className="flex items-center gap-1.5">
                <input type="date" aria-label="From date" value={from} onChange={e => setFrom(e.target.value)} className="border border-[#d1d1d1] rounded-xs px-2 py-1" />
                <span className="text-neutral-400">to</span>
                <input type="date" aria-label="To date" value={to} onChange={e => setTo(e.target.value)} className="border border-[#d1d1d1] rounded-xs px-2 py-1" />
              </span>
            )}
          </div>
          {period === 'range' && <p className="text-[11px] text-neutral-500">Profile details are always included. Dated records without a date are left out and counted on the summary.</p>}

          <div className="flex flex-wrap items-center gap-3">
            <span className="font-bold text-neutral-700 w-14">Format</span>
            <label className="flex items-center gap-1.5 cursor-pointer"><input type="radio" checked={format === 'xlsx'} onChange={() => setFormat('xlsx')} /> Excel (.xlsx)</label>
            <label className="flex items-center gap-1.5 cursor-pointer"><input type="radio" checked={format === 'pdf'} onChange={() => setFormat('pdf')} /> PDF</label>
          </div>

          <div className="flex items-center justify-between border-t border-[#f1f5f9] pt-3">
            <span className="font-bold text-neutral-700">Sections ({chosen.length} of {sections.length})</span>
            <span className="flex gap-3">
              <button type="button" className={link} onClick={() => setOff(new Set())}>Select all</button>
              <button type="button" className={link} onClick={() => setOff(new Set(sections.map(s => s.id)))}>Clear</button>
            </span>
          </div>

          {rest.loading && <p className="text-neutral-400">Loading the remaining sections…</p>}
          {rest.failed.length > 0 && (
            <p className="text-rose-700 bg-rose-50 border border-rose-200 rounded-xs p-2">Could not load: {rest.failed.join(', ')}. The export will not include them.</p>
          )}

          <div className="border border-neutral-200 rounded-xs divide-y divide-neutral-100">
            {sections.map(s => {
              const columns = open === s.id ? sectionColumns(s) : [];
              const picked = fields[s.id];
              return (
                <div key={s.id}>
                  <div className="flex items-center justify-between px-2.5 py-1.5">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={!off.has(s.id)} onChange={() => toggle(s.id)} />
                      <span className="font-semibold text-neutral-800">{s.title}</span>
                      <span className="text-neutral-400">{count(s)} {s.kind === 'fields' ? 'fields' : count(s) === 1 ? 'record' : 'records'}</span>
                    </label>
                    {count(s) > 0 && (
                      <button type="button" className={`${link} flex items-center gap-0.5`} aria-expanded={open === s.id} onClick={() => setOpen(open === s.id ? '' : s.id)}>
                        {open === s.id ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                        {picked ? `${picked.length} fields chosen` : 'Choose fields'}
                      </button>
                    )}
                  </div>
                  {open === s.id && (
                    <div className="px-8 pb-2 space-y-1.5">
                      <span className="flex gap-3">
                        <button type="button" className={link} onClick={() => setFields(p => ({ ...p, [s.id]: columns.map(c => c.id) }))}>All fields</button>
                        <button type="button" className={link} onClick={() => setFields(p => ({ ...p, [s.id]: [] }))}>None</button>
                      </span>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-1">
                        {columns.map(c => (
                          <label key={c.id} className="flex items-center gap-1.5 cursor-pointer text-neutral-600">
                            <input type="checkbox" checked={!picked || picked.includes(c.id)} onChange={() => toggleField(s, c.id)} />
                            <span className="truncate" title={c.label}>{c.label}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <p className="text-[11px] text-neutral-500">This file holds sensitive personal data. Group records (such as transport) can name other residents, so check it before sharing.</p>
          {error && <p className="text-rose-700">{error}</p>}
        </div>

        <div className="flex justify-end gap-2 px-4 py-3 border-t border-[#e5e5e5]">
          <button type="button" onClick={onClose} className="px-3 py-1.5 border border-[#d1d1d1] rounded-xs font-semibold text-neutral-700 hover:bg-[#edebe9] cursor-pointer">Cancel</button>
          <button type="button" onClick={run} disabled={rest.loading || !chosen.length || badRange} className="px-3.5 py-1.5 bg-[#0d9488] hover:bg-[#0f766e] disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xs font-semibold flex items-center gap-1.5 cursor-pointer">
            <Download className="w-3.5 h-3.5" /> Export
          </button>
        </div>
      </div>
    </div>
  );
};
