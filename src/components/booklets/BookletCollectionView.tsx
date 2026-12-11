import React, { useState, useMemo } from 'react';
import { filterBySelectedExportIds, pickExportRecords } from '../../utils/exportSelection';
import { buildFullExportColumns, exportCellValue } from '../../utils/fullRecordExport';
import { BulkActionToolbar } from '../common/BulkActionToolbar';
import { ClampedText } from '../common/ClampedText';
import { Pagination } from '../common/Pagination';
import { IconBook as BookOpen, IconPlus as Plus, IconSearch as Search, IconEdit as Edit3, IconTrash as Trash2, IconEye as Eye, IconAdjustmentsHorizontal as SlidersHorizontal, IconArrowsSort as ArrowUpDown, IconArrowUp as ArrowUp, IconArrowDown as ArrowDown, IconCircleCheck as CheckCircle2, IconX as X, IconLock as Lock } from '@tabler/icons-react';
import { useApp } from '../../context/AppContext';
import { BookletCollectionRecord } from '../../types';
import { exportTableToCsv } from '../../utils/csvExport';
import { exportTableToPdf } from '../../utils/pdfExport';
import { useTableSchema } from '../../hooks/useTableSchema';
import { BOOKLETS_TABLE_COLUMNS } from '../../data/defaultTableSchemas';
import { TableSchemaEditorModal } from '../common/TableSchemaEditorModal';
import { DynamicRecordFormModal } from '../common/DynamicRecordFormModal';
import { DynamicRecordViewModal } from '../common/DynamicRecordViewModal';
import { TableColumnConfig } from '../../types/tableSchema';
import { ExportDropdown } from '../common/ExportDropdown';
import { ExportColumnOption, ExportFormat, ExportScope, ExportOrientation } from '../common/ExportModal';
import { RecordExportButton } from '../common/RecordExportButton';
import { RowActions } from '../common/RowActions';

const bookletExportColumnsBase: ExportColumnOption[] = [
  { id: 'hotelName', label: 'Hotel / Site' },
  { id: 'agentName', label: 'Agent / Organisation' },
  { id: 'bookletType', label: 'Booklet Title / Type' },
  { id: 'language', label: 'Language / Translation' },
  { id: 'numberForCollection', label: 'Target Stock' },
  { id: 'collectedBooklets', label: 'Collected / Distributed' },
  { id: 'bookletsReceived', label: 'Received on Site' },
  { id: 'status', label: 'Status' },
  { id: 'notes', label: 'Remarks & Notes' }
];

