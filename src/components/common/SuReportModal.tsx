import React, { useEffect, useMemo, useState } from 'react';
import { IconX as X, IconSearch as Search, IconFileSpreadsheet as FileSpreadsheet, IconFileText as FileText } from '@tabler/icons-react';
import { useApp } from '../../context/AppContext';
import { suTrackerService, type SuDirectoryRow } from '../../services/suTrackerService';
import { buildSuRecordIndex, recordsForSu, filterByDateRange, recordDateOf } from '../../utils/suRecordMatch';
import { buildFullExportColumns, exportCellValue } from '../../utils/fullRecordExport';
import { exportTableToXlsx } from '../../utils/csvExport';
import { exportTableToPdf } from '../../utils/pdfExport';
import { formatUkDate } from '../../utils/suTrackerAccess';
import { todayIso, addDays } from '../../utils/attendanceLogic';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  /** Page / module name, e.g. "SU Attendance". */
  moduleName: string;
  /** All of the page's records (the resident's own are picked out here). */
  records: any[];
  /** The field the date range applies to, when the page has a clear one. */
  dateKey?: string;
  /** Opens with this resident already chosen. */
  initialSuId?: string;
}

const safe = (s: string) => s.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '');

/** "Export individual SU report": one resident's records from this page, for a date range, as Excel or PDF. */
export const SuReportModal: React.FC<Props> = ({ isOpen, onClose, moduleName, records, dateKey, initialSuId }) => {
  const { sites, isSitePermitted } = useApp();
  const [directory, setDirectory] = useState<SuDirectoryRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [onlyWithRecords, setOnlyWithRecords] = useState(true);
  const [suId, setSuId] = useState<string>(initialSuId || '');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [format, setFormat] = useState<'xlsx' | 'pdf'>('xlsx');

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setLoading(true); setLoadError(null);
    suTrackerService.loadSuDirectory((sites || []).map((s: any) => ({ id: s.id, name: s.name }))).then(res => {
      if (cancelled) return;
      if (!res.success) setLoadError(res.error || 'Could not load Service Users.');
      else setDirectory(res.data.filter(d => isSitePermitted(d.siteName, 'all')));
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, [isOpen, sites, isSitePermitted]);

  const index = useMemo(() => buildSuRecordIndex(records), [records]);
  const counts = useMemo(() => new Map(directory.map(d => [d.su.id, recordsForSu(index, d.su).length] as const)), [directory, index]);

  const candidates = useMemo(() => {
    const q = query.trim().toLowerCase();
    return directory
      .filter(d => (!onlyWithRecords || (counts.get(d.su.id) || 0) > 0) || d.su.id === suId)
      .filter(d => !q || `${d.su.firstName} ${d.su.lastName} ${d.su.externalReference || ''} ${d.su.suReference} ${d.roomNo}`.toLowerCase().includes(q))
      .slice(0, 60);
  }, [directory, query, onlyWithRecords, counts, suId]);

  const chosen = directory.find(d => d.su.id === suId);
  const suRecords = useMemo(() => (chosen ? recordsForSu(index, chosen.su) : []), [chosen, index]);
  const inRange = useMemo(() => filterByDateRange(suRecords, from, to, dateKey), [suRecords, from, to, dateKey]);
  const undated = suRecords.filter(r => !recordDateOf(r, dateKey)).length;

  const preset = (days: number | 'all') => { if (days === 'all') { setFrom(''); setTo(''); } else { setTo(todayIso()); setFrom(addDays(todayIso(), -days)); } };

  if (!isOpen) return null;

  const run = () => {
    if (!chosen || inRange.length === 0) return;
    const su = chosen.su;
    const port = su.externalReference || su.suReference;
    const fullName = `${su.firstName} ${su.lastName}`.trim();
    const sorted = [...inRange].sort((a, b) => recordDateOf(a, dateKey).localeCompare(recordDateOf(b, dateKey)));
    const cols = buildFullExportColumns(sorted, [], { defaultSelected: true });
    const identity = ['Port reference', 'Service User', 'Room No', 'Property / Site'];
    const headers = [...identity, ...cols.map(c => c.label)];
    const rows = sorted.map(r => [port, fullName, chosen.roomNo || '', chosen.siteName || '', ...cols.map(c => exportCellValue(r, c.id))]);
    const range = from || to ? `${from ? formatUkDate(from) : 'start'} to ${to ? formatUkDate(to) : formatUkDate(todayIso())}` : 'all dates';
    const base = `${safe(moduleName)}_${safe(port)}_${safe(fullName)}${from || to ? `_${from || 'start'}_to_${to || 'today'}` : ''}`;
    if (format === 'xlsx') {
      exportTableToXlsx({ filename: `${base}.xlsx`, headers, rows, sheetName: moduleName.slice(0, 28) });
    } else {
      exportTableToPdf({
        filename: `${base}.pdf`, title: `${moduleName}: individual report`, subtitle: `${fullName} (${port}) · ${range} · ${rows.length} record${rows.length === 1 ? '' : 's'}`,
        headers, rows, orientation: 'landscape', isCompact: headers.length > 8
      });
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px] p-4" role="dialog" aria-modal="true" aria-label="Individual Service User report">
      <div className="bg-white rounded-xs border border-[#e1dfdd] shadow-2xl w-full max-w-xl max-h-[90vh] overflow-hidden flex flex-col">
        <div className="px-5 py-3.5 border-b border-[#e1dfdd] flex items-center justify-between bg-[#faf9f8]">
          <div>
            <h3 className="text-base font-semibold text-[#242424]">Individual report: {moduleName}</h3>
            <p className="text-[11px] text-neutral-500">One Service User's records from this page, for the dates you choose.</p>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-neutral-400 hover:text-neutral-700 rounded hover:bg-[#edebe9] cursor-pointer" aria-label="Close"><X className="w-4 h-4" /></button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto text-xs">
          <div className="space-y-1.5">
            <label className="font-semibold text-[#605e5c]">Service User</label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search name, Port reference or room..." className="w-full pl-8 pr-3 py-1.5 border border-[#e5e5e5] rounded-xs focus:outline-none focus:border-[#0d9488]" aria-label="Search Service User" />
            </div>
            <label className="flex items-center gap-1.5 text-[11px] text-neutral-600"><input type="checkbox" checked={onlyWithRecords} onChange={e => setOnlyWithRecords(e.target.checked)} /> Only residents with records on this page</label>
            <div className="border border-[#e5e5e5] rounded-xs max-h-44 overflow-y-auto divide-y divide-[#f0f0f0]" role="listbox" aria-label="Service Users">
              {loading ? <div className="p-3 text-neutral-500">Loading residents...</div>
                : loadError ? <div className="p-3 text-red-700">{loadError}</div>
                : candidates.length === 0 ? <div className="p-3 text-neutral-500">{onlyWithRecords ? 'No resident has records on this page. Untick the box to see everyone.' : 'No residents match.'}</div>
                : candidates.map(d => (
                  <button type="button" key={d.su.id} role="option" aria-selected={d.su.id === suId} onClick={() => setSuId(d.su.id)}
                    className={`w-full px-3 py-1.5 text-left flex items-center justify-between gap-2 cursor-pointer ${d.su.id === suId ? 'bg-[#f0fdfa] text-[#0f766e]' : 'hover:bg-[#f3f8fd]'}`}>
                    <span className="truncate"><strong>{d.su.firstName} {d.su.lastName}</strong> <span className="font-mono text-[10px] text-neutral-500">{d.su.externalReference || d.su.suReference}</span>{d.roomNo ? <span className="text-neutral-500"> · Room {d.roomNo}</span> : null}</span>
                    <span className="shrink-0 text-[10px] font-semibold text-neutral-500">{counts.get(d.su.id) || 0} record{(counts.get(d.su.id) || 0) === 1 ? '' : 's'}</span>
                  </button>
                ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="font-semibold text-[#605e5c]">Date range</label>
            <div className="grid grid-cols-2 gap-2">
              <input type="date" value={from} max={to || undefined} onChange={e => setFrom(e.target.value)} className="px-2.5 py-1.5 border border-[#e5e5e5] rounded-xs" aria-label="From date" />
              <input type="date" value={to} min={from || undefined} onChange={e => setTo(e.target.value)} className="px-2.5 py-1.5 border border-[#e5e5e5] rounded-xs" aria-label="To date" />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {([['Last 7 days', 7], ['Last 30 days', 30], ['Last 90 days', 90], ['Last 12 months', 365], ['All dates', 'all']] as Array<[string, number | 'all']>).map(([label, v]) => (
                <button key={label} type="button" onClick={() => preset(v)} className="px-2 py-1 border border-[#e5e5e5] rounded-xs text-[11px] hover:bg-[#f3f8fd] cursor-pointer">{label}</button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-4">
            <span className="font-semibold text-[#605e5c]">Format</span>
            <label className="flex items-center gap-1.5"><input type="radio" checked={format === 'xlsx'} onChange={() => setFormat('xlsx')} /><FileSpreadsheet className="w-3.5 h-3.5 text-[#107c10]" /> Excel (.xlsx)</label>
            <label className="flex items-center gap-1.5"><input type="radio" checked={format === 'pdf'} onChange={() => setFormat('pdf')} /><FileText className="w-3.5 h-3.5 text-[#7f6000]" /> PDF</label>
          </div>

          <div className={`p-2.5 rounded-xs border ${chosen ? (inRange.length ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-amber-50 border-amber-200 text-amber-900') : 'bg-neutral-50 border-neutral-200 text-neutral-600'}`} aria-live="polite">
            {!chosen ? 'Choose a Service User.'
              : inRange.length ? `${inRange.length} record${inRange.length === 1 ? '' : 's'} for ${chosen.su.firstName} ${chosen.su.lastName} will be exported.${(from || to) && undated ? ` ${undated} record${undated === 1 ? ' has' : 's have'} no date and ${undated === 1 ? 'is' : 'are'} left out.` : ''}`
              : `No records for ${chosen.su.firstName} ${chosen.su.lastName} in this date range.`}
          </div>
        </div>

        <div className="px-5 py-3 border-t border-[#e1dfdd] bg-[#faf9f8] flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3 py-1.5 text-xs font-semibold border border-[#e5e5e5] bg-white rounded-xs hover:bg-neutral-50 cursor-pointer">Cancel</button>
          <button type="button" onClick={run} disabled={!chosen || inRange.length === 0} className="px-3 py-1.5 text-xs font-semibold bg-[#0d9488] hover:bg-[#0f766e] text-white rounded-xs disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer">Export report</button>
        </div>
      </div>
    </div>
  );
};
