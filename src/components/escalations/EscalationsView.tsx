import React, { useState, useMemo, useEffect } from 'react';
import { filterBySelectedExportIds, pickExportRecords } from '../../utils/exportSelection';
import { buildFullExportColumns, exportCellValue } from '../../utils/fullRecordExport';
import { BulkActionToolbar } from '../common/BulkActionToolbar';
import { ClampedText } from '../common/ClampedText';
import { IconAlertOctagon as AlertOctagon, IconAlarm as Siren, IconPlus as Plus, IconTrash as Trash2, IconEye as Eye, IconPencil as Edit2, IconSearch as Search, IconAdjustmentsHorizontal as SlidersHorizontal, IconArrowsSort as ArrowUpDown, IconArrowUp as ArrowUp, IconArrowDown as ArrowDown } from '@tabler/icons-react';
import { useApp } from '../../context/AppContext';
import { EscalationRecord } from '../../types';
import { Pagination } from '../common/Pagination';
import { CompactRecordCard, CompactRecordList } from '../common/CompactRecordCards';
import { ExportDropdown } from '../common/ExportDropdown';
import { ExportColumnOption, ExportFormat, ExportScope, ExportOrientation } from '../common/ExportModal';
import { exportTableToPdf } from '../../utils/pdfExport';
import { exportTableToCsv } from '../../utils/csvExport';
import { useTableSchema } from '../../hooks/useTableSchema';
import { ESCALATIONS_TABLE_COLUMNS } from '../../data/defaultTableSchemas';
import { escalationCloseBlockedReason } from '../../utils/closureRules';
import { TableSchemaEditorModal } from '../common/TableSchemaEditorModal';
import { DynamicRecordFormModal } from '../common/DynamicRecordFormModal';
import { DynamicRecordViewModal } from '../common/DynamicRecordViewModal';
import { TableColumnConfig } from '../../types/tableSchema';
import { useNavigationIntent } from '../../hooks/useNavigationIntent';
import { IntentFilterBanner } from '../common/IntentFilterBanner';
import { RecordExportButton } from '../common/RecordExportButton';
import { RowActions } from '../common/RowActions';

const escalationExportColumnsBase: ExportColumnOption[] = [
  { id: 'dateOfIncident', label: 'Date of Incident' },
  { id: 'siteName', label: 'Site / Property' },
  { id: 'suName', label: 'Resident Name' },
  { id: 'suPortNassRef', label: 'Port / NASS Ref' },
  { id: 'personReporting', label: 'Submitted By' },
  { id: 'incidentType', label: 'Incident Type' },
  { id: 'urgency', label: 'Urgency / Risk' },
  { id: 'wlIssued', label: 'WL Issued' },
  { id: 'reportedAuthorities', label: 'Reported Authorities' },
  { id: 'status', label: 'Status' },
  { id: 'actionTaken', label: 'Action Taken' },
  { id: 'incidentNotes', label: 'Incident Notes' }
];

