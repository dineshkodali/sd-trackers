import React, { useState, useMemo, useEffect, useRef } from 'react';
import { filterBySelectedExportIds, pickExportRecords } from '../../utils/exportSelection';
import { buildFullExportColumns, exportCellValue, extendColMapWithFullColumns } from '../../utils/fullRecordExport';
import { BulkActionToolbar } from '../common/BulkActionToolbar';
import { IconTool as Wrench, IconAlertTriangle as AlertTriangle, IconCircleCheck as CheckCircle2, IconClock as Clock, IconPlus as Plus, IconTrash as Trash2, IconEdit as Edit3, IconSearch as Search, IconX as X, IconBook as BookOpen, IconFlame as Flame, IconHammer as Hammer, IconEye as Eye, IconArrowsSort as ArrowUpDown, IconArrowUp as ArrowUp, IconArrowDown as ArrowDown, IconAdjustmentsHorizontal as SlidersHorizontal } from '@tabler/icons-react';
import { useApp } from '../../context/AppContext';
import { MAINTENANCE_PRIORITY_RULES, canonicalTimescale, normalizePriority, calculateDueDate, getPriorityRule, getSlaInfo, slaLabel, formatDuration, nowTime, DUE_SOON_HOURS, isMaintenanceClosed, closingTimer, overdueDuration, closeBlockedReason, createBlockedReason } from '../../utils/maintenancePriority';
import { useNavigationIntent } from '../../hooks/useNavigationIntent';
import { IntentFilterBanner } from '../common/IntentFilterBanner';
import { MaintenanceRecord, MaintenancePriority, DefectStatus, MaintenanceAction } from '../../types';
import { MAINTENANCE_CRITERIA_LIST, MaintenanceCriteria } from '../../data/maintenanceCriteria';
import { Pagination } from '../common/Pagination';
import { CompactRecordCard, CompactRecordList } from '../common/CompactRecordCards';
import { exportTableToPdf } from '../../utils/pdfExport';
import { exportTableToCsv } from '../../utils/csvExport';
import { ExportDropdown } from '../common/ExportDropdown';
import { ExportColumnOption, ExportFormat, ExportScope, ExportOrientation } from '../common/ExportModal';
import { saveFormDraft, loadFormDraft, clearFormDraft, formatDraftTime } from '../../utils/autoSave';
import { DynamicRecordFormModal } from '../common/DynamicRecordFormModal';
import { DynamicRecordViewModal } from '../common/DynamicRecordViewModal';
import { TableSchemaEditorModal } from '../common/TableSchemaEditorModal';
import { maintenanceTableConfig } from '../../config/trackerTableConfigs';
import { useTableSchema } from '../../hooks/useTableSchema';
import { TableColumnConfig } from '../../types/tableSchema';
import { RecordExportButton } from '../common/RecordExportButton';
import { RowActions } from '../common/RowActions';

const DRAFT_KEY_MAINTENANCE_CREATE = 'maintenance_tracker_create';
const getDraftKeyMaintenanceEdit = (id: string) => `maintenance_tracker_edit_${id}`;

const maintenanceExportColumnsBase: ExportColumnOption[] = [
  { id: 'date', label: 'Report Date' },
  { id: 'priority', label: 'Priority Category' },
  { id: 'priorityTimeScale', label: 'Timescale' },
  { id: 'location', label: 'Location' },
  { id: 'site', label: 'Hotel / Site' },
  { id: 'room', label: 'Room / Unit' },
  { id: 'criteriaCode', label: 'HO Criteria Code' },
  { id: 'description', label: 'Defect Description' },
  { id: 'raisedBy', label: 'Raised By' },
  { id: 'closeDueDate', label: 'Complete By' },
  { id: 'slaStatus', label: 'Complete By Status' },
  { id: 'closingTimer', label: 'Closing Timer' },
  { id: 'overdueDuration', label: 'Overdue Duration' },
  { id: 'beforeImageCount', label: 'Before Pictures' },
  { id: 'afterImageCount', label: 'After Pictures' },
  { id: 'defectStatus', label: 'Defect Status' },
  { id: 'action', label: 'Action' },
  { id: 'progress', label: 'Progress Details' },
  { id: 'actualClosedDate', label: 'Actual Closed Date' },
  { id: 'notes', label: 'Notes' }
];

