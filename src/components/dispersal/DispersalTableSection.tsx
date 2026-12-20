import React, { useState, useMemo, useEffect } from 'react';
import { filterBySelectedExportIds, pickExportRecords } from '../../utils/exportSelection';
import { buildFullExportColumns, exportCellValue, extendColMapWithFullColumns } from '../../utils/fullRecordExport';
import { IconSend as Send, IconPlus as Plus, IconSearch as Search, IconEdit as Edit3, IconTrash as Trash2, IconEye as Eye, IconAdjustmentsHorizontal as SlidersHorizontal, IconArrowsSort as ArrowUpDown, IconArrowUp as ArrowUp, IconArrowDown as ArrowDown, IconPlaneDeparture as PlaneTakeoff, IconUserMinus as UserMinus } from '@tabler/icons-react';
import { useApp } from '../../context/AppContext';
import { DispersalRecord } from '../../types';
import { Pagination } from '../common/Pagination';
import { ClampedText } from '../common/ClampedText';
import { exportTableToCsv } from '../../utils/csvExport';
import { exportTableToPdf } from '../../utils/pdfExport';
import { useTableSchema } from '../../hooks/useTableSchema';
import { DISPERSAL_TABLE_COLUMNS } from '../../data/defaultTableSchemas';
import { TableSchemaEditorModal } from '../common/TableSchemaEditorModal';
import { DynamicRecordFormModal } from '../common/DynamicRecordFormModal';
import { DynamicRecordViewModal } from '../common/DynamicRecordViewModal';
import { TableColumnConfig } from '../../types/tableSchema';
import { ExportDropdown } from '../common/ExportDropdown';
import { ExportColumnOption, ExportFormat, ExportScope, ExportOrientation } from '../common/ExportModal';
import { RecordExportButton } from '../common/RecordExportButton';
import { RowActions } from '../common/RowActions';
import { DEPARTURE_STATUSES, departureEmailSubject, normalizeDepartureStatus } from '../../config/departureStatuses';
import { IconMail as Mail } from '@tabler/icons-react';

const dispersalExportColumnsBase: ExportColumnOption[] = [
  { id: 'sno', label: 'S.No' },
  { id: 'siteName', label: 'Hotel / Site' },
  { id: 'typeOfDispersal', label: 'Departure Status' },
  { id: 'suName', label: 'Service User Name' },
  { id: 'suPortNassRef', label: 'Port / NASS Ref' },
  { id: 'flatRoomNumber', label: 'Room / Flat' },
  { id: 'dateReceived', label: 'Date Received' },
  { id: 'dispersalDate', label: 'Dispersal Date' },
  { id: 'dateLetterHandedToSu', label: 'Letter Handed Date' },
  { id: 'reasonForDeparture', label: 'Reason for Departure' },
  { id: 'iaExitBriefingCompleted', label: 'IA Exit Briefing' },
  { id: 'hoDispersalLetterReceived', label: 'HO Letter Received' },
  { id: 'travelled', label: 'Travelled' },
  { id: 'dateLeftProperty', label: 'Date Left Property' },
  { id: 'incidentWarningCompleted', label: 'Incident Reporting' },
  { id: 'reasonFailedToTravel', label: 'Reason Failed Travel' },
  { id: 'secondDispersalDate', label: 'Second Dispersal Date' }
];

interface DispersalTableSectionProps {
  activeTab: 'dispersal' | 'eviction';
  onTabChange: (tab: 'dispersal' | 'eviction') => void;
  dispersalCount: number;
  evictionCount: number;
}

