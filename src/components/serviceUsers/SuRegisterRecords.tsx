import React, { useEffect, useMemo, useState } from 'react';
import { IconEye as Eye } from '@tabler/icons-react';
import { useApp } from '../../context/AppContext';
import { apiService } from '../../services/apiService';
import { SITE_REGISTER_BY_KEY, type SuProfileGroup } from '../../config/siteRegisters';
import { recordsConcerningSu, type SuLike } from '../../utils/suRecordMatch';
import { formatUkDate } from '../../utils/suTrackerAccess';

interface Item { id: string; registerKey: string; type: string; date: string; summary: string; site: string }

const SUMMARY_KEYS = ['purpose', 'meetingTitle', 'reason', 'minutes', 'notes', 'visitorName', 'visitingSuName'];

const clip = (v: string, n = 140) => (v.length > n ? `${v.slice(0, n).trimEnd()}…` : v);

/**
 * Service User profile: a short, read-only list of the compliance-tracker records that concern this person. It only
 * lists them; "View" opens the full record on its own page (SD-Compliance Tracker), where all the functions are.
 */
export const SuRegisterRecords: React.FC<{ group: SuProfileGroup; su: SuLike }> = ({ group, su }) => {
  const { canPageAction, navigateWithIntent } = useApp();
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState('');

  const keys = useMemo(() => group.registers.filter(k => SITE_REGISTER_BY_KEY[k] && canPageAction(SITE_REGISTER_BY_KEY[k].hostPage, 'view')), [group, canPageAction]);

  useEffect(() => {
    let live = true;
    (async () => {
      setItems(null); setError('');
      const out: Item[] = [];
      for (const key of keys) {
        const reg = SITE_REGISTER_BY_KEY[key];
        const res = await apiService.fetchEntityRecordsFresh<any>(reg.key as any);
        if (!live) return;
        if (!res.success) { if (!res.tableMissing) setError(res.error || `Could not load ${reg.title}.`); continue; }
        for (const r of recordsConcerningSu(res.data || [], su)) {
          const summaryKey = SUMMARY_KEYS.find(k => String(r[k] || '').trim());
          out.push({ id: r.id, registerKey: key, type: reg.title, date: String(r[reg.dateKey] || '').slice(0, 10), summary: summaryKey ? clip(String(r[summaryKey])) : '', site: r.site || '' });
        }
      }
      out.sort((a, b) => b.date.localeCompare(a.date));
      if (live) setItems(out);
    })();
    return () => { live = false; };
  }, [keys, su.id, su.firstName, su.lastName, su.suReference, su.externalReference, su.caseReference]);

  const open = (i: Item) => navigateWithIntent('compliance', { recordId: i.id, filters: { section: group.id, view: i.registerKey } });

  return (
    <div className="space-y-3">
      <p className="text-[11px] text-neutral-500">{group.title} recorded for {su.firstName}. Use View to open the full record in the SD-Compliance Tracker.</p>
      {error && <p className="text-xs text-rose-700">{error}</p>}
      <div className="border border-[#e2e8f0] rounded-xs overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#faf9f8] text-[#475569] uppercase text-[10px]">
            <tr><th className="p-2.5">Date</th><th className="p-2.5">Type</th><th className="p-2.5">Property</th><th className="p-2.5">Details</th><th className="p-2.5 text-right">Record</th></tr>
          </thead>
          <tbody className="divide-y divide-[#f1f5f9]">
            {items === null ? <tr><td colSpan={5} className="p-4 text-center text-neutral-500">Loading…</td></tr>
              : items.length === 0 ? <tr><td colSpan={5} className="p-6 text-center text-neutral-500">No {group.title.toLowerCase()} recorded for this Service User.</td></tr>
              : items.map(i => (
                <tr key={`${i.registerKey}-${i.id}`}>
                  <td className="p-2.5 whitespace-nowrap">{formatUkDate(i.date)}</td>
                  <td className="p-2.5 font-semibold text-[#1e293b]">{i.type}</td>
                  <td className="p-2.5">{i.site || '—'}</td>
                  <td className="p-2.5 text-[#475569]">{i.summary || '—'}</td>
                  <td className="p-2.5 text-right">
                    <button type="button" onClick={() => open(i)} className="inline-flex items-center gap-1 px-2 py-1 border border-teal-200 text-[#0d9488] bg-teal-50 hover:bg-teal-100 rounded-xs font-semibold cursor-pointer"><Eye className="w-3.5 h-3.5" /> View</button>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