export const BookletCollectionView: React.FC = () => {
  const {
    defaultSiteFilter,
    bookletRecords,
    updateBookletRecord,
    addBookletRecord,
    deleteBookletRecord,
    canCreateRecord,
    canEditRecord,
    canDeleteRecord,
    currentUserRole,
    canAccessAllSites,
    isSitePermitted,
    assignedSite,
    allowedSites,
    sites,
    requestConfirmation
  } = useApp();

  const activeHotels = useMemo(() => {
    const list = (sites || [])
      .filter(s => (s as any).status !== 'Decommissioned' && (s as any).status !== 'Archived')
      .map(s => typeof s === 'string' ? s : s.name)
      .filter((n): n is string => Boolean(n && n.trim() && n !== 'All Sites' && n !== 'all'));
    return Array.from(new Set(list));
  }, [sites]);

  // Table Schema Hook
  const {
    columns,
    visibleColumns,
    saveColumns,
    resetToDefault
  } = useTableSchema<BookletCollectionRecord>('booklets', BOOKLETS_TABLE_COLUMNS);

  const [selectedHotel, setSelectedHotel] = useState<string>('all');
  const [selectedAgent, setSelectedAgent] = useState<string>('all');
  const [bookletTypeFilter, setBookletTypeFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Sync with active property switcher in Header
  React.useEffect(() => {
    setSelectedHotel(defaultSiteFilter);
  }, [defaultSiteFilter]);

  // Strict Site Isolation - only single-site staff are locked
  const isLockedToSingleSite = !canAccessAllSites() && (allowedSites || []).length <= 1;
  const effectiveHotel = isLockedToSingleSite && assignedSite && assignedSite !== 'All Sites'
    ? assignedSite
    : selectedHotel;

  // Bulk Selection
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const handleToggleSelectAll = () => { setSelectedIds(prev => prev.length ? [] : paginatedRecords.map(p => p.id) || []); };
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

  const [sortKey, setSortKey] = useState<string>('hotelName');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  // QA-08: Discoverability tracking for newly created booklet consignments
  const [lastCreatedId, setLastCreatedId] = useState<string | null>(null);

  // Modals
  const [isSchemaModalOpen, setIsSchemaModalOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<BookletCollectionRecord | null>(null);
  const [viewingRecord, setViewingRecord] = useState<BookletCollectionRecord | null>(null);

  const filteredRecords = useMemo(() => {
    return bookletRecords.filter(r => {
      if (!isSitePermitted(r.hotelName, effectiveHotel)) return false;
      const matchesAgent = selectedAgent === 'all' || r.agentName === selectedAgent;
      const matchesType = bookletTypeFilter === 'all' || r.bookletType === bookletTypeFilter;
      const q = searchQuery.toLowerCase().trim();
      const matchesQuery = !q || 
        r.language.toLowerCase().includes(q) || 
        r.bookletType.toLowerCase().includes(q) ||
        (r.notes && r.notes.toLowerCase().includes(q));

      return matchesAgent && matchesType && matchesQuery;
    });
  }, [bookletRecords, isSitePermitted, effectiveHotel, selectedAgent, bookletTypeFilter, searchQuery]);

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const sortedRecords = useMemo(() => {
    return [...filteredRecords].sort((a: any, b: any) => {
      // QA-08: Always pin newly created record to top of table while highlight is active
      if (lastCreatedId) {
        if (a.id === lastCreatedId) return -1;
        if (b.id === lastCreatedId) return 1;
      }
      const valA = a[sortKey] ?? '';
      const valB = b[sortKey] ?? '';
      if (typeof valA === 'number' && typeof valB === 'number') {
        return sortOrder === 'asc' ? valA - valB : valB - valA;
      }
      return sortOrder === 'asc' 
        ? String(valA).localeCompare(String(valB)) 
        : String(valB).localeCompare(String(valA));
    });
  }, [filteredRecords, sortKey, sortOrder, lastCreatedId]);

  const paginatedRecords = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedRecords.slice(start, start + pageSize);
  }, [sortedRecords, currentPage, pageSize]);

  // Back to page 1 when the filters or sorting change the list
  React.useEffect(() => { setCurrentPage(1); }, [effectiveHotel, selectedAgent, bookletTypeFilter, searchQuery, sortKey, sortOrder]);

  const handleSort = (key: string) => {
    if (sortKey === key) {
      setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(key);
      setSortOrder('asc');
    }
  };

  const handleCreateSubmit = (data: Partial<BookletCollectionRecord>) => {
    const generatedId = 'bkl-' + Date.now();
    const assignedTargetHotel = isLockedToSingleSite 
      ? (assignedSite && assignedSite !== 'All Sites' ? assignedSite : (allowedSites[0] || 'Brit Hotel'))
      : (data.hotelName || (selectedHotel !== 'all' ? selectedHotel : (allowedSites[0] || 'Brit Hotel')));

    if (!canAccessAllSites() && !isSitePermitted(assignedTargetHotel, 'all')) {
      alert(`You do not have permission to add booklet records for site: ${assignedTargetHotel}`);
      return;
    }

    addBookletRecord({
      id: generatedId,
      hotelName: assignedTargetHotel,
      agentName: data.agentName || 'Ready Homes',
      bookletType: data.bookletType || 'Migrant Help booklets',
      language: data.language || 'English',
      numberForCollection: Number(data.numberForCollection) || 50,
      collectedBooklets: Number(data.collectedBooklets) || 0,
      bookletsReceived: Number(data.bookletsReceived) || 0,
      status: (data.status as any) || 'Pending Collection',
      notes: data.notes || '',
      ...data,
      attachments: Array.isArray(data.attachments) ? data.attachments : []
    } as any);

    // QA-08: Ensure immediate discoverability
    setLastCreatedId(generatedId);
    if (canAccessAllSites() && selectedHotel !== 'all' && selectedHotel !== assignedTargetHotel) {
      setSelectedHotel('all');
    }
    if (bookletTypeFilter !== 'all' && data.bookletType && bookletTypeFilter !== data.bookletType) {
      setBookletTypeFilter('all');
    }
    if (searchQuery) {
      setSearchQuery('');
    }
    setIsCreateModalOpen(false);

    // Auto-dismiss the highlight after 12 seconds
    setTimeout(() => {
      setLastCreatedId(prev => (prev === generatedId ? null : prev));
    }, 12000);
  };

  const handleEditSubmit = (data: Partial<BookletCollectionRecord>) => {
    if (!editingRecord) return;
    updateBookletRecord(editingRecord.id, {
      ...editingRecord,
      ...data,
      attachments: Array.isArray(data.attachments) ? data.attachments : []
    });
    setEditingRecord(null);
  };

  // Export Handlers with Custom Download & PDF/CSV Options
  // Base columns + every other saved field on the records (full record data)
  const bookletExportColumns = buildFullExportColumns(bookletRecords, bookletExportColumnsBase);

  const getExportDataForScope = (scope: ExportScope, startDate?: string, endDate?: string) => {
    let sourceData = bookletRecords;
    if (scope === 'selected') sourceData = filterBySelectedExportIds(sourceData);
    else if (scope === 'filtered') sourceData = sortedRecords;
    else if (scope === 'custom' && startDate && endDate) {
      sourceData = bookletRecords.filter(b => {
        const d = (b as any).createdAt ? (b as any).createdAt.slice(0, 10) : '';
        return (!startDate || d >= startDate) && (!endDate || d <= endDate);
      });
    }
    return sourceData;
  };

  const calculateDateRangeCount = (startDate: string, endDate: string): number => {
    return bookletRecords.filter(b => {
      const d = (b as any).createdAt ? (b as any).createdAt.slice(0, 10) : '';
      return (!startDate || d >= startDate) && (!endDate || d <= endDate);
    }).length;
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
      ? bookletExportColumns.filter(c => selectedColumns.includes(c.id))
      : bookletExportColumns;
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
      ? bookletExportColumns.filter(c => selectedColumns.includes(c.id))
      : bookletExportColumns;
    const headers = cols.map(c => c.label);
    const rows = raw.map(row => cols.map(c => exportCellValue(row, c.id)));

    if (format === 'csv') {
      exportTableToCsv({ filename: 'Booklets_Collection_Register.xlsx', headers, rows });
    } else {
      exportTableToPdf({
        filename: 'Booklets_Collection_Register.pdf',
        title: 'Initial Accommodation Literature & Booklet Consignments',
        headers,
        rows,
        orientation
      });
    }
  };

  const renderColumnCell = (col: TableColumnConfig<BookletCollectionRecord>, record: BookletCollectionRecord) => {
    if (col.renderCell) {
      return col.renderCell((record as any)[col.key], record);
    }

    const value = (record as any)[col.key];

    if (col.badgeColors && value) {
      const badgeClass = col.badgeColors[value] || 'bg-gray-100 text-gray-800';
      return (
        <span className={`inline-flex items-center px-2 py-0.5 rounded-xs text-[11px] font-semibold ${badgeClass}`}>
          {value}
        </span>
      );
    }

    if (col.key === 'hotelName') {
      return (
        <span className="flex items-center gap-1.5 font-semibold text-[#242424]">
          <span>{value || '—'}</span>
          {record.id === lastCreatedId && (
            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
              NEW
            </span>
          )}
        </span>
      );
    }

    if (col.key === 'numberForCollection' || col.key === 'collectedBooklets' || col.key === 'bookletsReceived') {
      return <span className="font-mono text-center block font-medium">{value ?? 0}</span>;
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
            <div className="p-2.5 bg-purple-50 border border-purple-200 text-[#8764b8] rounded-xs">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold text-[#242424] tracking-tight">Booklets to be Collected</h1>
                <span className="text-xs bg-purple-50 text-[#8764b8] font-semibold px-2 py-0.5 rounded-xs border border-purple-200">
                  {filteredRecords.length} Consignments
                </span>
              </div>
              <p className="text-xs text-neutral-500">Booklet collections, translations and delivery receipts.</p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap sm:shrink-0 sm:whitespace-nowrap">
            {currentUserRole === 'Super Admin' && (
              <button
                type="button"
                onClick={() => setIsSchemaModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white hover:bg-neutral-50 text-neutral-700 border border-[#e5e5e5] rounded-xs shadow-2xs transition-colors"
                title="Super Admin: Customize table columns, headers, and fields"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#0d9488]" />
                <span>Customize Table</span>
              </button>
            )}

            <ExportDropdown
              moduleName="Booklet Consignments"
              totalRecordCount={bookletRecords.length}
              filteredRecordCount={filteredRecords.length}
              defaultOrientation="landscape"
              dateRangeRecordCount={calculateDateRangeCount}
              availableColumns={bookletExportColumns}
              records={bookletRecords}
              getPreviewData={getExportPreviewData}
              onExport={handlePerformExport}
              buttonVariant="toolbar"
            />

            {canCreateRecord() && (
              <button
                onClick={() => setIsCreateModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#8764b8] hover:bg-[#744da9] text-white rounded-xs shadow-2xs transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ Add Booklet Stock</span>
              </button>
            )}
          </div>
        </div>

        {/* Integrated Filter Row */}
        <div className="mt-4 pt-3 border-t border-[#f0f0f0] grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
            <input
              type="text"
              placeholder="Search Language, Type, Notes..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 bg-[#fbfbfa] border border-[#e5e5e5] rounded-xs text-xs text-[#242424] placeholder-neutral-400 focus:bg-white focus:border-[#0d9488] focus:ring-1 focus:ring-[#0d9488] outline-hidden transition-all"
            />
          </div>

          {!isLockedToSingleSite ? (
            <select
              value={selectedHotel}
              onChange={e => setSelectedHotel(e.target.value)}
              className="w-full px-3 py-1.5 bg-[#fbfbfa] border border-[#e5e5e5] rounded-xs text-xs text-[#242424] focus:bg-white focus:border-[#0d9488] focus:ring-1 focus:ring-[#0d9488] outline-hidden transition-all cursor-pointer"
            >
              {(canAccessAllSites() || (allowedSites && allowedSites.length > 1)) && (
                <option value="all">
                  {canAccessAllSites() ? 'All Hotels' : `All Assigned Sites (${allowedSites.length})`}
                </option>
              )}
              {(canAccessAllSites() ? activeHotels : (allowedSites || [])).map(h => (
                <option key={h} value={h}>{h}</option>
              ))}
            </select>
          ) : (
            <div className="flex items-center gap-1.5 px-3 py-1.5 bg-neutral-100 border border-[#e5e5e5] rounded-xs text-xs" title="Locked to your assigned site">
              <Lock className="w-3 h-3 text-[#0f766e]" />
              <span className="font-semibold text-neutral-600">Site:</span>
              <span className="font-bold text-[#0f766e] truncate">{assignedSite || 'Assigned Site'}</span>
            </div>
          )}

          <select
            value={bookletTypeFilter}
            onChange={e => setBookletTypeFilter(e.target.value)}
            className="w-full px-3 py-1.5 bg-[#fbfbfa] border border-[#e5e5e5] rounded-xs text-xs text-[#242424] focus:bg-white focus:border-[#0d9488] focus:ring-1 focus:ring-[#0d9488] outline-hidden transition-all"
          >
            <option value="all">All Booklet Types</option>
            <option value="Migrant Help booklets">Migrant Help</option>
            <option value="Point of Arrival Welcome Guides">Welcome Guides</option>
            <option value="Fire Safety & Rules Booklets">Fire Safety</option>
            <option value="Health & Medical Registration Guides">Medical Guides</option>
          </select>
        </div>
      </div>

      {/* QA-08: Record Discoverability Alert Banner */}
      {lastCreatedId && (
        <div className="flex items-center justify-between px-3.5 py-2.5 bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs rounded-xs shadow-2xs animate-in fade-in slide-in-from-top-2 duration-300">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              <strong>Booklet consignment added.</strong> Record has been pinned to the top of the table and highlighted for instant access.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setLastCreatedId(null)}
            className="p-1 hover:bg-emerald-100 text-emerald-800 rounded transition-colors"
            title="Dismiss banner"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Table Panel */}
      <div className="bg-white border border-[#e5e5e5] rounded-xs overflow-hidden shadow-2xs min-h-[520px] lg:min-h-[calc(100vh-270px)] flex flex-col justify-between">
        <div className="overflow-x-auto flex-1">
          <table className="w-full text-left text-xs border-collapse min-w-[1000px]">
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
              {sortedRecords.length === 0 ? (
                <tr>
                  <td colSpan={visibleColumns.length + 1} className="py-12 text-center text-[#605e5c]">
                    <BookOpen className="w-8 h-8 mx-auto text-neutral-300 mb-2" />
                    <p className="font-semibold text-sm text-[#242424]">No booklet stock records found</p>
                    <p className="text-xs text-[#605e5c] mt-0.5">Click '+ Add Booklet Stock' to record onboarding literature.</p>
                  </td>
                </tr>
              ) : (
                paginatedRecords.map(record => (
                  <tr 
                    key={record.id} 
                    className={
                      record.id === lastCreatedId
                        ? "bg-emerald-50/70 border-l-4 border-l-emerald-600 shadow-xs transition-all duration-500"
                        : "hover:bg-[#f3f8fd] transition-colors"
                    }
                  >
                    {visibleColumns.map(col => (
                      <td key={String(col.key)} className="p-2.5">
                        {renderColumnCell(col, record)}
                      </td>
                    ))}
                    <td className="p-2.5 text-right whitespace-nowrap sticky right-0 bg-white/95 backdrop-blur-xs shadow-[-2px_0_4px_rgba(0,0,0,0.04)]">
                      <RowActions className="flex items-center justify-end gap-1.5">
                        <RecordExportButton record={record as any} />
                        <button
                          onClick={() => setViewingRecord(record)}
                          className="p-1 hover:bg-[#edebe9] text-[#605e5c] hover:text-[#242424] rounded-xs transition-colors"
                          title="View Details"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        {canEditRecord() && (
                          <button
                            onClick={() => setEditingRecord(record)}
                            className="p-1 hover:bg-[#f3f0f9] text-[#8764b8] rounded-xs transition-colors"
                            title="Edit Booklet Consignment"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {canDeleteRecord && canDeleteRecord() && (
                          <button
                            onClick={() => {
                              deleteBookletRecord(record.id);
                            }}
                            className="p-1 hover:bg-[#fdf3f4] text-[#a4262c] rounded-xs transition-colors"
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
          totalItems={sortedRecords.length}
          onPageChange={setCurrentPage}
          onPageSizeChange={size => { setPageSize(size); setCurrentPage(1); }}
        />
      </div>

      {/* Dynamic Create Modal */}
      <DynamicRecordFormModal<BookletCollectionRecord>
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Add Booklet Consignment"
        columns={columns}
        initialValues={{
          hotelName: isLockedToSingleSite 
            ? (assignedSite && assignedSite !== 'All Sites' ? assignedSite : (allowedSites[0] || 'Brit Hotel'))
            : (selectedHotel !== 'all' ? selectedHotel : (allowedSites[0] || 'Brit Hotel')),
          agentName: 'Ready Homes',
          bookletType: 'Migrant Help booklets',
          language: 'English',
          numberForCollection: 50,
          collectedBooklets: 0,
          bookletsReceived: 0,
          status: 'Pending Collection',
          notes: '',
          attachments: []
        }}
        onSubmit={handleCreateSubmit}
        submitLabel="Register Consignment"
      />

      {/* Dynamic Edit Modal */}
      {editingRecord && (
        <DynamicRecordFormModal<BookletCollectionRecord>
          isOpen={Boolean(editingRecord)}
          onClose={() => setEditingRecord(null)}
          title={`Edit Consignment - ${editingRecord.bookletType}`}
          columns={columns}
          initialValues={editingRecord}
          onSubmit={handleEditSubmit}
          submitLabel="Save Changes"
        />
      )}

      {/* Dynamic View Details Modal */}
      {viewingRecord && (
        <DynamicRecordViewModal<BookletCollectionRecord>
          isOpen={Boolean(viewingRecord)}
          onClose={() => setViewingRecord(null)}
          title={`Booklet Stock Details - ${viewingRecord.bookletType}`}
          columns={columns}
          record={viewingRecord}
          onEdit={() => {
            const rec = viewingRecord;
            setViewingRecord(null);
            setEditingRecord(rec);
          }}
          canEdit={canEditRecord()}
        />
      )}

      {/* Super Admin Table Schema Customizer Modal */}
      <TableSchemaEditorModal<BookletCollectionRecord>
        isOpen={isSchemaModalOpen}
        onClose={() => setIsSchemaModalOpen(false)}
        moduleTitle="Booklets to be Collected"
        columns={columns}
        onSaveColumns={saveColumns}
        onResetToDefault={resetToDefault}
        currentUserRole={currentUserRole}
      />
    </div>
  );
};