export const DispersalTableSection: React.FC<DispersalTableSectionProps> = ({
  onTabChange,
  dispersalCount,
  evictionCount
}) => {
  const {
    defaultSiteFilter,
    dispersalRecords,
    addDispersalRecord,
    updateDispersalRecord,
    deleteDispersalRecord,
    allowedSites,
    assignedSite,
    canAccessAllSites,
    isSitePermitted,
    canCreateRecord,
    canEditRecord,
    canDeleteRecord,
    currentUserRole
  } = useApp();

  const {
    columns,
    visibleColumns,
    saveColumns,
    resetToDefault
  } = useTableSchema<DispersalRecord>('dispersal', DISPERSAL_TABLE_COLUMNS);

  const [searchQuery, setSearchQuery] = useState('');
  const [siteFilter, setSiteFilter] = useState(defaultSiteFilter);

  // Sync with active property switcher in Header
  useEffect(() => {
    setSiteFilter(defaultSiteFilter);
  }, [defaultSiteFilter]);
  const [travelledFilter, setTravelledFilter] = useState('all');
  const [secondDispersalFilter, setSecondDispersalFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sortKey, setSortKey] = useState<string>('dispersalDate');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const [isSchemaModalOpen, setIsSchemaModalOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<DispersalRecord | null>(null);
  const [viewingRecord, setViewingRecord] = useState<DispersalRecord | null>(null);

  const filteredRecords = useMemo(() => {
    return dispersalRecords.filter(r => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch = !q || 
        r.suPortNassRef.toLowerCase().includes(q) ||
        (r.suName && r.suName.toLowerCase().includes(q)) ||
        r.flatRoomNumber.toLowerCase().includes(q) ||
        r.reasonForDeparture.toLowerCase().includes(q) ||
        r.siteName.toLowerCase().includes(q) ||
        (r.typeOfDispersal && r.typeOfDispersal.toLowerCase().includes(q)) ||
        (r.reasonFailedToTravel && r.reasonFailedToTravel.toLowerCase().includes(q)) ||
        (r.reasonFailedToTravelSecond && r.reasonFailedToTravelSecond.toLowerCase().includes(q));

      const matchesSite = isSitePermitted(r.siteName, siteFilter);
      const matchesType = typeFilter === 'all' || normalizeDepartureStatus(r.typeOfDispersal) === typeFilter;
      const matchesTravelled = travelledFilter === 'all' || r.travelled === travelledFilter;
      const matchesSecond = secondDispersalFilter === 'all' || 
        (secondDispersalFilter === 'yes' ? Boolean(r.secondDispersalDate && r.secondDispersalDate.trim()) : !r.secondDispersalDate);

      return matchesSearch && matchesSite && matchesType && matchesTravelled && matchesSecond;
    });
  }, [dispersalRecords, isSitePermitted, searchQuery, siteFilter, typeFilter, travelledFilter, secondDispersalFilter]);

  const sortedRecords = useMemo(() => {
    return [...filteredRecords].sort((a: any, b: any) => {
      const valA = a[sortKey] ?? '';
      const valB = b[sortKey] ?? '';
      if (typeof valA === 'number' && typeof valB === 'number') {
        return sortOrder === 'asc' ? valA - valB : valB - valA;
      }
      return sortOrder === 'asc' ? String(valA).localeCompare(String(valB)) : String(valB).localeCompare(String(valA));
    });
  }, [filteredRecords, sortKey, sortOrder]);

  const paginatedRecords = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return sortedRecords.slice(startIndex, startIndex + pageSize);
  }, [sortedRecords, currentPage, pageSize]);

  const handleSort = (key: string) => {
    if (sortKey === key) {
      setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(key);
      setSortOrder('asc');
    }
  };

  const handleCreateSubmit = (data: Partial<DispersalRecord>) => {
    let effectiveSite = data.siteName || (siteFilter !== 'all' ? siteFilter : allowedSites[0]);
    if (!canAccessAllSites()) {
      if ((allowedSites || []).length <= 1) {
        effectiveSite = allowedSites[0] || assignedSite;
      } else if (!allowedSites.some(s => s.toLowerCase() === (effectiveSite || '').toLowerCase())) {
        alert('You can only record dispersals for your assigned sites.');
        return;
      }
    }

    addDispersalRecord({
      sno: dispersalRecords.length + 1,
      siteName: effectiveSite || '',
      typeOfDispersal: data.typeOfDispersal || 'Dispersed',
      dateReceived: data.dateReceived || new Date().toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' }),
      suPortNassRef: data.suPortNassRef || '',
      reasonForDeparture: data.reasonForDeparture || 'Dispersal to Long-Term NASS accommodation',
      flatRoomNumber: data.flatRoomNumber || '',
      dispersalDate: data.dispersalDate || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' }),
      dateLetterHandedToSu: data.dateLetterHandedToSu || new Date().toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' }),
      iaExitBriefingCompleted: data.iaExitBriefingCompleted || 'Yes',
      hoDispersalLetterReceived: data.hoDispersalLetterReceived || 'Yes',
      travelled: data.travelled || 'Yes',
      dateLeftProperty: data.dateLeftProperty || '',
      incidentWarningCompleted: data.incidentWarningCompleted || 'No',
      reasonFailedToTravel: data.reasonFailedToTravel || '',
      secondDispersalDate: data.secondDispersalDate || '',
      dateSecondLetterHanded: data.dateSecondLetterHanded || '',
      secondIaExitBriefingCompleted: data.secondIaExitBriefingCompleted || 'No',
      secondDispersalTravelled: data.secondDispersalTravelled || 'No',
      secondDateLeftProperty: data.secondDateLeftProperty || '',
      secondIncidentWarningCompleted: data.secondIncidentWarningCompleted || 'No',
      reasonFailedToTravelSecond: data.reasonFailedToTravelSecond || '',
      ...data,
      attachments: Array.isArray(data.attachments) ? data.attachments : []
    } as any);
    setIsCreateModalOpen(false);
  };

  const handleEditSubmit = (data: Partial<DispersalRecord>) => {
    if (!editingRecord) return;
    updateDispersalRecord(editingRecord.id, {
      ...editingRecord,
      ...data,
      attachments: Array.isArray(data.attachments) ? data.attachments : []
    });
    setEditingRecord(null);
  };

  const getExportDataForScope = (scope: ExportScope, startDate?: string, endDate?: string) => {
    if (scope === 'selected') return filterBySelectedExportIds(dispersalRecords);
    if (scope === 'filtered') return sortedRecords;
    if (scope === 'custom' && startDate && endDate) {
      return dispersalRecords.filter(d => {
        const val = d.dispersalDate || d.dateReceived || '';
        return (!startDate || val >= startDate) && (!endDate || val <= endDate);
      });
    }
    return dispersalRecords;
  };

  const calculateDateRangeCount = (startDate: string, endDate: string): number => {
    return dispersalRecords.filter(d => {
      const val = d.dispersalDate || d.dateReceived || '';
      return (!startDate || val >= startDate) && (!endDate || val <= endDate);
    }).length;
  };

  // Base columns + every other saved field on the records (full record data)
  const dispersalExportColumns = buildFullExportColumns(dispersalRecords, dispersalExportColumnsBase);

  const getExportPreviewData = ({
    scope,
    startDate,
    endDate,
    selectedColumns
  }: {
    scope: ExportScope;
    startDate?: string;
    endDate?: string;
    selectedColumns?: string[];
    orientation: ExportOrientation;
    isCompact: boolean;
  }) => {
    const raw = getExportDataForScope(scope, startDate, endDate).slice(0, 5);
    const cols = selectedColumns && selectedColumns.length > 0
      ? dispersalExportColumns.filter(c => selectedColumns.includes(c.id))
      : dispersalExportColumns;
    const headers = cols.map(c => c.label);
    const rows = raw.map(row => cols.map(c => exportCellValue(row, c.id)));
    return { headers, rows };
  };

  const handlePerformExport = ({
    format,
    scope,
    orientation = 'landscape',
    startDate,
    endDate,
    selectedColumns
  }: {
    format: ExportFormat;
    scope: ExportScope;
    orientation: ExportOrientation;
    startDate?: string;
    endDate?: string;
    selectedColumns?: string[];
    isCompact?: boolean;
  }) => {
    const raw = getExportDataForScope(scope, startDate, endDate);
    const cols = selectedColumns && selectedColumns.length > 0
      ? dispersalExportColumns.filter(c => selectedColumns.includes(c.id))
      : dispersalExportColumns;
    const headers = cols.map(c => c.label);
    const rows = raw.map(row => cols.map(c => exportCellValue(row, c.id)));

    if (format === 'csv') {
      exportTableToCsv({ filename: 'Dispersal_Tracker_Sheet.xlsx', headers, rows });
    } else {
      exportTableToPdf({
        filename: 'Dispersal_Tracker_Sheet.pdf',
        title: 'Service User Dispersals & Departures Log',
        headers,
        rows,
        orientation
      });
    }
  };

  const renderColumnCell = (col: TableColumnConfig<DispersalRecord>, record: DispersalRecord) => {
    if (col.renderCell) return col.renderCell((record as any)[col.key], record);
    const value = (record as any)[col.key];

    if (col.badgeColors && value) {
      const badgeClass = col.badgeColors[value] || 'bg-gray-100 text-gray-800';
      return (
        <span className={`inline-flex items-center px-2 py-0.5 rounded-xs text-[11px] font-semibold ${badgeClass}`}>
          {value}
        </span>
      );
    }
    if (col.key === 'suPortNassRef') return <span className="font-mono text-[#0f766e] font-semibold">{value || '—'}</span>;
    if (col.key === 'suName') return <span className="font-semibold text-[#242424]">{value || '—'}</span>;
    if (col.key === 'flatRoomNumber') return <span className="font-semibold text-[#242424]">{value || '—'}</span>;
    if (col.key === 'sno') return <span className="text-[#605e5c] font-mono">{value || '—'}</span>;
    if (value === null || value === undefined || value === '') return <span className="text-[#a19f9d]">—</span>;
    return <ClampedText text={String(value)} />;
  };

  return (
    <div className="space-y-4">
      {/* Top Banner, Header, Actions & Filters in ONE unified section */}
      <div className="bg-white border border-[#e5e5e5] rounded-xs p-4 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-blue-50 border border-blue-200 text-[#0078d4] rounded-xs">
              <PlaneTakeoff className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold text-[#242424] tracking-tight">Departures</h1>
                <span className="text-xs bg-blue-50 text-[#0078d4] font-semibold px-2 py-0.5 rounded-xs border border-blue-200">
                  {filteredRecords.length} Dispersals
                </span>
              </div>
              <p className="text-xs text-neutral-500">Departure status, exit briefings and Home Office letters. Only these departure statuses may be used, and the status goes in the subject line of the email to the CRH Service Centre.</p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap sm:shrink-0 sm:whitespace-nowrap">
            {/* Tab Switcher: Dispersal Sheet | Cessation & Eviction Notices */}
            <div className="flex items-center bg-[#f3f2f1] p-0.5 rounded-xs border border-[#e5e5e5]">
              <button
                type="button"
                id="tab-switcher-dispersal"
                onClick={() => onTabChange('dispersal')}
                className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-xs bg-white text-[#0078d4] shadow-2xs cursor-pointer"
              >
                <Send className="w-3 h-3 text-[#0078d4]" />
                <span>Dispersals</span>
                <span className="text-[10px] px-1.5 py-0.2 rounded-full font-bold bg-blue-100 text-[#0078d4]">
                  {dispersalCount}
                </span>
              </button>

              <button
                type="button"
                id="tab-switcher-eviction"
                onClick={() => onTabChange('eviction')}
                className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-xs text-[#605e5c] hover:text-[#242424] transition-colors cursor-pointer"
              >
                <UserMinus className="w-3 h-3 text-[#a4262c]" />
                <span>Eviction Notices</span>
                <span className="text-[10px] px-1.5 py-0.2 rounded-full font-bold bg-[#e1dfdd] text-[#605e5c]">
                  {evictionCount}
                </span>
              </button>
            </div>

            {currentUserRole === 'Super Admin' && (
              <button
                type="button"
                onClick={() => setIsSchemaModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white hover:bg-neutral-50 text-neutral-700 border border-[#e5e5e5] rounded-xs shadow-2xs transition-colors cursor-pointer"
                title="Super Admin: Customize table columns, headers, and fields"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#0d9488]" />
                <span>Customize Table</span>
              </button>
            )}

            <ExportDropdown
              moduleName="Dispersals"
              totalRecordCount={dispersalRecords.length}
              filteredRecordCount={filteredRecords.length}
              defaultOrientation="landscape"
              dateRangeRecordCount={calculateDateRangeCount}
              availableColumns={dispersalExportColumns}
              records={dispersalRecords}
              getPreviewData={getExportPreviewData}
              onExport={handlePerformExport}
              buttonVariant="toolbar"
            />

            {canCreateRecord() && (
              <button
                onClick={() => setIsCreateModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#0d9488] hover:bg-[#0f766e] text-white rounded-xs shadow-2xs transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ Record Dispersal</span>
              </button>
            )}
          </div>
        </div>

        {/* Integrated Filter Row */}
        <div className="mt-4 pt-3 border-t border-[#f0f0f0] grid grid-cols-1 sm:grid-cols-5 gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
            <input
              type="text"
              placeholder="Search Port Ref, Room, Reason..."
              value={searchQuery}
              onChange={e => { setSearchQuery(e.target.value); setCurrentPage(1); }}
              className="w-full pl-9 pr-3 py-1.5 bg-[#fbfbfa] border border-[#e5e5e5] rounded-xs text-xs text-[#242424] placeholder-neutral-400 focus:bg-white focus:border-[#0d9488] focus:ring-1 focus:ring-[#0d9488] outline-hidden transition-all"
            />
          </div>

          <select
            value={siteFilter}
            onChange={e => { setSiteFilter(e.target.value); setCurrentPage(1); }}
            disabled={!canAccessAllSites() && (allowedSites || []).length <= 1}
            className="w-full px-3 py-1.5 bg-[#fbfbfa] border border-[#e5e5e5] rounded-xs text-xs text-[#242424] focus:bg-white focus:border-[#0d9488] focus:ring-1 focus:ring-[#0d9488] outline-hidden transition-all disabled:opacity-60"
          >
            {(canAccessAllSites() || (allowedSites && allowedSites.length > 1)) && (
              <option value="all">
                {canAccessAllSites() ? 'All Sites' : `All Assigned Sites (${allowedSites.length})`}
              </option>
            )}
            {allowedSites.map(s => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          <select
            value={typeFilter}
            onChange={e => { setTypeFilter(e.target.value); setCurrentPage(1); }}
            className="w-full px-3 py-1.5 bg-[#fbfbfa] border border-[#e5e5e5] rounded-xs text-xs text-[#242424] focus:bg-white focus:border-[#0d9488] focus:ring-1 focus:ring-[#0d9488] outline-hidden transition-all"
          >
            <option value="all">All Departure Statuses</option>
            {DEPARTURE_STATUSES.map(st => <option key={st.value} value={st.value}>{st.value}</option>)}
          </select>

          <select
            value={travelledFilter}
            onChange={e => { setTravelledFilter(e.target.value); setCurrentPage(1); }}
            className="w-full px-3 py-1.5 bg-[#fbfbfa] border border-[#e5e5e5] rounded-xs text-xs text-[#242424] focus:bg-white focus:border-[#0d9488] focus:ring-1 focus:ring-[#0d9488] outline-hidden transition-all"
          >
            <option value="all">All Travelled Statuses</option>
            <option value="Yes">Travelled: Yes</option>
            <option value="No">Travelled: No</option>
          </select>

          <select
            value={secondDispersalFilter}
            onChange={e => { setSecondDispersalFilter(e.target.value); setCurrentPage(1); }}
            className="w-full px-3 py-1.5 bg-[#fbfbfa] border border-[#e5e5e5] rounded-xs text-xs text-[#242424] focus:bg-white focus:border-[#0d9488] focus:ring-1 focus:ring-[#0d9488] outline-hidden transition-all"
          >
            <option value="all">All Dispersal Cycles</option>
            <option value="yes">Has 2nd Cycle</option>
            <option value="no">Single Cycle</option>
          </select>
        </div>
      </div>

      {/* Main Table */}
      <div className="bg-white border border-[#e5e5e5] rounded-xs overflow-hidden shadow-2xs min-h-[500px] lg:min-h-[calc(100vh-270px)] flex flex-col justify-between">
        <div className="overflow-x-auto flex-1">
          <table className="w-full text-left text-xs border-collapse min-w-[1200px]">
            <thead>
              <tr className="bg-[#faf9f8] border-b border-[#edebe9] text-[#605e5c] font-semibold select-none whitespace-nowrap">
                {visibleColumns.map(col => {
                  const isSorted = sortKey === col.key;
                  return (
                    <th 
                      key={String(col.key)} 
                      className="p-2.5 cursor-pointer hover:bg-[#edebe9] transition-colors"
                      onClick={() => handleSort(String(col.key))}
                    >
                      <div className="flex items-center gap-1.5">
                        <span>{col.label}</span>
                        {isSorted ? (
                          sortOrder === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[#0078d4]" /> : <ArrowDown className="w-3.5 h-3.5 text-[#0078d4]" />
                        ) : (
                          <ArrowUpDown className="w-3 h-3 text-[#a19f9d]" />
                        )}
                      </div>
                    </th>
                  );
                })}
                <th className="p-2.5 text-right w-28 sticky right-0 bg-[#faf9f8] shadow-[-2px_0_4px_rgba(0,0,0,0.04)]">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#edebe9] text-[#323130]">
              {paginatedRecords.length === 0 ? (
                <tr>
                  <td colSpan={visibleColumns.length + 1} className="py-12 text-center text-[#605e5c]">
                    <Send className="w-8 h-8 mx-auto text-neutral-300 mb-2" />
                    <p className="font-semibold text-sm text-[#242424]">No dispersal records found</p>
                    <p className="text-xs text-[#605e5c] mt-0.5">Click '+ Record Dispersal' to schedule a resident departure.</p>
                  </td>
                </tr>
              ) : (
                paginatedRecords.map(record => (
                  <tr key={record.id} className="hover:bg-[#f3f8fd] transition-colors">
                    {visibleColumns.map(col => (
                      <td key={String(col.key)} className="p-2.5">
                        {renderColumnCell(col, record)}
                      </td>
                    ))}
                    <td className="p-2.5 text-right whitespace-nowrap sticky right-0 bg-white/95 backdrop-blur-xs shadow-[-2px_0_4px_rgba(0,0,0,0.04)]">
                      <RowActions className="flex items-center justify-end gap-1.5">
                        <RecordExportButton record={record as any} />
                        <a
                          href={`mailto:?subject=${encodeURIComponent(departureEmailSubject(record.typeOfDispersal, record.suPortNassRef))}`}
                          className="p-1 hover:bg-[#edebe9] text-[#605e5c] hover:text-[#242424] rounded-xs transition-colors cursor-pointer"
                          title={`Email the CRH Service Centre (subject: ${departureEmailSubject(record.typeOfDispersal, record.suPortNassRef)})`}
                        >
                          <Mail className="w-3.5 h-3.5" />
                        </a>
                        <button
                          onClick={() => setViewingRecord(record)}
                          className="p-1 hover:bg-[#edebe9] text-[#605e5c] hover:text-[#242424] rounded-xs transition-colors cursor-pointer"
                          title="View Details"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        {canEditRecord(record.siteName) && (
                          <button
                            onClick={() => setEditingRecord(record)}
                            className="p-1 hover:bg-[#eff6fc] text-[#0078d4] rounded-xs transition-colors cursor-pointer"
                            title="Edit Dispersal"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {canDeleteRecord() && (
                          <button
                            onClick={() => {
                              deleteDispersalRecord(record.id);
                            }}
                            className="p-1 hover:bg-[#fdf3f4] text-[#a4262c] rounded-xs transition-colors cursor-pointer"
                            title="Delete Record"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </RowActions>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          currentPage={currentPage}
          pageSize={pageSize}
          totalItems={filteredRecords.length}
          onPageChange={setCurrentPage}
          onPageSizeChange={size => { setPageSize(size); setCurrentPage(1); }}
        />
      </div>

      {/* Dynamic Create Modal */}
      <DynamicRecordFormModal<DispersalRecord>
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Record New Dispersal"
        columns={columns}
        initialValues={{
          sno: dispersalRecords.length + 1,
          siteName: (!canAccessAllSites() && (allowedSites || []).length <= 1) ? assignedSite : (siteFilter !== 'all' ? siteFilter : (assignedSite || allowedSites[0])),
          typeOfDispersal: 'Dispersed',
          dateReceived: new Date().toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' }),
          suName: '',
          suPortNassRef: '',
          reasonForDeparture: 'Dispersal to Long-Term NASS accommodation',
          flatRoomNumber: '',
          dispersalDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' }),
          dateLetterHandedToSu: new Date().toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' }),
          iaExitBriefingCompleted: 'Yes',
          hoDispersalLetterReceived: 'Yes',
          travelled: 'Yes',
          dateLeftProperty: '',
          incidentWarningCompleted: 'No',
          reasonFailedToTravel: '',
          secondDispersalDate: '',
          attachments: []
        }}
        onSubmit={handleCreateSubmit}
        submitLabel="Save Dispersal Record"
      />

      {/* Dynamic Edit Modal */}
      {editingRecord && (
        <DynamicRecordFormModal<DispersalRecord>
          isOpen={Boolean(editingRecord)}
          onClose={() => setEditingRecord(null)}
          title={`Edit Dispersal - ${editingRecord.suPortNassRef}`}
          columns={columns}
          initialValues={editingRecord}
          onSubmit={handleEditSubmit}
          submitLabel="Save Changes"
        />
      )}

      {/* Dynamic View Details Modal */}
      {viewingRecord && (
        <DynamicRecordViewModal<DispersalRecord>
          isOpen={Boolean(viewingRecord)}
          onClose={() => setViewingRecord(null)}
          title={`Dispersal Case Details - ${viewingRecord.suPortNassRef}`}
          columns={columns}
          record={viewingRecord}
          onEdit={() => {
            const rec = viewingRecord;
            setViewingRecord(null);
            setEditingRecord(rec);
          }}
          canEdit={canEditRecord(viewingRecord.siteName)}
        />
      )}

      {/* Super Admin Table Schema Customizer Modal */}
      <TableSchemaEditorModal<DispersalRecord>
        isOpen={isSchemaModalOpen}
        onClose={() => setIsSchemaModalOpen(false)}
        moduleTitle="Departures"
        columns={columns}
        onSaveColumns={saveColumns}
        onResetToDefault={resetToDefault}
        currentUserRole={currentUserRole}
      />
    </div>
  );
};