export const MaintenanceTrackerView: React.FC = () => {
  const {
    defaultSiteFilter,
    maintenanceRecords,
    addMaintenanceRecord,
    updateMaintenanceRecord,
    deleteMaintenanceRecord,
    allowedSites,
    canAccessAllSites,
    isSitePermitted,
    assignedSite,
    canEditRecord,
    canDeleteRecord,
    canCreateRecord,
    getFieldOptions,
    globalSearchFilter,
    setGlobalSearchFilter,
    currentUserName,
    currentUserRole,
    authProfile,
    isMobileCompactView
  , requestConfirmation } = useApp();

  const loggedInUserName = authProfile?.name || authProfile?.email?.split('@')[0] || currentUserName || (currentUserRole ? `${currentUserRole} (User)` : 'Duty Officer');

  const getRaisedBy = (r: MaintenanceRecord) => {
    const rep = r.raisedBy || (r as any).reportedBy;
    if (!rep || rep === 'Site Duty Officer' || rep === 'Duty Worker' || rep === 'Duty Lead Officer' || rep === 'Duty Lead') {
      return loggedInUserName;
    }
    return rep;
  };

  const defectStatusOptions = useMemo(() => getFieldOptions('maintenanceStatuses'), [getFieldOptions]);

  // Filters
  const [siteFilter, setSiteFilter] = useState<string>(defaultSiteFilter);
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [actionFilter, setActionFilter] = useState<string>('all');
  const [slaFilter, setSlaFilter] = useState<string>('all');
  // Set when this page was opened from a link asking for open defects only (not Completed, not Closed).
  const [openOnly, setOpenOnly] = useState<boolean>(false);

  // The clock the Complete By status is measured against; refreshed every minute so a defect
  // turns overdue on screen without a reload.
  const [now, setNow] = useState<Date>(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Sync with active property switcher in Header
  useEffect(() => {
    setSiteFilter(defaultSiteFilter);
  }, [defaultSiteFilter]);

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


  // Sync with global header search
  useEffect(() => {
    if (globalSearchFilter) {
      setSearchQuery(globalSearchFilter);
      setGlobalSearchFilter('');
    }
  }, [globalSearchFilter, setGlobalSearchFilter]);

  // Dynamic Table Schema & Columns (Local persistence with fallback to trackerTableConfigs)
  const {
    columns: maintenanceColumns,
    tableColumns: visibleMaintenanceColumns,
    saveColumns: handleSaveMaintenanceColumns,
    resetToDefault: handleResetMaintenanceColumns
  } = useTableSchema<MaintenanceRecord>('maintenance', maintenanceTableConfig);

  const [isSchemaEditorOpen, setIsSchemaEditorOpen] = useState<boolean>(false);

  // Pagination
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);

  // Modals & Drawers
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<MaintenanceRecord | null>(null);
  const [viewRecord, setViewRecord] = useState<MaintenanceRecord | null>(null);
  const [isCriteriaGuideOpen, setIsCriteriaGuideOpen] = useState(false);
  const [selectedCriteriaSection, setSelectedCriteriaSection] = useState<string>('all');

  // Form state for new ticket
  const initialFormState = {
    site: allowedSites[0] || 'Brit Hotel',
    room: '',
    location: '',
    criteriaCode: '',
    priority: 'CAT 1' as MaintenancePriority,
    priorityTimeScale: 'Up to 4 Hours',
    description: '',
    raisedBy: loggedInUserName,
    closeDueDate: calculateDueDate('CAT 1'),
    defectStatus: 'In Process' as DefectStatus,
    action: 'Open' as MaintenanceAction,
    progress: 'Reported - Assessing issue',
    notes: ''
  };

  const [formData, setFormData] = useState(initialFormState);

  useEffect(() => {
    if (loggedInUserName && (formData.raisedBy === 'Site Duty Officer' || !formData.raisedBy)) {
      setFormData(prev => ({ ...prev, raisedBy: loggedInUserName }));
    }
  }, [loggedInUserName]);

  // Auto-save state for Create modal
  const [createDraftRestoredAt, setCreateDraftRestoredAt] = useState<string | null>(null);
  const [createLastSavedTime, setCreateLastSavedTime] = useState<string | null>(null);
  const isCreateInitializedRef = useRef<boolean>(false);

  // Auto-save state for Edit modal
  const [editDraftRestoredAt, setEditDraftRestoredAt] = useState<string | null>(null);
  const [editLastSavedTime, setEditLastSavedTime] = useState<string | null>(null);
  const isEditInitializedRef = useRef<boolean>(false);

  // Restore create draft when Create Modal opens
  useEffect(() => {
    if (isCreateModalOpen) {
      isCreateInitializedRef.current = false;
      const draft = loadFormDraft<typeof formData>(DRAFT_KEY_MAINTENANCE_CREATE);
      if (draft && draft.data) {
        const d = draft.data;
        const hasContent = Boolean(
          (d.description && d.description.trim()) ||
          (d.room && d.room.trim()) ||
          (d.location && d.location.trim()) ||
          (d.notes && d.notes.trim()) ||
          (d.criteriaCode && d.criteriaCode.trim())
        );

        if (hasContent) {
          setFormData(prev => ({
            ...prev,
            ...d
          }));
          setCreateDraftRestoredAt(draft.savedAt);
          setCreateLastSavedTime(formatDraftTime(draft.savedAt));
        }
      }
      setTimeout(() => {
        isCreateInitializedRef.current = true;
      }, 100);
    } else {
      setCreateDraftRestoredAt(null);
    }
  }, [isCreateModalOpen]);

  // Auto-save create form when inputs change
  useEffect(() => {
    if (!isCreateModalOpen || !isCreateInitializedRef.current) return;

    const hasContent = Boolean(
      formData.description.trim() ||
      formData.room.trim() ||
      formData.location.trim() ||
      formData.notes.trim() ||
      formData.criteriaCode.trim()
    );

    if (hasContent) {
      saveFormDraft(DRAFT_KEY_MAINTENANCE_CREATE, formData);
      setCreateLastSavedTime(formatDraftTime(new Date().toISOString()));
    }
  }, [isCreateModalOpen, formData]);

  // Restore edit draft when Editing Record opens
  useEffect(() => {
    if (editingRecord) {
      isEditInitializedRef.current = false;
      const draft = loadFormDraft<MaintenanceRecord>(getDraftKeyMaintenanceEdit(editingRecord.id));
      if (draft && draft.data) {
        const d = draft.data;
        const hasDifferences = (
          d.defectStatus !== editingRecord.defectStatus ||
          d.action !== editingRecord.action ||
          d.progress !== editingRecord.progress ||
          d.notes !== editingRecord.notes ||
          d.actualClosedDate !== editingRecord.actualClosedDate
        );
        if (hasDifferences) {
          setEditingRecord(prev => prev ? ({ ...prev, ...d }) : null);
          setEditDraftRestoredAt(draft.savedAt);
          setEditLastSavedTime(formatDraftTime(draft.savedAt));
        }
      }
      setTimeout(() => {
        isEditInitializedRef.current = true;
      }, 100);
    } else {
      setEditDraftRestoredAt(null);
    }
  }, [editingRecord?.id]);

  // Auto-save edit form when inputs change
  useEffect(() => {
    if (!editingRecord || !isEditInitializedRef.current) return;
    saveFormDraft(getDraftKeyMaintenanceEdit(editingRecord.id), editingRecord);
    setEditLastSavedTime(formatDraftTime(new Date().toISOString()));
  }, [editingRecord]);

  const handleDiscardCreateDraft = () => {
    clearFormDraft(DRAFT_KEY_MAINTENANCE_CREATE);
    setFormData(initialFormState);
    setCreateDraftRestoredAt(null);
    setCreateLastSavedTime(null);
  };

  const handleRevertEditDraft = () => {
    if (!editingRecord) return;
    clearFormDraft(getDraftKeyMaintenanceEdit(editingRecord.id));
    const original = maintenanceRecords.find(r => r.id === editingRecord.id);
    if (original) {
      setEditingRecord({ ...original });
    }
    setEditDraftRestoredAt(null);
    setEditLastSavedTime(null);
  };

  // Opened from a link (e.g. the operations dashboard): apply its filters, replacing the page's own so the
  // rows match the number that was clicked, and open the record if one was named.
  useNavigationIntent('maintenance', intent => {
    const f = intent.filters;
    setSlaFilter(f.sla || 'all');
    setPriorityFilter(f.priority || 'all');
    setOpenOnly(f.open === '1');
    setStatusFilter('all');
    setActionFilter('all');
    setSearchQuery('');
    setCurrentPage(1);
    if (intent.recordId) {
      const target = maintenanceRecords.find(r => r.id === intent.recordId);
      if (target) setViewRecord(target);
    }
  });

  // Filtered maintenance list
  const filteredRecords = useMemo(() => {
    return maintenanceRecords.filter(item => {
      if (!isSitePermitted(item.site, siteFilter)) return false;
      if (openOnly && isMaintenanceClosed(item)) return false;
      if (priorityFilter !== 'all' && item.priority !== priorityFilter) return false;
      if (statusFilter !== 'all' && item.defectStatus !== statusFilter) return false;
      if (actionFilter !== 'all' && item.action !== actionFilter) return false;
      if (slaFilter !== 'all' && getSlaInfo(item, now).state !== slaFilter) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        return (
          (item.description || '').toLowerCase().includes(q) ||
          (item.location || '').toLowerCase().includes(q) ||
          (item.raisedBy || '').toLowerCase().includes(q) ||
          (typeof item.criteriaCode === 'string' && item.criteriaCode.toLowerCase().includes(q)) ||
          (item.progress || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [maintenanceRecords, siteFilter, priorityFilter, statusFilter, actionFilter, slaFilter, openOnly, now, searchQuery]);

  // Sort State
  const [sortField, setSortField] = useState<keyof MaintenanceRecord>('date');
  const [sortAsc, setSortAsc] = useState<boolean>(false);

  const handleSort = (field: keyof MaintenanceRecord) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  // Sort filtered records
  const sortedRecords = useMemo(() => {
    return [...filteredRecords].sort((a, b) => {
      let valA: any = a[sortField] ?? '';
      let valB: any = b[sortField] ?? '';
      if (typeof valA === 'string') valA = valA.toLowerCase();
      if (typeof valB === 'string') valB = valB.toLowerCase();
      if (valA < valB) return sortAsc ? -1 : 1;
      if (valA > valB) return sortAsc ? 1 : -1;
      return 0;
    });
  }, [filteredRecords, sortField, sortAsc]);

  // Pagination slice
  const paginatedRecords = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedRecords.slice(start, start + pageSize);
  }, [sortedRecords, currentPage, pageSize]);

  // Overall statistics
  const stats = useMemo(() => {
    const total = filteredRecords.length;
    const cat1Emergency = filteredRecords.filter(r => normalizePriority(r.priority) === 'CAT 1' && r.defectStatus !== 'Completed').length;
    const cat2Open = filteredRecords.filter(r => normalizePriority(r.priority) === 'CAT 2' && r.defectStatus !== 'Completed').length;
    const cat3Open = filteredRecords.filter(r => normalizePriority(r.priority) === 'CAT 3' && r.defectStatus !== 'Completed').length;
    const inProcess = filteredRecords.filter(r => r.defectStatus === 'In Process').length;
    const completed = filteredRecords.filter(r => r.defectStatus === 'Completed').length;
    const openActions = filteredRecords.filter(r => r.action === 'Open').length;
    const sla = filteredRecords.map(r => getSlaInfo(r, now).state);
    const overdue = sla.filter(x => x === 'overdue').length;
    const dueSoon = sla.filter(x => x === 'due-soon').length;
    const completedLate = sla.filter(x => x === 'completed-late').length;
    return { total, cat1Emergency, cat2Open, cat3Open, inProcess, completed, openActions, overdue, dueSoon, completedLate };
  }, [filteredRecords, now]);

  // When selecting criteria in create form
  const handleSelectCriteria = (c: MaintenanceCriteria) => {
    const priority: MaintenancePriority = c.category === 'CAT 1' ? 'CAT 1' : c.category === 'CAT 2' ? 'CAT 2' : 'CAT 3';
    setFormData(prev => ({
      ...prev,
      criteriaCode: c.code,
      priority,
      priorityTimeScale: getPriorityRule(priority)!.timescale,
      description: `${c.code} - ${c.title}`,
      closeDueDate: calculateDueDate(priority)
    }));
  };

  const handlePriorityChange = (newPriority: MaintenancePriority) => {
    const rule = getPriorityRule(newPriority);
    setFormData(prev => ({
      ...prev,
      priority: newPriority,
      priorityTimeScale: rule?.timescale || prev.priorityTimeScale,
      closeDueDate: calculateDueDate(newPriority)
    }));
  };

  const handleSubmitCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const today = new Date().toISOString().slice(0, 10);
    const fullLocation = formData.room ? `${formData.site} - ${formData.room}` : `${formData.site} - ${formData.location || 'General Premises'}`;

    addMaintenanceRecord({
      date: today,
      priority: formData.priority,
      priorityTimeScale: formData.priorityTimeScale,
      location: fullLocation,
      site: formData.site,
      room: formData.room,
      description: formData.description,
      criteriaCode: formData.criteriaCode || undefined,
      raisedBy: formData.raisedBy || loggedInUserName,
      closeDueDate: formData.closeDueDate,
      defectStatus: formData.defectStatus,
      action: formData.action,
      progress: formData.progress,
      notes: formData.notes
    });

    clearFormDraft(DRAFT_KEY_MAINTENANCE_CREATE);
    setCreateDraftRestoredAt(null);
    setCreateLastSavedTime(null);
    setIsCreateModalOpen(false);
    // Reset form
    setFormData(initialFormState);
  };

  const handleUpdateRecord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRecord) return;

    const isCompleting = editingRecord.defectStatus === 'Completed' || editingRecord.action === 'Closed';
    const actualClosedDate = isCompleting && !editingRecord.actualClosedDate
      ? new Date().toISOString().slice(0, 10)
      : editingRecord.actualClosedDate;

    updateMaintenanceRecord(editingRecord.id, {
      ...editingRecord,
      actualClosedDate,
      actualClosedTime: isCompleting && !editingRecord.actualClosedDate && !editingRecord.actualClosedTime ? nowTime() : editingRecord.actualClosedTime
    });

    clearFormDraft(getDraftKeyMaintenanceEdit(editingRecord.id));
    setEditDraftRestoredAt(null);
    setEditLastSavedTime(null);
    setEditingRecord(null);
  };

  const handleQuickClose = (record: MaintenanceRecord) => {
    const today = new Date().toISOString().slice(0, 10);
    updateMaintenanceRecord(record.id, {
      defectStatus: 'Completed',
      action: 'Closed',
      actualClosedDate: today,
      actualClosedTime: nowTime(),
      progress: 'Work Completed & Inspected'
    });
  };

  const getExportDataForScope = (scope: ExportScope, startDate?: string, endDate?: string) => {
    if (scope === 'selected') return filterBySelectedExportIds(maintenanceRecords);

    if (scope === 'filtered') return sortedRecords;
    if (scope === 'custom' && startDate && endDate) {
      return maintenanceRecords.filter(r => r.date >= startDate && r.date <= endDate);
    }
    return maintenanceRecords;
  };

  const getExportColumnMap = (): Record<string, { label: string; getValue: (r: MaintenanceRecord) => string | number }> => ({
    date: { label: 'Date', getValue: r => r.date },
    priority: { label: 'Priority', getValue: r => r.priority },
    priorityTimeScale: { label: 'Timescale', getValue: r => r.priorityTimeScale },
    location: { label: 'Location', getValue: r => r.location || '—' },
    site: { label: 'Site / Hotel', getValue: r => r.site || '—' },
    room: { label: 'Room', getValue: r => r.room || '—' },
    criteriaCode: { label: 'Criteria', getValue: r => r.criteriaCode || '—' },
    description: { label: 'Description', getValue: r => r.description },
    raisedBy: { label: 'Raised By', getValue: r => r.raisedBy },
    closeDueDate: { label: 'Complete By', getValue: r => r.closeDueDate || '—' },
    slaStatus: { label: 'Complete By Status', getValue: r => slaLabel(getSlaInfo(r, now)) },
    closingTimer: { label: 'Closing Timer', getValue: r => closingTimer(r, now).label },
    overdueDuration: { label: 'Overdue Duration', getValue: r => overdueDuration(r, now).label },
    beforeImageCount: { label: 'Before Pictures', getValue: r => (r.beforeImages || []).length },
    afterImageCount: { label: 'After Pictures', getValue: r => (r.afterImages || []).length },
    defectStatus: { label: 'Defect Status', getValue: r => r.defectStatus },
    action: { label: 'Action', getValue: r => r.action },
    progress: { label: 'Progress', getValue: r => r.progress || '—' },
    actualClosedDate: { label: 'Closed Date', getValue: r => r.actualClosedDate || '—' },
    notes: { label: 'Notes', getValue: r => r.notes || '—' }
  });

  // Base columns + every other saved field on the records (full record data)
  const maintenanceExportColumns = buildFullExportColumns(maintenanceRecords, maintenanceExportColumnsBase);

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
    const dataToExport = getExportDataForScope(scope, startDate, endDate);
    const colMap = extendColMapWithFullColumns(getExportColumnMap(), maintenanceExportColumns);
    const cols = selectedColumns && selectedColumns.length > 0
      ? selectedColumns
      : maintenanceExportColumns.map(c => c.id);
    const activeCols = cols.filter(c => colMap[c]);
    const headers = activeCols.map(c => colMap[c].label);
    const rows = dataToExport.map(r => activeCols.map(c => colMap[c].getValue(r)));
    return { headers, rows };
  };

  const handlePerformExport = ({
    format,
    scope,
    orientation,
    startDate,
    endDate,
    selectedColumns,
    isCompact
  }: {
    format: ExportFormat;
    scope: ExportScope;
    orientation: ExportOrientation;
    startDate?: string;
    endDate?: string;
    selectedColumns?: string[];
    isCompact?: boolean;
  }) => {
    const dataToExport = getExportDataForScope(scope, startDate, endDate);
    const colMap = extendColMapWithFullColumns(getExportColumnMap(), maintenanceExportColumns);
    const cols = selectedColumns && selectedColumns.length > 0
      ? selectedColumns
      : maintenanceExportColumns.map(c => c.id);
    const activeCols = cols.filter(c => colMap[c]);
    const headers = activeCols.map(c => colMap[c].label);
    const rows = dataToExport.map(r => activeCols.map(c => colMap[c].getValue(r)));

    if (format === 'csv') {
      exportTableToCsv({
        filename: `Maintenance-Tracker-${scope}-${new Date().toISOString().slice(0, 10)}.xlsx`,
        headers,
        rows
      });
    } else {
      exportTableToPdf({
        title: 'Facility Maintenance & Defect Timescale Compliance Report',
        subtitle: 'Statutory habitability, CAT 1-3 defects, resolution timescales, and progress notes.',
        filename: `Maintenance-Tracker-${scope}-${new Date().toISOString().slice(0, 10)}.pdf`,
        headers,
        rows,
        orientation,
        isCompact,
        metadata: [
          { label: 'Site Scope', value: siteFilter === 'all' ? 'All Permitted Sites' : siteFilter },
          { label: 'Priority Filter', value: priorityFilter },
          { label: 'Defect Status', value: statusFilter },
          { label: 'Action Filter', value: actionFilter },
          { label: 'Complete By Filter', value: slaFilter },
          { label: 'Export Scope', value: scope === 'all' ? 'All Records' : scope === 'filtered' ? 'Current Filtered View' : `${startDate} to ${endDate}` },
          { label: 'Page Layout', value: orientation },
          { label: 'Total Defects', value: dataToExport.length }
        ]
      });
    }
  };

  const calculateDateRangeCount = (start: string, end: string) => {
    return maintenanceRecords.filter(r => r.date >= start && r.date <= end).length;
  };

  // Badge styles for priority
  const getPriorityBadge = (priority: MaintenancePriority) => {
    switch (normalizePriority(priority)) {
      case 'CAT 1':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-red-100 text-red-800 border border-red-200">
            <Flame className="w-3 h-3 text-red-600" />
            Cat 1 (Up to 4 Hours)
          </span>
        );
      case 'CAT 2':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-yellow-100 text-yellow-800 border border-yellow-300">
            <AlertTriangle className="w-3 h-3 text-yellow-600" />
            Cat 2
          </span>
        );
      case 'CAT 3':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-teal-50 text-blue-800 border border-teal-200">
            <Hammer className="w-3 h-3 text-blue-600" />
            Cat 3 (Up to 28 Working Days)
          </span>
        );
      default:
        return <span>{priority}</span>;
    }
  };

  const getDefectStatusBadge = (status: DefectStatus) => {
    if (status === 'Completed') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800">
          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
          Completed
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-sky-100 text-sky-800">
        <Clock className="w-3 h-3 text-sky-600" />
        In Process
      </span>
    );
  };

  const getActionBadge = (action: MaintenanceAction) => {
    if (action === 'Closed') {
      return (
        <span className="px-2 py-0.5 text-[11px] font-medium bg-neutral-100 text-neutral-600 rounded">
          Closed
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200 rounded">
        Open
      </span>
    );
  };

  const criteriaSections = [
    { id: 'all', label: 'All Standards (71 Criteria)' },
    { id: 'B.2', label: 'B.2 Safe Accommodation (CAT-1, 4h)' },
    { id: 'B.3', label: 'B.3 Habitable Accommodation (CAT-1, 4h)' },
    { id: 'B.4', label: 'B.4 Fit for Purpose - Accommodation (CAT-2, 5d)' },
    { id: 'B.4.2', label: 'B.4.2 Decorative & Cleaning (CAT-3, 21d)' },
    { id: 'B.5', label: 'B.5 Disabled Persons (CAT-3, 21d)' },
    { id: 'B.6', label: 'B.6 Public Areas (CAT-3, 21d)' }
  ];

  const filteredCriteria = useMemo(() => {
    if (selectedCriteriaSection === 'all') return MAINTENANCE_CRITERIA_LIST;
    return MAINTENANCE_CRITERIA_LIST.filter(c => c.section === selectedCriteriaSection);
  }, [selectedCriteriaSection]);

  // Complete By time with where the defect stands against it
  const renderCompleteBy = (item: MaintenanceRecord) => {
    const info = getSlaInfo(item, now);
    const pill = 'ml-1.5 text-[9px] font-bold px-1 py-0.5 rounded';
    return (
      <span className="inline-flex items-center whitespace-nowrap" title={slaLabel(info)}>
        <span className={`font-mono text-[11px] ${info.state === 'overdue' ? 'text-red-800 font-bold' : 'text-neutral-700'}`}>
          {item.closeDueDate || '—'}
        </span>
        {info.state === 'overdue' && <span className={`${pill} bg-red-100 text-red-800`}>OVERDUE {formatDuration(info.ms!)}</span>}
        {info.state === 'due-soon' && <span className={`${pill} bg-amber-100 text-amber-800`}>DUE IN {formatDuration(info.ms!)}</span>}
        {info.state === 'completed-late' && <span className={`${pill} bg-neutral-200 text-neutral-700`}>LATE {formatDuration(info.ms!)}</span>}
      </span>
    );
  };

  const renderColumnCell = (col: TableColumnConfig<MaintenanceRecord>, item: MaintenanceRecord) => {
    const val = (item as any)[col.key];

    if (col.renderCell) {
      return col.renderCell(val, item);
    }

    if (col.key === 'date') {
      return <span className="font-mono text-[11px] text-neutral-700">{item.date}</span>;
    }

    if (col.key === 'priority') {
      return getPriorityBadge(item.priority);
    }

    if (col.key === 'priorityTimeScale') {
      return (
        <span className="px-2 py-0.5 bg-neutral-100 rounded text-[11px] font-medium text-neutral-700">
          {item.priorityTimeScale || '—'}
        </span>
      );
    }

    if (col.key === 'location') {
      return (
        <div>
          <div className="font-semibold text-neutral-800">{item.location}</div>
          <div className="text-[10px] text-neutral-500">{item.site}</div>
        </div>
      );
    }

    if (col.key === 'site') {
      return <span className="font-medium text-neutral-800">{item.site}</span>;
    }

    if (col.key === 'room') {
      return <span className="font-mono text-[11px] text-neutral-700">{item.room || '—'}</span>;
    }

    if (col.key === 'criteriaCode') {
      return item.criteriaCode ? (
        <span className="inline-block text-[10px] font-mono font-semibold bg-neutral-100 text-neutral-700 px-1.5 py-0.2 rounded">
          Standard {item.criteriaCode}
        </span>
      ) : <span className="text-neutral-400 font-mono text-[11px]">—</span>;
    }

    if (col.key === 'description') {
      return (
        <div className="max-w-[260px]">
          <div className="text-neutral-900 font-medium line-clamp-2" title={item.description}>
            {item.description}
          </div>
        </div>
      );
    }

    if (col.key === 'raisedBy') {
      return <span className="text-neutral-700">{getRaisedBy(item)}</span>;
    }

    if (col.key === 'closeDueDate') {
      return renderCompleteBy(item);
    }

    if (col.key === 'defectStatus') {
      return canEditRecord(item.site) ? (
        <select
          value={item.defectStatus}
          onChange={e => {
            const newStatus = e.target.value as DefectStatus;
            updateMaintenanceRecord(item.id, {
              defectStatus: newStatus,
              action: newStatus === 'Completed' ? 'Closed' : item.action,
              actualClosedDate: newStatus === 'Completed' ? (item.actualClosedDate || new Date().toISOString().slice(0, 10)) : item.actualClosedDate,
              actualClosedTime: newStatus === 'Completed' && !item.actualClosedDate && !item.actualClosedTime ? nowTime() : item.actualClosedTime
            });
          }}
          className={`px-2 py-0.5 text-[11px] font-semibold rounded border cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#0078d4] ${
            item.defectStatus === 'Completed'
              ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
              : 'bg-sky-100 text-sky-800 border-sky-300'
          }`}
          title="Click to update defect status"
        >
          <option value="In Process" className="bg-white text-neutral-900 font-normal">In Process</option>
          <option value="Completed" className="bg-white text-neutral-900 font-normal">Completed</option>
        </select>
      ) : (
        getDefectStatusBadge(item.defectStatus)
      );
    }

    if (col.key === 'action') {
      return canEditRecord(item.site) ? (
        <select
          value={item.action}
          onChange={e => {
            const newAction = e.target.value as MaintenanceAction;
            updateMaintenanceRecord(item.id, {
              action: newAction,
              defectStatus: newAction === 'Closed' ? 'Completed' : item.defectStatus,
              actualClosedDate: newAction === 'Closed' ? (item.actualClosedDate || new Date().toISOString().slice(0, 10)) : item.actualClosedDate,
              actualClosedTime: newAction === 'Closed' && !item.actualClosedDate && !item.actualClosedTime ? nowTime() : item.actualClosedTime
            });
          }}
          className={`px-2 py-0.5 text-[11px] font-semibold rounded border cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#0078d4] ${
            item.action === 'Closed'
              ? 'bg-neutral-100 text-neutral-700 border-neutral-300'
              : 'bg-amber-100 text-amber-800 border-amber-300'
          }`}
          title="Click to update action status"
        >
          <option value="Open" className="bg-white text-neutral-900 font-normal">Open</option>
          <option value="Closed" className="bg-white text-neutral-900 font-normal">Closed</option>
        </select>
      ) : (
        getActionBadge(item.action)
      );
    }

    if (col.key === 'progress') {
      return (
        <div className="text-[11px] text-neutral-800 font-medium">
          {item.progress}
        </div>
      );
    }

    if (col.key === 'actualClosedDate') {
      return (
        <span className="font-mono text-[11px] text-neutral-600">
          {item.actualClosedDate || <span className="text-neutral-400">—</span>}
        </span>
      );
    }

    if (col.key === 'notes') {
      return (
        <div className="text-[11px] text-neutral-600 max-w-[200px] truncate" title={item.notes}>
          {item.notes || '—'}
        </div>
      );
    }

    if (col.badgeColors && col.badgeColors[val]) {
      return (
        <span className={`px-2 py-0.5 text-[10px] font-semibold rounded ${col.badgeColors[val]}`}>
          {val}
        </span>
      );
    }

    if (col.type === 'checkbox') {
      return (
        <span className={`px-2 py-0.5 text-[10px] font-semibold rounded ${val ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-neutral-100 text-neutral-500'}`}>
          {val ? 'Yes' : 'No'}
        </span>
      );
    }

    return <span className="text-neutral-700 text-xs">{val !== undefined && val !== null && val !== '' ? String(val) : '—'}</span>;
  };

  return (
    <div className="space-y-4">
      {/* Top Banner, Header, Actions & Filters in ONE unified section */}
      <div className="bg-white border border-[#e5e5e5] rounded-xs p-4 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-50 border border-amber-200 text-amber-700 rounded-xs">
              <Wrench className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold text-[#242424] tracking-tight">
                  Maintenance &amp; Defect Tracker
                </h1>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-xs bg-[#f0fdfa] text-[#0f766e] border border-[#99f6e4]">
                  HO Standards B.2 – B.6
                </span>
              </div>
              <p className="text-xs text-neutral-500">
                Official accommodation habitability, emergency safety repair logs, and statutory timescale compliance tracker.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap sm:shrink-0 sm:whitespace-nowrap">
            {currentUserRole === 'Super Admin' && (
              <button
                id="btn-customize-maintenance-table"
                onClick={() => setIsSchemaEditorOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white hover:bg-[#f3f2f1] text-[#323130] border border-[#8a8886] rounded-xs shadow-xs transition-colors cursor-pointer"
                title="Configure Table Headers & Form Fields (Super Admin Only)"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#0d9488]" />
                <span>Customize Table</span>
              </button>
            )}

            <button
              id="btn-open-criteria-guide"
              onClick={() => setIsCriteriaGuideOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white hover:bg-[#edebe9] text-[#323130] border border-[#8a8886] rounded-xs shadow-xs transition-colors cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#0d9488]" />
              <span>Criteria Guide</span>
            </button>

            <ExportDropdown
              moduleName="Maintenance"
              totalRecordCount={maintenanceRecords.length}
              filteredRecordCount={sortedRecords.length}
              defaultOrientation="landscape"
              dateRangeRecordCount={calculateDateRangeCount}
              availableColumns={maintenanceExportColumns}

              records={maintenanceRecords}
              getPreviewData={getExportPreviewData}
              onExport={handlePerformExport}
            />

            {canCreateRecord() && (
              <button
                id="btn-add-maintenance-defect"
                onClick={() => setIsCreateModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#0d9488] hover:bg-[#0f766e] text-white rounded-xs shadow-2xs transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Log Defect</span>
              </button>
            )}
          </div>
        </div>

        {/* Filter Bar integrated into the same card */}
        <div className="mt-4 pt-3 border-t border-[#f0f0f0] grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search defects, criteria, room..."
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
                <option value="all">All Properties ({allowedSites.length})</option>
              )}
              {allowedSites.map((s, idx) => (
                <option key={`${s}-${idx}`} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <div>
            <select
              value={priorityFilter}
              onChange={e => { setPriorityFilter(e.target.value); setCurrentPage(1); }}
              className="w-full px-2.5 py-1.5 bg-[#fbfbfa] border border-[#e5e5e5] rounded-xs text-xs focus:bg-white focus:border-[#0d9488] outline-hidden transition-all"
            >
              <option value="all">All Priorities</option>
              {MAINTENANCE_PRIORITY_RULES.map(rule => (
                <option key={rule.value} value={rule.value}>{rule.label}</option>
              ))}
            </select>
          </div>

          <div>
            <select
              value={statusFilter}
              onChange={e => { setStatusFilter(e.target.value); setCurrentPage(1); }}
              className="w-full px-2.5 py-1.5 bg-[#fbfbfa] border border-[#e5e5e5] rounded-xs text-xs focus:bg-white focus:border-[#0d9488] outline-hidden transition-all"
            >
              <option value="all">All Defect Statuses</option>
              {defectStatusOptions.map(opt => (
                <option key={opt.id} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>

          <div>
            <select
              value={actionFilter}
              onChange={e => { setActionFilter(e.target.value); setCurrentPage(1); }}
              className="w-full px-2.5 py-1.5 bg-[#fbfbfa] border border-[#e5e5e5] rounded-xs text-xs focus:bg-white focus:border-[#0d9488] outline-hidden transition-all"
            >
              <option value="all">All Actions</option>
              <option value="Open">Open</option>
              <option value="Closed">Closed</option>
            </select>
          </div>

          <div>
            <select
              id="filter-maintenance-complete-by"
              aria-label="Filter by Complete By status"
              value={slaFilter}
              onChange={e => { setSlaFilter(e.target.value); setCurrentPage(1); }}
              className="w-full px-2.5 py-1.5 bg-[#fbfbfa] border border-[#e5e5e5] rounded-xs text-xs focus:bg-white focus:border-[#0d9488] outline-hidden transition-all"
            >
              <option value="all">All Complete By Statuses</option>
              <option value="overdue">Overdue</option>
              <option value="due-soon">Due within {DUE_SOON_HOURS} hours</option>
              <option value="on-track">On track</option>
              <option value="completed-on-time">Completed on time</option>
              <option value="completed-late">Completed late</option>
            </select>
          </div>
        </div>
      </div>

      {openOnly && <IntentFilterBanner label="Showing open defects only (not Completed or Closed)" onClear={() => { setOpenOnly(false); setCurrentPage(1); }} />}

      {/* KPI Metric Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-9 gap-3">
        <div className="bg-white border border-[#e1dfdd] p-3 rounded-xs shadow-xs">
          <div className="flex items-center justify-between text-[#605e5c] text-xs">
            <span>Total Tickets</span>
            <Wrench className="w-3.5 h-3.5 text-[#0d9488]" />
          </div>
          <div className="text-2xl font-bold text-[#242424] mt-1.5">{stats.total}</div>
          <div className="text-[11px] text-[#605e5c]">Across permitted sites</div>
        </div>

        <button
          type="button"
          id="card-maintenance-overdue"
          onClick={() => { setSlaFilter(slaFilter === 'overdue' ? 'all' : 'overdue'); setCurrentPage(1); }}
          title="Show overdue defects"
          className={`text-left border p-3 rounded-xs shadow-xs cursor-pointer transition-colors ${stats.overdue > 0 ? 'border-red-300 bg-red-50' : 'border-[#e1dfdd] bg-white'} ${slaFilter === 'overdue' ? 'ring-2 ring-red-400' : ''}`}
        >
          <div className={`flex items-center justify-between text-xs ${stats.overdue > 0 ? 'text-red-700' : 'text-[#605e5c]'}`}>
            <span className="font-semibold">Overdue</span>
            <AlertTriangle className={`w-3.5 h-3.5 ${stats.overdue > 0 ? 'text-red-600' : 'text-neutral-400'}`} />
          </div>
          <div className={`text-2xl font-bold mt-1.5 ${stats.overdue > 0 ? 'text-red-800' : 'text-[#242424]'}`}>{stats.overdue}</div>
          <div className={`text-[11px] ${stats.overdue > 0 ? 'text-red-700 font-medium' : 'text-[#605e5c]'}`}>Past Complete By, still open</div>
        </button>

        <button
          type="button"
          id="card-maintenance-due-soon"
          onClick={() => { setSlaFilter(slaFilter === 'due-soon' ? 'all' : 'due-soon'); setCurrentPage(1); }}
          title={`Show defects due within ${DUE_SOON_HOURS} hours`}
          className={`text-left border p-3 rounded-xs shadow-xs cursor-pointer transition-colors ${stats.dueSoon > 0 ? 'border-amber-200 bg-amber-50' : 'border-[#e1dfdd] bg-white'} ${slaFilter === 'due-soon' ? 'ring-2 ring-amber-400' : ''}`}
        >
          <div className={`flex items-center justify-between text-xs ${stats.dueSoon > 0 ? 'text-amber-800' : 'text-[#605e5c]'}`}>
            <span className="font-semibold">Due in {DUE_SOON_HOURS} Hours</span>
            <Clock className={`w-3.5 h-3.5 ${stats.dueSoon > 0 ? 'text-amber-600' : 'text-neutral-400'}`} />
          </div>
          <div className={`text-2xl font-bold mt-1.5 ${stats.dueSoon > 0 ? 'text-amber-800' : 'text-[#242424]'}`}>{stats.dueSoon}</div>
          <div className={`text-[11px] ${stats.dueSoon > 0 ? 'text-amber-700' : 'text-[#605e5c]'}`}>Open, not yet overdue</div>
        </button>

        <div className="bg-white border border-red-200 bg-red-50/40 p-3 rounded-xs shadow-xs">
          <div className="flex items-center justify-between text-red-700 text-xs">
            <span className="font-semibold">CAT 1 Emergencies</span>
            <Flame className="w-3.5 h-3.5 text-red-600" />
          </div>
          <div className="text-2xl font-bold text-red-800 mt-1.5">{stats.cat1Emergency}</div>
          <div className="text-[11px] text-red-700 font-medium">4-Hour Timescale (0 Days)</div>
        </div>

        <div className="bg-white border border-amber-200 bg-amber-50/40 p-3 rounded-xs shadow-xs">
          <div className="flex items-center justify-between text-amber-800 text-xs">
            <span className="font-semibold">CAT 2 Open</span>
            <Clock className="w-3.5 h-3.5 text-amber-600" />
          </div>
          <div className="text-2xl font-bold text-amber-800 mt-1.5">{stats.cat2Open}</div>
          <div className="text-[11px] text-amber-700 font-medium">Up to 21 Days Timescale</div>
        </div>

        <div className="bg-white border border-blue-200 bg-blue-50/40 p-3 rounded-xs shadow-xs" id="card-maintenance-cat3">
          <div className="flex items-center justify-between text-blue-800 text-xs">
            <span className="font-semibold">CAT 3 Open</span>
            <Clock className="w-3.5 h-3.5 text-blue-600" />
          </div>
          <div className="text-2xl font-bold text-blue-800 mt-1.5">{stats.cat3Open}</div>
          <div className="text-[11px] text-blue-700 font-medium">Up to 28 Working Days</div>
        </div>

        <div className="bg-white border border-sky-200 bg-sky-50/30 p-3 rounded-xs shadow-xs">
          <div className="flex items-center justify-between text-sky-800 text-xs">
            <span className="font-semibold">In Process</span>
            <Clock className="w-3.5 h-3.5 text-sky-600" />
          </div>
          <div className="text-2xl font-bold text-sky-800 mt-1.5">{stats.inProcess}</div>
          <div className="text-[11px] text-sky-700">Contractor / Active Repair</div>
        </div>

        <div className="bg-white border border-emerald-200 bg-emerald-50/30 p-3 rounded-xs shadow-xs">
          <div className="flex items-center justify-between text-emerald-800 text-xs">
            <span className="font-semibold">Completed Defects</span>
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-emerald-800 mt-1.5">{stats.completed}</div>
          <div className="text-[11px] text-emerald-700">{stats.completedLate > 0 ? `${stats.completedLate} closed late` : 'Verified & signed off'}</div>
        </div>

        <div className="bg-white border border-[#e1dfdd] p-3 rounded-xs shadow-xs">
          <div className="flex items-center justify-between text-[#605e5c] text-xs">
            <span>Action Status</span>
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
          </div>
          <div className="text-2xl font-bold text-[#242424] mt-1.5">{stats.openActions} Open</div>
          <div className="text-[11px] text-[#605e5c]">{stats.total - stats.openActions} Closed</div>
        </div>
      </div>

      {/* Main Data Table */}
      <div className="bg-white border border-[#e5e5e5] rounded-xs shadow-2xs overflow-hidden flex flex-col justify-between min-h-[520px] lg:min-h-[calc(100vh-270px)]">
        {isMobileCompactView ? (
          <div className="p-3 bg-neutral-50/50 flex-1 overflow-y-auto">
            <CompactRecordList
              data={paginatedRecords}
              emptyMessage="No maintenance tickets found matching current filters."
              renderCard={(item, idx) => {
                const isClosed = item.defectStatus === 'Completed' || item.action === 'Closed';
                const canEdit = canEditRecord(item.site);
                const canDelete = canDeleteRecord();
                const srNo = (currentPage - 1) * pageSize + idx + 1;

                return (
                  <CompactRecordCard
                    key={item.id}
                    id={item.id}
                    srNo={srNo}
                    title={item.description || 'Maintenance Defect'}
                    subtitle={item.criteriaCode ? `HO Code: ${item.criteriaCode}` : undefined}
                    site={item.site}
                    statusBadge={renderColumnCell({ key: 'defectStatus' } as any, item)}
                    fields={[
                      { label: 'Priority', value: renderColumnCell({ key: 'priority' } as any, item) },
                      { label: 'Room / Unit', value: item.room },
                      { label: 'Report Date', value: item.date },
                      { label: 'Complete By', value: renderCompleteBy(item) }
                    ]}
                    canEdit={canEdit}
                    canDelete={canDelete}
                    onView={() => setViewRecord(item)}
                    onEdit={canEdit ? () => setEditingRecord({ ...item, raisedBy: getRaisedBy(item) }) : undefined}
                    onDelete={canDelete ? () => deleteMaintenanceRecord(item.id) : undefined}
                    extraActions={
                      !isClosed && canEdit ? (
                        <button
                          onClick={() => handleQuickClose(item)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-semibold text-[11px] rounded transition-colors cursor-pointer"
                          title="Quick Close Defect"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Close</span>
                        </button>
                      ) : undefined
                    }
                  />
                );
              }}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#faf9f8] border-b border-[#edebe9] text-[#605e5c] font-semibold select-none whitespace-nowrap">
                  {visibleMaintenanceColumns.map(col => {
                    const isSorted = sortField === col.key;
                    return (
                      <th
                        key={String(col.key)}
                        onClick={() => handleSort(col.key as any)}
                        className="py-2.5 px-3 whitespace-nowrap cursor-pointer hover:bg-[#edebe9] transition-colors"
                        title={`Sort by ${col.label}`}
                      >
                        <div className="flex items-center gap-1">
                          <span>{col.label}</span>
                          {col.isCustom && (
                            <span className="text-[9px] px-1 py-0.2 bg-teal-50 text-teal-700 border border-teal-200 rounded font-normal">
                              Custom
                            </span>
                          )}
                          {isSorted ? (
                            sortAsc ? <ArrowUp className="w-3 h-3 text-[#0d9488]" /> : <ArrowDown className="w-3 h-3 text-[#0d9488]" />
                          ) : (
                            <ArrowUpDown className="w-3 h-3 text-neutral-400 opacity-50" />
                          )}
                        </div>
                      </th>
                    );
                  })}
                  <th className="py-2.5 px-3 text-right whitespace-nowrap w-28 sticky right-0 bg-[#faf9f8] shadow-[-2px_0_4px_rgba(0,0,0,0.04)]">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#edebe9] text-[#242424]">
                {paginatedRecords.length === 0 ? (
                  <tr>
                    <td colSpan={visibleMaintenanceColumns.length + 1} className="py-8 text-center text-[#605e5c]">
                      <Wrench className="w-8 h-8 mx-auto text-neutral-300 mb-2" />
                      <p className="font-semibold">No maintenance tickets found matching current filters.</p>
                      <p className="text-[11px] text-neutral-400 mt-0.5">Try resetting search filters or click "Log Maintenance Defect" to report an issue.</p>
                    </td>
                  </tr>
                ) : (
                  paginatedRecords.map(item => {
                    const isCat1 = item.priority === 'CAT 1';
                    const isClosed = item.defectStatus === 'Completed' || item.action === 'Closed';
                    const isOverdue = getSlaInfo(item, now).state === 'overdue';

                    return (
                      <tr
                        key={item.id}
                        className={`hover:bg-[#f3f2f1]/60 transition-colors ${isOverdue ? 'bg-red-50/60' : isCat1 && !isClosed ? 'bg-red-50/20' : ''}`}
                      >
                        {visibleMaintenanceColumns.map(col => (
                          <td key={String(col.key)} className="py-2.5 px-3 whitespace-nowrap">
                            {renderColumnCell(col, item)}
                          </td>
                        ))}

                        {/* Row Actions */}
                        <td className="py-2.5 px-3 text-right whitespace-nowrap sticky right-0 bg-white shadow-[-2px_0_4px_rgba(0,0,0,0.04)]">
                          <RowActions className="flex items-center justify-end gap-1">
                            {!isClosed && canEditRecord(item.site) && (
                              <button
                                onClick={() => handleQuickClose(item)}
                                title="Mark Completed & Closed"
                                className="p-1 text-emerald-700 hover:bg-emerald-50 rounded"
                              >
                                <CheckCircle2 className="w-4 h-4" />
                              </button>
                            )}
                            <RecordExportButton record={item as any} />
                            <button
                              onClick={() => setViewRecord(item)}
                              title="View Full Defect Details"
                              className="p-1 text-neutral-600 hover:text-neutral-900 hover:bg-[#edebe9] rounded"
                            >
                              <Eye className="w-4 h-4" />
                            </button>

                            {canEditRecord(item.site) && (
                              <button
                                onClick={() => setEditingRecord({
                                  ...item,
                                  raisedBy: getRaisedBy(item)
                                })}
                                title="Update Progress & Defect"
                                className="p-1 text-[#0d9488] hover:bg-[#edebe9] rounded"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                            )}
                            {canDeleteRecord() && (
                              <button
                                onClick={() => deleteMaintenanceRecord(item.id)}
                                title="Delete Record"
                                className="p-1 text-red-600 hover:bg-red-50 rounded"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </RowActions>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination bar */}
        <Pagination
          currentPage={currentPage}
          totalItems={sortedRecords.length}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          onPageSizeChange={setPageSize}
        />
      </div>

      {/* DYNAMIC CREATE NEW MAINTENANCE TICKET MODAL */}
      <DynamicRecordFormModal<MaintenanceRecord>
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Log New Property Maintenance Defect"
        columns={maintenanceColumns}
        initialValues={{
          date: new Date().toISOString().slice(0, 10),
          priority: 'CAT 2',
          priorityTimeScale: 'Up to 5 Working Days',
          closeDueDate: calculateDueDate('CAT 2'),
          defectStatus: 'In Process',
          action: 'Open',
          site: (!canAccessAllSites() && (allowedSites || []).length <= 1) ? (assignedSite || (allowedSites && allowedSites[0])) : (siteFilter !== 'all' ? siteFilter : ((allowedSites && allowedSites[0]) || assignedSite)),
          raisedBy: loggedInUserName,
          attachments: []
        }}
        onSave={(data) => {
          // Keep the form open and say why when no "before work" picture has been added.
          const missingBefore = createBlockedReason(data as any);
          if (missingBefore) throw new Error(missingBefore);
          const today = data.date || new Date().toISOString().slice(0, 10);
          const effectiveSite = (!canAccessAllSites() && (allowedSites || []).length <= 1) ? (assignedSite || (allowedSites && allowedSites[0])) : (data.site || (siteFilter !== 'all' ? siteFilter : ((allowedSites && allowedSites[0]) || assignedSite)));
          const fullLocation = data.room ? `${effectiveSite} - ${data.room}` : `${effectiveSite} - ${data.location || 'General Premises'}`;
          addMaintenanceRecord({
            ...data,
            date: today,
            location: fullLocation,
            raisedBy: data.raisedBy || loggedInUserName,
            site: effectiveSite,
            priority: data.priority || 'CAT 2',
            defectStatus: data.defectStatus || 'Pending',
            action: data.action || 'Pending',
            description: data.description || '',
            attachments: Array.isArray(data.attachments) ? data.attachments : []
          } as any);
          clearFormDraft(DRAFT_KEY_MAINTENANCE_CREATE);
          setIsCreateModalOpen(false);
        }}
      />

      {/* DYNAMIC EDIT MAINTENANCE RECORD MODAL */}
      <DynamicRecordFormModal<MaintenanceRecord>
        isOpen={Boolean(editingRecord)}
        onClose={() => setEditingRecord(null)}
        title={`Update Maintenance Ticket #${editingRecord?.id || ''}`}
        columns={maintenanceColumns}
        initialValues={editingRecord ? {
          ...editingRecord,
          priority: normalizePriority(editingRecord.priority) || editingRecord.priority,
          priorityTimeScale: canonicalTimescale(editingRecord.priorityTimeScale) || getPriorityRule(editingRecord.priority)?.timescale || editingRecord.priorityTimeScale,
        } : undefined}
        isEdit={true}
        onSave={(data) => {
          if (!editingRecord) return;
          // Keep the form open and say why when a job is being closed without an after-work picture.
          const blocked = closeBlockedReason(editingRecord, { ...editingRecord, ...data });
          if (blocked) throw new Error(blocked);
          const isCompleting = data.defectStatus === 'Completed' || data.action === 'Closed';
          const actualClosedDate = isCompleting && !data.actualClosedDate
            ? new Date().toISOString().slice(0, 10)
            : data.actualClosedDate;
          updateMaintenanceRecord(editingRecord.id, {
            ...editingRecord,
            ...data,
            actualClosedDate,
            actualClosedTime: isCompleting && !data.actualClosedDate && !data.actualClosedTime ? nowTime() : data.actualClosedTime,
            attachments: Array.isArray(data.attachments) ? data.attachments : []
          });
          clearFormDraft(getDraftKeyMaintenanceEdit(editingRecord.id));
          setEditingRecord(null);
        }}
      />

      {/* DYNAMIC VIEW MAINTENANCE DEFECT RECORD MODAL */}
      <DynamicRecordViewModal<MaintenanceRecord>
        isOpen={Boolean(viewRecord)}
        onClose={() => setViewRecord(null)}
        title={`Maintenance Defect #${viewRecord?.id || ''}: ${viewRecord?.location || ''}`}
        columns={maintenanceColumns}
        record={viewRecord}
        onEdit={viewRecord && canEditRecord(viewRecord.site) ? () => {
          const rec = viewRecord;
          setViewRecord(null);
          setEditingRecord(rec);
        } : undefined}
      />

      {/* CRITERIA STANDARDS GUIDE MODAL */}
      {isCriteriaGuideOpen && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white border border-[#8a8886] rounded-xs shadow-2xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95">
            <div className="px-5 py-4 border-b border-[#edebe9] flex items-center justify-between bg-[#faf9f8]">
              <div className="flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-[#0d9488]" />
                <div>
                  <h3 className="text-base font-bold text-[#242424]">
                    Accommodation Safety & Habitability Criteria Guide
                  </h3>
                  <p className="text-xs text-neutral-500">
                    Home Office Accommodation Standards B.2, B.3, B.4, B.5, B.6 statutory classification
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsCriteriaGuideOpen(false)}
                className="p-1 hover:bg-[#edebe9] rounded text-neutral-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Section tabs */}
            <div className="px-5 py-2.5 bg-neutral-50 border-b border-neutral-200 flex flex-wrap gap-1.5 text-xs">
              {criteriaSections.map(sec => (
                <button
                  key={sec.id}
                  onClick={() => setSelectedCriteriaSection(sec.id)}
                  className={`px-2.5 py-1 rounded-xs font-semibold transition-colors ${selectedCriteriaSection === sec.id
                      ? 'bg-[#0d9488] text-white'
                      : 'bg-white border border-neutral-300 text-neutral-700 hover:bg-neutral-100'
                    }`}
                >
                  {sec.label}
                </button>
              ))}
            </div>

            {/* Criteria List table */}
            <div className="p-5 overflow-y-auto space-y-3 text-xs">
              <div className="border border-neutral-200 rounded-xs overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-neutral-100 border-b border-neutral-200 text-neutral-700 font-semibold">
                      <th className="py-2 px-3 w-16">No.</th>
                      <th className="py-2 px-3 w-24">Code</th>
                      <th className="py-2 px-3">Criteria Requirement</th>
                      <th className="py-2 px-3 w-24">Category</th>
                      <th className="py-2 px-3 w-32">Timescale</th>
                      <th className="py-2 px-3 text-right">Quick Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200">
                    {filteredCriteria.map(c => (
                      <tr key={c.code} className="hover:bg-neutral-50">
                        <td className="py-2 px-3 font-mono text-neutral-500">{c.number}</td>
                        <td className="py-2 px-3 font-mono font-bold text-[#0d9488]">{c.code}</td>
                        <td className="py-2 px-3">
                          <div className="font-semibold text-neutral-800">{c.title}</div>
                          <div className="text-[11px] text-neutral-500">{c.section}</div>
                          {c.interimRequirement && (
                            <div className="text-[10px] text-amber-700 font-semibold mt-0.5">
                              * {c.interimRequirement}
                            </div>
                          )}
                        </td>
                        <td className="py-2 px-3">
                          <span className={`px-1.5 py-0.5 rounded text-[11px] font-bold ${c.category === 'CAT 1' ? 'bg-red-100 text-red-800' :
                              c.category === 'CAT 2' ? 'bg-amber-100 text-amber-800' :
                                'bg-teal-100 text-blue-800'
                            }`}>
                            {c.category}
                          </span>
                        </td>
                        <td className="py-2 px-3 font-mono font-medium text-neutral-700">
                          {c.timescale}
                        </td>
                        <td className="py-2 px-3 text-right">
                          <button
                            onClick={() => {
                              handleSelectCriteria(c);
                              setIsCriteriaGuideOpen(false);
                              setIsCreateModalOpen(true);
                            }}
                            className="px-2 py-1 bg-[#f0fdfa] text-[#0f766e] hover:bg-[#0d9488] hover:text-white rounded text-[11px] font-semibold transition-colors"
                          >
                            Use in Ticket
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="px-5 py-3 border-t border-[#edebe9] bg-[#faf9f8] flex items-center justify-between text-xs text-neutral-500">
              <span>Showing {filteredCriteria.length} standards criteria</span>
              <button
                onClick={() => setIsCriteriaGuideOpen(false)}
                className="px-3 py-1.5 bg-[#edebe9] hover:bg-[#e1dfdd] text-neutral-800 font-semibold rounded-xs"
              >
                Close Guide
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SUPER ADMIN TABLE SCHEMA & HEADER CUSTOMIZER MODAL */}
      <TableSchemaEditorModal<MaintenanceRecord>
        isOpen={isSchemaEditorOpen}
        onClose={() => setIsSchemaEditorOpen(false)}
        moduleTitle="Maintenance & Defects"
        columns={maintenanceColumns}
        onSaveColumns={handleSaveMaintenanceColumns}
        onResetToDefault={handleResetMaintenanceColumns}
        currentUserRole={currentUserRole}
      />
    </div>
  );
};
