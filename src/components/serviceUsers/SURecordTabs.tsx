import React, { useState } from 'react';
import { IconEye as Eye } from '@tabler/icons-react';
import { usePagedRows } from '../common/Pagination';
import { RecordDetailModal } from '../common/RecordDetailModal';
import { useApp } from '../../context/AppContext';
import type { ServiceUserRecordSet } from '../../utils/serviceUserRecords';

const fmtDate = (d?: string) => {
  if (!d) return '—';
  const t = new Date(d);
  return isNaN(t.getTime()) ? d : t.toLocaleDateString('en-GB');
};

interface Column<T> { label: string; render: (row: T) => React.ReactNode }

interface ViewTarget {
  /** The full saved record to show */
  record: any;
  /** Heading for the viewer */
  heading: string;
  /** Page that holds the record, for the secondary "open page" shortcut */
  page?: string;
}

function RecordTable<T extends { id: string }>({ title, rows, columns, empty, resolve }: {
  title: string; rows: T[]; columns: Column<T>[]; empty: string;
  /** Finds the full record behind a row so it can be read here without leaving the profile */
  resolve?: (row: T) => ViewTarget | null;
}) {
  const pg1 = usePagedRows(rows);
  const { navigateToRecord } = useApp();
  const [viewing, setViewing] = useState<ViewTarget | null>(null);
  const ref = (viewing?.record?.portRef || viewing?.record?.portReference || viewing?.record?.portOrNassRef || viewing?.record?.suReference || '') as string;
  return (
    <div className="space-y-3">
      <h4 className="font-bold text-xs text-neutral-800">{title}</h4>
      {rows.length === 0 ? (
        <p className="text-neutral-400 italic">{empty}</p>
      ) : (
        <>
        <div className="border border-neutral-200 rounded-xs overflow-x-auto bg-white">
          <table className="w-full text-left text-xs">
            <thead className="bg-neutral-50 border-b border-neutral-200 text-[10px] font-bold text-neutral-500 uppercase">
              <tr>{columns.map(c => <th key={c.label} className="p-2.5 whitespace-nowrap">{c.label}</th>)}{resolve && <th className="p-2.5 whitespace-nowrap">Record</th>}</tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {pg1.rows.map(r => (
                <tr key={r.id} className="hover:bg-neutral-50 align-top">
                  {columns.map(c => <td key={c.label} className="p-2.5">{c.render(r)}</td>)}
                  {resolve && (
                    <td className="p-2.5">
                      <button
                        type="button"
                        onClick={() => setViewing(resolve(r))}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-[#0f766e] bg-[#f0fdfa] hover:bg-[#ccfbf1] border border-[#99f6e4] rounded-xs"
                      >
                        <Eye className="w-3.5 h-3.5" /> View
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {pg1.footer}
        </>
      )}
      {viewing && (
        <RecordDetailModal
          title={viewing.heading}
          record={viewing.record}
          onClose={() => setViewing(null)}
          openPage={viewing.page ? { label: 'Open this record on its page', onClick: () => { navigateToRecord(viewing.page!, String(viewing.record?.id || ''), ref); setViewing(null); } } : undefined}
        />
      )}
    </div>
  );
}

const Pill: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className="px-2 py-0.5 bg-neutral-100 text-neutral-800 border border-neutral-200 rounded-xs font-semibold whitespace-nowrap">{children || '—'}</span>
);

export const SUIncidentsTab: React.FC<{ rows: ServiceUserRecordSet['incidents'] }> = ({ rows }) => {
  const { irRecords, challengingSUs } = useApp();
  return (
  <RecordTable
    title="Incident Reports"
    resolve={r => {
      const record = r.source === 'IR' ? irRecords.find(x => x.id === r.id) : challengingSUs.find(x => x.id === r.id);
      return record ? { record, heading: `${r.source === 'IR' ? 'Incident Report' : 'Challenging Behaviour'} — ${fmtDate(r.date)}`, page: r.source === 'IR' ? 'irTracker' : 'challenging' } : null;
    }}
    rows={rows}
    empty="No incident reports recorded for this resident."
    columns={[
      { label: 'Date', render: r => fmtDate(r.date) },
      { label: 'Type', render: r => <Pill>{r.source === 'IR' ? 'IR Tracker' : 'Challenging Behaviour'}</Pill> },
      { label: 'Site', render: r => r.site || '—' },
      { label: 'Summary', render: r => <span className="text-neutral-700">{r.summary || '—'}</span> },
      { label: 'Status', render: r => <Pill>{r.status}</Pill> }
    ]}
  />
  );
};

export const SUReferralsTab: React.FC<{ rows: ServiceUserRecordSet['referrals'] }> = ({ rows }) => (
  <RecordTable
    title="SG Referrals"
    resolve={r => ({ record: r, heading: `SG Referral — ${fmtDate(r.dateReferred)}`, page: 'referrals' })}
    rows={rows}
    empty="No SG referrals recorded for this resident."
    columns={[
      { label: 'Date Referred', render: r => fmtDate(r.dateReferred) },
      { label: 'Type', render: r => r.referralType || '—' },
      { label: 'Council', render: r => r.referralCouncil || '—' },
      { label: 'Urgency', render: r => <Pill>{r.urgency}</Pill> },
      { label: 'LA Response', render: r => r.responseReceivedFromLA || '—' },
      { label: 'Status', render: r => <Pill>{String(r.status)}</Pill> },
      { label: 'Notes', render: r => <span className="text-neutral-600">{r.notesActionTaken || '—'}</span> }
    ]}
  />
);

export const SUGpTab: React.FC<{ rows: ServiceUserRecordSet['gp'] }> = ({ rows }) => (
  <RecordTable
    title="GP Appointments"
    resolve={r => ({ record: r, heading: `GP Appointment — ${fmtDate(r.appointmentDate)}`, page: 'gpAppointments' })}
    rows={rows}
    empty="No GP appointments recorded for this resident."
    columns={[
      { label: 'Appointment', render: r => `${fmtDate(r.appointmentDate)}${r.timeOfGp ? ' ' + r.timeOfGp : ''}` },
      { label: 'Referral Sent', render: r => fmtDate(r.referralSentOn) },
      { label: 'Site / Room', render: r => `${r.siteName || '—'}${r.roomNo ? ' (Room ' + r.roomNo + ')' : ''}` },
      { label: 'Status', render: r => <Pill>{r.status}</Pill> },
      { label: 'Comments', render: r => <span className="text-neutral-600">{r.comments || '—'}</span> }
    ]}
  />
);

export const SUTransportTab: React.FC<{ rows: ServiceUserRecordSet['transport'] }> = ({ rows }) => (
  <RecordTable
    title="Public Transport"
    resolve={r => ({ record: r, heading: `Public Transport — ${fmtDate(r.appointmentDate)}`, page: 'publicTransport' })}
    rows={rows}
    empty="No public transport requests recorded for this resident."
    columns={[
      { label: 'Date', render: r => `${fmtDate(r.appointmentDate)}${r.appointmentTime ? ' ' + r.appointmentTime : ''}` },
      { label: 'Approval URN', render: r => r.approvalUrn || '—' },
      { label: 'Destination', render: r => r.appointmentLocation || '—' },
      { label: 'Mode', render: r => r.modeOfTransport || '—' },
      { label: 'Miles', render: r => String(r.distanceMiles ?? '—') },
      { label: 'Status', render: r => <Pill>{r.status || 'Pending'}</Pill> }
    ]}
  />
);

export const SUOtherWelfareTable: React.FC<{ rows: ServiceUserRecordSet['otherWelfare'] }> = ({ rows }) => {
  const { rfaWelfareRecords, mhComplaintWelfareRecords } = useApp();
  return (
  <RecordTable
    title="RFA & MH-Complaint Welfare Checks"
    resolve={r => {
      const record = r.source === 'RFA' ? rfaWelfareRecords.find(x => x.id === r.id) : mhComplaintWelfareRecords.find(x => x.id === r.id);
      return record ? { record, heading: `${r.source === 'RFA' ? 'RFA Welfare Check' : 'MH-Complaint Welfare Check'} — ${fmtDate(r.date)}`, page: r.source === 'RFA' ? 'rfaWelfare' : 'mhComplaintWelfare' } : null;
    }}
    rows={rows}
    empty="No RFA or MH-complaint welfare checks recorded for this resident."
    columns={[
      { label: 'Date', render: r => fmtDate(r.date) },
      { label: 'Type', render: r => <Pill>{r.source}</Pill> },
      { label: 'Site / Room', render: r => `${r.site || '—'}${r.room ? ' (Room ' + r.room + ')' : ''}` },
      { label: 'Details', render: r => <span className="text-neutral-600">{r.detail || '—'}</span> },
      { label: 'Status', render: r => <Pill>{r.status}</Pill> }
    ]}
  />
  );
};