export const EscalationsView: React.FC = () => {
  const {
    defaultSiteFilter,
    escalations,
    allowedSites,
    addEscalation,
    updateEscalation,
    deleteEscalation,
    canDeleteRecord,
    canEditRecord,
    canAccessAllSites,
    isSitePermitted,
    assignedSite,
    settings,
    currentUserRole,
    currentUserName,
    authProfile,
    isMobileCompactView
  , requestConfirmation } = useApp();

  const loggedInUserName = authProfile?.name || authProfile?.email?.split('@')[0] || currentUserName || (currentUserRole ? `${currentUserRole} (User)` : 'Duty Lead Officer');

  // Table Schema Hook
  const {
    columns,
    visibleColumns,
    saveColumns,
    resetToDefault
  } = useTableSchema<EscalationRecord>('escalations', ESCALATIONS_TABLE_COLUMNS);

  const [siteFilter, setSiteFilter] = useState<string>(defaultSiteFilter);
  const [wlFilter, setWlFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Bulk Selection
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const handleToggleSelectAll = () => { setSelectedIds(prev => prev.length ? [] : paginatedData?.map(p => p.id) || []); };
  const handleToggleSelect = (e: any, id: string) => { e.stopPropagation(); setSelectedIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]); };
  const handleDeleteSelected = () => {
    if (selectedIds.length === 0) return;
    if (typeof requestConfirmation !== 'undefined') {
      requestConfirmation({
        title: 'Delete Selected', message: 'Are you sure you want to delete selected items?', isDanger: true,
        onConfirm: async () => { /* Add logic */ setSelectedIds([]); }
      });
    }
  };


  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(settings.pageSize || 10);

  // Sync with active property switcher in Header
  useEffect(() => {
    setSiteFilter(defaultSiteFilter);
  }, [defaultSiteFilter]);
  const [sortKey, setSortKey] = useState<string>('dateOfIncident');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Modals
  const [isSchemaModalOpen, setIsSchemaModalOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<EscalationRecord | null>(null);
  const [viewRecord, setViewRecord] = useState<EscalationRecord | null>(null);

  // Helper getters to support both new and legacy field names
  const getDate = (e: EscalationRecord) => e.dateOfIncident || (e.dateTime ? e.dateTime.slice(0, 10) : '') || e.createdAt?.slice(0, 10) || '';
  const getRef = (e: EscalationRecord) => e.suPortNassRef || e.refNumber || '';
  const getSuName = (e: EscalationRecord) => e.suName || (e as any).residentName || (e as any).name || '';
  const getSiteName = (e: EscalationRecord) => e.siteName || e.site || '';
  const getPersonReporting = (e: EscalationRecord) => e.personReporting || e.reportedBy || (e as any).submittedBy || loggedInUserName;
  const getIncidentType = (e: EscalationRecord) => e.incidentType || e.incidentTitle || 'Safeguarding Incident';
  const getWlIssued = (e: EscalationRecord) => e.wlIssued || 'No';
  const getReportedAuthorities = (e: EscalationRecord) => e.reportedAuthorities || e.escalatedTo || 'Safeguarding Lead';
  const getIncidentNotes = (e: EscalationRecord) => e.incidentNotes || e.incidentSummary || (e as any).description || '';
  const getActionTaken = (e: EscalationRecord) => e.actionTaken || e.immediateAction || (e as any).resolutionNotes || '';

  // Set when opened from a link asking for open escalations (anything not Resolved), optionally of one urgency.
  const [openOnly, setOpenOnly] = useState<boolean>(false);
  const [urgencyOnly, setUrgencyOnly] = useState<string>('');

  useNavigationIntent('escalations', intent => {
    setOpenOnly(intent.filters.open === '1');
    setUrgencyOnly(intent.filters.urgency || '');
    setWlFilter('all');
    setStatusFilter('all');
    setSearchQuery('');
    setCurrentPage(1);
    if (intent.recordId) {
      const target = escalations.find(r => r.id === intent.recordId);
      if (target) setViewRecord(target);
    }
  });

  const filteredData = useMemo(() => {
    return escalations.filter(e => {
      const eSite = getSiteName(e);
      const eWl = getWlIssued(e);
      const eStatus = e.status || 'Active';

      if (!isSitePermitted(eSite, siteFilter)) return false;
      if (openOnly && eStatus === 'Resolved') return false;
      if (urgencyOnly && e.urgency !== urgencyOnly) return false;
      if (wlFilter !== 'all' && eWl !== wlFilter) return false;
      if (statusFilter !== 'all' && eStatus !== statusFilter) return false;

      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const fullText = [
          getSuName(e),
          getRef(e),
          eSite,
          getIncidentType(e),
          getIncidentNotes(e),
          getActionTaken(e),
          getReportedAuthorities(e),
          getPersonReporting(e)
        ].join(' ').toLowerCase();

        if (!fullText.includes(q)) return false;
      }
      return true;
    });
  }, [escalations, siteFilter, wlFilter, statusFilter, searchQuery, openOnly, urgencyOnly]);

  const sortedData = useMemo(() => {
    return [...filteredData].sort((a: any, b: any) => {
      let valA = a[sortKey] ?? '';
      let valB = b[sortKey] ?? '';
      if (sortKey === 'dateOfIncident') { valA = getDate(a); valB = getDate(b); }
      if (sortKey === 'suName') { valA = getSuName(a); valB = getSuName(b); }
      if (sortKey === 'siteName') { valA = getSiteName(a); valB = getSiteName(b); }

      return sortOrder === 'asc' 
        ? String(valA).localeCompare(String(valB)) 
        : String(valB).localeCompare(String(valA));
    });
  }, [filteredData, sortKey, sortOrder]);

  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedData.slice(start, start + pageSize);
  }, [sortedData, currentPage, pageSize]);

  const handleSort = (field: string) => {
    if (sortKey === field) {
      setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(field);
      setSortOrder('asc');
    }
  };

  const handleCreateSubmit = (data: Partial<EscalationRecord>) => {
    const blocked = escalationCloseBlockedReason(null, data);
    if (blocked) throw new Error(blocked); // keeps the form open with the reason
    const nowIso = new Date().toISOString();
    const suName = data.suName || '';
    const incidentType = data.incidentType || 'Safeguarding Concern';
    const site = !canAccessAllSites() 
      ? assignedSite 
      : (data.siteName || data.site || (siteFilter !== 'all' ? siteFilter : (assignedSite || allowedSites[0])));

    addEscalation({
      dateOfIncident: data.dateOfIncident || nowIso.slice(0, 10),
      suPortNassRef: data.suPortNassRef || '',
      suName,
      siteName: site,
      site,
      personReporting: data.personReporting || loggedInUserName,
      incidentType,
      incidentTitle: incidentType,
      wlIssued: data.wlIssued || 'No',
      reportedAuthorities: data.reportedAuthorities || 'Safeguarding Lead',
      incidentNotes: data.incidentNotes || '',
      incidentSummary: data.incidentNotes || '',
      actionTaken: data.actionTaken || '',
      immediateAction: data.actionTaken || '',
      status: (data.status as any) || 'Active',
      urgency: (data.urgency as any) || 'High',
      refNumber: data.suPortNassRef || '',
      dateTime: data.dateOfIncident || nowIso.slice(0, 10),
      reportedBy: data.personReporting || loggedInUserName,
      ...data,
      attachments: Array.isArray(data.attachments) ? data.attachments : []
    } as any);

    setIsCreateModalOpen(false);
  };

  const handleEditSubmit = (data: Partial<EscalationRecord>) => {
    if (!editingRecord) return;
    const blocked = escalationCloseBlockedReason(editingRecord, { ...editingRecord, ...data });
    if (blocked) throw new Error(blocked); // keeps the form open with the reason
    const site = data.siteName || data.site || editingRecord.siteName || editingRecord.site;
    const incidentType = data.incidentType || editingRecord.incidentType || 'Safeguarding Incident';

    updateEscalation(editingRecord.id, {
      ...editingRecord,
      ...data,
      site,
      siteName: site,
      incidentTitle: incidentType,
      incidentType,
      refNumber: data.suPortNassRef || editingRecord.suPortNassRef,
      dateTime: data.dateOfIncident || editingRecord.dateOfIncident,
      reportedBy: data.personReporting || editingRecord.personReporting,
      incidentSummary: data.incidentNotes || editingRecord.incidentNotes,
      immediateAction: data.actionTaken || editingRecord.actionTaken
    });

    setEditingRecord(null);
  };

  // Export handlers
  const calculateDateRangeCount = (startDate: string, endDate: string): number => {
    return escalations.filter(e => {
      const d = getDate(e);
      return (!startDate || d >= startDate) && (!endDate || d <= endDate);
    }).length;
  };

  // Base columns + every other saved field on the records (full record data)
  const escalationExportColumns = buildFullExportColumns(escalations, escalationExportColumnsBase);

  const getExportDataForScope = (scope: ExportScope, startDate?: string, endDate?: string) => {
    let sourceData = escalations;
    if (scope === 'selected') sourceData = filterBySelectedExportIds(sourceData);
    else if (scope === 'filtered') sourceData = sortedData;
    else if (scope === 'custom' && startDate && endDate) {
      sourceData = escalations.filter(e => {
        const d = getDate(e);
        return (!startDate || d >= startDate) && (!endDate || d <= endDate);
      });
    }

    return sourceData.map(e => ({
      dateOfIncident: getDate(e),
      siteName: getSiteName(e),
      suName: getSuName(e),
      suPortNassRef: getRef(e),
      personReporting: getPersonReporting(e),
      incidentType: getIncidentType(e),
      urgency: e.urgency || 'High',
      wlIssued: getWlIssued(e),
      reportedAuthorities: getReportedAuthorities(e),
      status: e.status || 'Active',
      actionTaken: getActionTaken(e),
      incidentNotes: getIncidentNotes(e)
    }));
  };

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
      ? escalationExportColumns.filter(c => selectedColumns.includes(c.id))
      : escalationExportColumns;
    const headers = cols.map(c => c.label);
    const rows = raw.map(row => cols.map(c => (row as any)[c.id] || ''));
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
      ? escalationExportColumns.filter(c => selectedColumns.includes(c.id))
      : escalationExportColumns;
    const headers = cols.map(c => c.label);
    const rows = raw.map(row => cols.map(c => (row as any)[c.id] || ''));

    if (format === 'csv') {
      exportTableToCsv({ filename: 'Safeguarding_Escalations_Log.xlsx', headers, rows });
    } else {
      exportTableToPdf({
        filename: 'Safeguarding_Escalations_Log.pdf',
        title: 'Escalations Log Report',
        headers,
        rows,
        orientation
      });
    }
  };

  const renderColumnCell = (col: TableColumnConfig<EscalationRecord>, item: EscalationRecord) => {
    if (col.renderCell) {
      return col.renderCell((item as any)[col.key], item);
    }

    let value = (item as any)[col.key];

    // Fallbacks for mapped attributes
    if (col.key === 'dateOfIncident') value = getDate(item);
    if (col.key === 'siteName') value = getSiteName(item);
    if (col.key === 'suName') value = getSuName(item);
    if (col.key === 'suPortNassRef') value = getRef(item);
    if (col.key === 'personReporting') value = getPersonReporting(item);
    if (col.key === 'incidentType') value = getIncidentType(item);
    if (col.key === 'wlIssued') value = getWlIssued(item);
    if (col.key === 'reportedAuthorities') value = getReportedAuthorities(item);
    if (col.key === 'incidentNotes') value = getIncidentNotes(item);
    if (col.key === 'actionTaken') value = getActionTaken(item);

    if (col.badgeColors && value) {
      const badgeClass = col.badgeColors[value] || 'bg-gray-100 text-gray-800';
      return (
        <span className={`inline-flex items-center px-2 py-0.5 rounded-xs text-[11px] font-semibold ${badgeClass}`}>
          {value}
        </span>
      );
    }

    if (col.key === 'suName') {
      return <span className="font-semibold text-[#242424]">{value || '—'}</span>;
    }

    if (col.key === 'suPortNassRef') {
      return <span className="font-mono text-[#0f766e]">{value || '—'}</span>;
    }

    if (col.type === 'date') {
      return <span className="font-mono text-[#323130]">{value || '—'}</span>;
    }

    if (col.key === 'incidentNotes' || col.key === 'actionTaken') {
      return (
        <div className="max-w-xs truncate text-[#323130]" title={value}>
          {value || '—'}
        </div>
      );
    }

    if (value === null || value === undefined || value === '') {
      return <span className="text-[#a19f9d]">—</span>;
    }

    return <ClampedText text={String(value)} />;
  };

  return (
    <div className="space-y-4">
      {/* Top Banner, Header, Actions & Filters in ONE unified section */}
      <div className="bg-white border border-[#e5e5e5] rounded-xs p-4 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-red-50 border border-red-200 text-red-600 rounded-xs">
              <Siren className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold text-[#242424] tracking-tight">
                  Escalations Log
                </h1>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-xs bg-red-100 text-[#a4262c] border border-red-200">
                  {sortedData.length} Records
                </span>
              </div>
              <p className="text-xs text-neutral-500">
                Log, track, and coordinate multi-agency safeguarding escalations across accommodation sites.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap sm:shrink-0 sm:whitespace-nowrap">
            {currentUserRole === 'Super Admin' && (
              <button
                type="button"
                onClick={() => setIsSchemaModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white hover:bg-[#f3f2f1] text-[#323130] border border-[#8a8886] rounded-xs shadow-xs transition-colors cursor-pointer"
                title="Super Admin: Customize table columns, headers, and fields"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#0d9488]" />
                <span>Customize Table</span>
              </button>
            )}

            <ExportDropdown
              moduleName="Escalations"
              totalRecordCount={escalations.length}
              filteredRecordCount={sortedData.length}
              defaultOrientation="landscape"
              dateRangeRecordCount={calculateDateRangeCount}
              availableColumns={escalationExportColumns}
              records={escalations}
              getPreviewData={getExportPreviewData}
              onExport={handlePerformExport}
            />

            <button
              onClick={() => setIsCreateModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#a4262c] hover:bg-[#8e2025] text-white rounded-xs shadow-2xs transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Log Urgent Escalation</span>
            </button>
          </div>
        </div>

        {/* Filter Bar integrated into the same card */}
        <div className="mt-4 pt-3 border-t border-[#f0f0f0] grid grid-cols-1 sm:grid-cols-4 gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search SU name, ref, site, notes..."
              value={searchQuery}
              onChange={e => { setSearchQuery(e.target.value); setCurrentPage(1); }}
              className="w-full pl-8 pr-2.5 py-1.5 bg-[#fbfbfa] border border-[#e5e5e5] rounded-xs text-xs focus:bg-white focus:border-[#0d9488] outline-hidden transition-all"
            />
          </div>

          <div>
            <select
              value={siteFilter}
              onChange={e => { setSiteFilter(e.target.value); setCurrentPage(1); }}
              disabled={!canAccessAllSites() && (allowedSites || []).length <= 1}
              className="w-full px-2.5 py-1.5 bg-[#fbfbfa] border border-[#e5e5e5] rounded-xs text-xs focus:bg-white focus:border-[#0d9488] outline-hidden transition-all"
            >
              {(canAccessAllSites() || (allowedSites && allowedSites.length > 1)) && (
                <option value="all">
                  {canAccessAllSites() ? `All Properties / Sites (${allowedSites.length})` : `All Assigned Sites (${allowedSites.length})`}
                </option>
              )}
              {allowedSites.map((s, idx) => (
                <option key={`${s}-${idx}`} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <div>
            <select
              value={wlFilter}
              onChange={e => { setWlFilter(e.target.value); setCurrentPage(1); }}
              className="w-full px-2.5 py-1.5 bg-[#fbfbfa] border border-[#e5e5e5] rounded-xs text-xs focus:bg-white focus:border-[#0d9488] outline-hidden transition-all"
            >
              <option value="all">All WL Statuses</option>
              <option value="Yes">Yes</option>
              <option value="No">No</option>
              <option value="Warning Letter Issued">Warning Letter Issued</option>
              <option value="Notice to Quit">Notice to Quit</option>
              <option value="N/A">N/A</option>
            </select>
          </div>

          <div>
            <select
              value={statusFilter}
              onChange={e => { setStatusFilter(e.target.value); setCurrentPage(1); }}
              className="w-full px-2.5 py-1.5 bg-[#fbfbfa] border border-[#e5e5e5] rounded-xs text-xs focus:bg-white focus:border-[#0d9488] outline-hidden transition-all"
            >
              <option value="all">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Under Investigation">Under Investigation</option>
              <option value="Awaiting Multi-Agency Review">Awaiting Review</option>
              <option value="Resolved">Resolved</option>
            </select>
          </div>
        </div>
      </div>

      {(openOnly || urgencyOnly) && (
        <IntentFilterBanner
          label={`Showing ${openOnly ? 'open (not Resolved) ' : ''}escalations${urgencyOnly ? ` with ${urgencyOnly} urgency` : ''}`}
          onClear={() => { setOpenOnly(false); setUrgencyOnly(''); setCurrentPage(1); }}
        />
      )}

      {/* Main Table in a SEPARATE card */}
      <div className="bg-white border border-[#e5e5e5] rounded-xs overflow-hidden shadow-2xs min-h-[520px] lg:min-h-[calc(100vh-270px)] flex flex-col justify-between">
        {isMobileCompactView ? (
          <div className="p-3 bg-neutral-50/50 flex-1 overflow-y-auto">
            <CompactRecordList
              data={paginatedData}
              emptyMessage="No escalation records found matching current filters."
              renderCard={(item, idx) => {
                const canEdit = canEditRecord(getSiteName(item));
                const canDelete = canDeleteRecord();
                const srNo = (currentPage - 1) * pageSize + idx + 1;

                return (
                  <CompactRecordCard
                    key={item.id}
                    id={item.id}
                    srNo={srNo}
                    title={getSuName(item) || 'Critical Incident'}
                    subtitle={getRef(item) ? `Port/NASS Ref: ${getRef(item)}` : undefined}
                    site={getSiteName(item)}
                    statusBadge={renderColumnCell({ key: 'status' } as any, item)}
                    fields={[
                      { label: 'Incident Type', value: item.incidentType },
                      { label: 'Urgency', value: item.urgency },
                      { label: 'Date', value: getDate(item) },
                      { label: 'Reported By', value: item.personReporting }
                    ]}
                    canEdit={canEdit}
                    canDelete={canDelete}
                    onView={() => setViewRecord(item)}
                    onEdit={canEdit ? () => setEditingRecord(item) : undefined}
                    onDelete={canDelete ? () => {
                      if (window.confirm(`Are you sure you want to delete escalation for ${getSuName(item)}?`)) {
                        deleteEscalation(item.id);
                      }
                    } : undefined}
                  />
                );
              }}
            />
          </div>
        ) : (
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left text-xs border-collapse min-w-[1250px]">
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
                {paginatedData.length === 0 ? (
                  <tr>
                    <td colSpan={visibleColumns.length + 1} className="py-12 text-center text-[#605e5c]">
                      <AlertOctagon className="w-8 h-8 mx-auto text-neutral-300 mb-2" />
                      <p className="font-semibold text-sm text-[#242424]">No escalation records found</p>
                      <p className="text-xs text-[#605e5c] mt-0.5">Click 'Log Urgent Escalation' to record a new critical safeguarding issue.</p>
                    </td>
                  </tr>
                ) : (
                  paginatedData.map(item => (
                    <tr key={item.id} className="hover:bg-[#f3f8fd] transition-colors">
                      {visibleColumns.map(col => (
                        <td key={String(col.key)} className="p-2.5">
                          {renderColumnCell(col, item)}
                        </td>
                      ))}
                      <td className="p-2.5 text-right whitespace-nowrap sticky right-0 bg-white/95 backdrop-blur-xs shadow-[-2px_0_4px_rgba(0,0,0,0.04)]">
                        <RowActions className="flex items-center justify-end gap-1.5">
                          <RecordExportButton record={item as any} />
                          <button
                            onClick={() => setViewRecord(item)}
                            className="p-1 hover:bg-[#edebe9] text-[#605e5c] hover:text-[#242424] rounded-xs transition-colors"
                            title="View Details"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {canEditRecord(getSiteName(item)) && (
                            <button
                              onClick={() => setEditingRecord(item)}
                              className="p-1 hover:bg-[#fdf3f4] text-[#a4262c] rounded-xs transition-colors"
                              title="Edit Escalation"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canDeleteRecord() && (
                            <button
                              onClick={() => {
                                if (window.confirm(`Are you sure you want to delete escalation for ${getSuName(item)}?`)) {
                                  deleteEscalation(item.id);
                                }
                              }}
                              className="p-1 hover:bg-[#fdf3f4] text-[#a4262c] rounded-xs transition-colors"
                              title="Delete Escalation"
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
        )}

        {/* Pagination */}
        <Pagination
          currentPage={currentPage}
          pageSize={pageSize}
          totalItems={sortedData.length}
          onPageChange={setCurrentPage}
          onPageSizeChange={size => { setPageSize(size); setCurrentPage(1); }}
        />
      </div>

      {/* Dynamic Create Modal */}
      <DynamicRecordFormModal<EscalationRecord>
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Log Urgent Safeguarding Escalation"
        columns={columns}
        initialValues={{
          dateOfIncident: new Date().toISOString().slice(0, 10),
          suPortNassRef: '',
          suName: '',
          siteName: (!canAccessAllSites() && (allowedSites || []).length <= 1) ? (assignedSite || (allowedSites && allowedSites[0])) : (siteFilter !== 'all' ? siteFilter : ((allowedSites && allowedSites[0]) || assignedSite)),
          site: (!canAccessAllSites() && (allowedSites || []).length <= 1) ? (assignedSite || (allowedSites && allowedSites[0])) : (siteFilter !== 'all' ? siteFilter : ((allowedSites && allowedSites[0]) || assignedSite)),
          personReporting: loggedInUserName,
          incidentType: 'Safeguarding Concern',
          wlIssued: 'No',
          reportedAuthorities: 'Safeguarding Lead, Local Social Services',
          incidentNotes: '',
          actionTaken: '',
          status: 'Active',
          urgency: 'High'
        }}
        onSubmit={handleCreateSubmit}
        submitLabel="Log Escalation"
      />

      {/* Dynamic Edit Modal */}
      {editingRecord && (
        <DynamicRecordFormModal<EscalationRecord>
          isOpen={Boolean(editingRecord)}
          onClose={() => setEditingRecord(null)}
          title={`Edit Escalation - ${getSuName(editingRecord)}`}
          columns={columns}
          initialValues={{
            ...editingRecord,
            dateOfIncident: getDate(editingRecord),
            suName: getSuName(editingRecord),
            suPortNassRef: getRef(editingRecord),
            siteName: getSiteName(editingRecord),
            site: getSiteName(editingRecord),
            personReporting: getPersonReporting(editingRecord),
            incidentType: getIncidentType(editingRecord),
            wlIssued: getWlIssued(editingRecord),
            reportedAuthorities: getReportedAuthorities(editingRecord),
            incidentNotes: getIncidentNotes(editingRecord),
            actionTaken: getActionTaken(editingRecord)
          }}
          onSubmit={handleEditSubmit}
          submitLabel="Save Changes"
        />
      )}

      {/* Dynamic View Details Modal */}
      {viewRecord && (
        <DynamicRecordViewModal<EscalationRecord>
          isOpen={Boolean(viewRecord)}
          onClose={() => setViewRecord(null)}
          title={`Safeguarding Escalation Details - ${getSuName(viewRecord)}`}
          columns={columns}
          record={{
            ...viewRecord,
            dateOfIncident: getDate(viewRecord),
            suName: getSuName(viewRecord),
            suPortNassRef: getRef(viewRecord),
            siteName: getSiteName(viewRecord),
            site: getSiteName(viewRecord),
            personReporting: getPersonReporting(viewRecord),
            incidentType: getIncidentType(viewRecord),
            wlIssued: getWlIssued(viewRecord),
            reportedAuthorities: getReportedAuthorities(viewRecord),
            incidentNotes: getIncidentNotes(viewRecord),
            actionTaken: getActionTaken(viewRecord)
          }}
          onEdit={() => {
            const rec = viewRecord;
            setViewRecord(null);
            setEditingRecord(rec);
          }}
          canEdit={canEditRecord(getSiteName(viewRecord))}
        />
      )}

      {/* Super Admin Table Schema Customizer Modal */}
      <TableSchemaEditorModal<EscalationRecord>
        isOpen={isSchemaModalOpen}
        onClose={() => setIsSchemaModalOpen(false)}
        moduleTitle="Escalations Log"
        columns={columns}
        onSaveColumns={saveColumns}
        onResetToDefault={resetToDefault}
        currentUserRole={currentUserRole}
      />
    </div>
  );
};
