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
  onClose: () => void;
}

/** Sections as they are grouped in the window; the file follows the same order. */
const GROUPS: { title: string; ids: string[] }[] = [
  { title: 'Profile', ids: ['profile', 'details', 'onboarding'] },
  { title: 'Accommodation & family', ids: ['accommodation', 'household', 'family'] },
  { title: 'Safeguarding & welfare', ids: ['support', 'welfare', 'welfareRfa', 'welfareMh', 'incidents', 'challenging', 'referrals', 'peep'] },
  { title: 'Health', ids: ['gpRegistration', 'gp'] },
  { title: 'Daily records', ids: ['attendance', 'foodIntake', 'foodSurveys', 'roomChecks', 'education', 'transport', 'oyster'] },
  { title: 'Documents & history', ids: ['documents', 'reports', 'activity'] },
  { title: 'Visits & meetings', ids: ['registers'] }
];
const ORDER = GROUPS.flatMap(g => g.ids);
const rank = (id: string) => {
  const i = ORDER.indexOf(id.split(':')[0]);
  return i === -1 ? ORDER.length : i;
};
const count = (s: ExportSection) => (s.kind === 'fields' ? s.items.length : s.records.length);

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

export const SUExportModal: React.FC<Props> = ({ serviceUser, loaded, onClose }) => {
  const { currentUserName, currentUserRole } = useApp();
  const rest = useRemainingSections(serviceUser);
  // Only what has been ticked or unticked by hand; otherwise a section is on when it holds something
  const [picked, setPicked] = useState<Record<string, boolean>>({});
  const [showEmpty, setShowEmpty] = useState(false);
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

  const isOn = (s: ExportSection) => picked[s.id] ?? count(s) > 0;
  const chosen = sections.filter(isOn);
  const records = chosen.reduce((n, s) => n + (s.kind === 'records' ? s.records.length : 0), 0);
  const empty = sections.filter(s => count(s) === 0);
  const setAll = (list: ExportSection[], on: boolean) => setPicked(prev => ({ ...prev, ...Object.fromEntries(list.map(s => [s.id, on])) }));
  const badRange = period === 'range' && (!from && !to || Boolean(from && to && from > to));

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
  const segment = (on: boolean) => `px-2.5 py-1 rounded-xs text-xs font-semibold cursor-pointer transition-colors ${on ? 'bg-white text-[#0f766e] shadow-xs' : 'text-[#605e5c] hover:text-[#242424]'}`;
  const caption = 'text-[10px] font-bold uppercase tracking-wider text-[#605e5c]';
  const input = 'border border-[#8a8886] rounded-xs px-1.5 py-0.5 text-xs bg-white';
  const groups = GROUPS.map(g => ({ ...g, list: sections.filter(s => g.ids.includes(s.id.split(':')[0]) && (showEmpty || count(s) > 0)) })).filter(g => g.list.length);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[1px] p-3" role="dialog" aria-modal="true" aria-label="Export Service User records">
      <div className="bg-white rounded-xs border border-[#e1dfdd] shadow-2xl w-full max-w-2xl max-h-[92vh] flex flex-col text-xs text-[#323130] overflow-hidden animate-in fade-in duration-150">
        <div className="px-4 py-2.5 border-b border-[#edebe9] bg-[#faf9f8] flex items-center gap-2.5 shrink-0">
          <span className="p-1.5 bg-[#f0fdfa] text-[#0d9488] rounded-xs"><Download className="w-4 h-4" /></span>
          <h3 className="text-sm font-bold text-[#242424] flex-1">
            Export records <span className="font-normal text-[11px] text-[#605e5c]">· {serviceUser.firstName} {serviceUser.lastName} ({serviceUser.externalReference || serviceUser.suReference})</span>
          </h3>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1 text-neutral-400 hover:text-neutral-700 hover:bg-[#edebe9] rounded-xs cursor-pointer"><X className="w-4 h-4" /></button>
        </div>

        <div className="px-4 py-2 border-b border-[#edebe9] flex flex-wrap items-center gap-x-5 gap-y-2 shrink-0">
          <span className="flex items-center gap-2">
            <span className={caption}>Period</span>
            <span className="inline-flex bg-[#edebe9] p-0.5 rounded-xs">
              <button type="button" aria-pressed={period === 'all'} className={segment(period === 'all')} onClick={() => setPeriod('all')}>All</button>
              <button type="button" aria-pressed={period === 'range'} className={segment(period === 'range')} onClick={() => setPeriod('range')}>Date range</button>
            </span>
            {period === 'range' && (
              <span className="flex items-center gap-1">
                <input type="date" aria-label="From date" value={from} onChange={e => setFrom(e.target.value)} className={input} />
                <span className="text-neutral-400">–</span>
                <input type="date" aria-label="To date" value={to} onChange={e => setTo(e.target.value)} className={input} />
              </span>
            )}
          </span>
          <span className="flex items-center gap-2">
            <span className={caption}>Format</span>
            <span className="inline-flex bg-[#edebe9] p-0.5 rounded-xs">
              <button type="button" aria-pressed={format === 'xlsx'} className={segment(format === 'xlsx')} onClick={() => setFormat('xlsx')}>Excel</button>
              <button type="button" aria-pressed={format === 'pdf'} className={segment(format === 'pdf')} onClick={() => setFormat('pdf')}>PDF</button>
            </span>
          </span>
          <span className="ml-auto flex gap-3">
            <button type="button" className={link} onClick={() => setAll(sections.filter(s => count(s) > 0), true)}>Select all</button>
            <button type="button" className={link} onClick={() => setAll(sections, false)}>Clear</button>
          </span>
        </div>

        <div className="px-4 py-3 space-y-2.5 overflow-y-auto">
          {period === 'range' && <p className="text-[11px] text-[#605e5c]">Profile, household and family details are included in full. Other records without a date are left out and counted on the summary.</p>}
          {rest.loading && <p className="text-neutral-400">Loading the remaining sections…</p>}
          {rest.failed.length > 0 && (
            <p className="text-[#a4262c] bg-[#fdf3f2] border border-[#f5b8b5] rounded-xs px-2 py-1">Could not load: {rest.failed.join(', ')}. The export will not include them.</p>
          )}

          {groups.map(g => {
            const current = g.list.find(s => s.id === open);
            const columns = current ? sectionColumns(current) : [];
            const chosenFields = current ? fields[current.id] : undefined;
            return (
              <div key={g.title} className="flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-3">
                <button type="button" title="Tick or untick the whole group" onClick={() => setAll(g.list, !g.list.every(isOn))} className={`${caption} sm:w-32 shrink-0 text-left sm:pt-1.5 cursor-pointer hover:text-[#0f766e]`}>{g.title}</button>
                <div className="flex-1 min-w-0 flex flex-wrap gap-1.5">
                  {g.list.map(s => {
                    const on = isOn(s);
                    return (
                      <span key={s.id} className={`inline-flex items-center border rounded-xs ${on ? 'border-[#5eead4] bg-[#f0fdfa]' : 'border-[#e1dfdd] bg-white'}`}>
                        <label className="flex items-center gap-1.5 pl-2 pr-1.5 py-1 cursor-pointer">
                          <input type="checkbox" className="accent-[#0d9488]" checked={on} onChange={() => setAll([s], !on)} />
                          <span className="font-semibold text-[#242424]">{s.title}</span>
                          <span className="text-[10px] text-[#605e5c]">{fields[s.id] ? `${fields[s.id].length} fields` : count(s)}</span>
                        </label>
                        {count(s) > 0 && (
                          <button type="button" aria-label={`Choose fields for ${s.title}`} title="Choose fields" aria-expanded={open === s.id} onClick={() => setOpen(open === s.id ? '' : s.id)} className="px-1 self-stretch border-l border-[#e1dfdd] text-[#0f766e] hover:bg-[#ccfbf1] cursor-pointer">
                            {open === s.id ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                          </button>
                        )}
                      </span>
                    );
                  })}
                  {current && (
                    <div className="basis-full border border-[#e1dfdd] bg-[#faf9f8] rounded-xs px-2.5 py-2 space-y-1.5">
                      <span className="flex items-center gap-3">
                        <span className="font-bold text-[#242424]">{current.title} fields</span>
                        <button type="button" className={link} onClick={() => setFields(p => ({ ...p, [current.id]: columns.map(c => c.id) }))}>All</button>
                        <button type="button" className={link} onClick={() => setFields(p => ({ ...p, [current.id]: [] }))}>None</button>
                      </span>
                      <div className="flex flex-wrap gap-x-3 gap-y-1">
                        {columns.map(c => (
                          <label key={c.id} className="flex items-center gap-1 cursor-pointer text-[11px]">
                            <input type="checkbox" className="accent-[#0d9488]" checked={!chosenFields || chosenFields.includes(c.id)} onChange={() => toggleField(current, c.id)} />
                            {c.label}
                          </label>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {!rest.loading && empty.length > 0 && (
            <button type="button" className={link} onClick={() => setShowEmpty(v => !v)}>
              {showEmpty ? 'Hide' : 'Show'} {empty.length} empty section{empty.length === 1 ? '' : 's'}
            </button>
          )}
          {error && <p className="text-[#a4262c]">{error}</p>}
        </div>

        <div className="px-4 py-2.5 border-t border-[#edebe9] bg-[#faf9f8] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <span className="text-[11px] text-[#605e5c]">{chosen.length} section{chosen.length === 1 ? '' : 's'} · {records} record{records === 1 ? '' : 's'} · Sensitive data: check before sharing, as group records can name others.</span>
          <span className="flex gap-2 ml-auto">
            <button type="button" onClick={onClose} className="px-3 py-1.5 bg-white hover:bg-[#edebe9] text-[#323130] border border-[#8a8886] rounded-xs font-semibold cursor-pointer">Cancel</button>
            <button type="button" onClick={run} disabled={rest.loading || !chosen.length || badRange} className="px-3 py-1.5 bg-[#0d9488] hover:bg-[#0f766e] disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xs font-semibold flex items-center gap-1.5 shadow-xs cursor-pointer">
              <Download className="w-3.5 h-3.5" /> Export {format === 'pdf' ? 'PDF' : 'Excel'}
            </button>
          </span>
        </div>
      </div>
    </div>
  );
};
