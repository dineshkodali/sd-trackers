import React, { useState, useMemo, useEffect } from 'react';
import { filterBySelectedExportIds, pickExportRecords } from '../../utils/exportSelection';
import { buildFullExportColumns, exportCellValue, extendColMapWithFullColumns } from '../../utils/fullRecordExport';
import { IconUserMinus as UserMinus, IconSend as Send, IconPlus as Plus, IconSearch as Search, IconEdit as Edit3, IconTrash as Trash2, IconEye as Eye, IconAdjustmentsHorizontal as SlidersHorizontal, IconArrowsSort as ArrowUpDown, IconArrowUp as ArrowUp, IconArrowDown as ArrowDown } from '@tabler/icons-react';
import { useApp } from '../../context/AppContext';
import { EvictionRecord } from '../../types';
import { Pagination } from '../common/Pagination';
import { exportTableToCsv } from '../../utils/csvExport';
import { exportTableToPdf } from '../../utils/pdfExport';
import { useTableSchema } from '../../hooks/useTableSchema';
import { EVICTION_TABLE_COLUMNS } from '../../data/defaultTableSchemas';
import { TableSchemaEditorModal } from '../common/TableSchemaEditorModal';
import { DynamicRecordFormModal } from '../common/DynamicRecordFormModal';
import { DynamicRecordViewModal } from '../common/DynamicRecordViewModal';
import { ExportDropdown } from '../common/ExportDropdown';
import { ExportColumnOption, ExportFormat, ExportScope, ExportOrientation } from '../common/ExportModal';
import { RecordExportButton } from '../common/RecordExportButton';
import { RowActions } from '../common/RowActions';

const evictionExportColumnsBase: ExportColumnOption[] = [
  { id: 'hotel', label: 'Hotel / Site' },
  { id: 'roomNo', label: 'Room / Unit' },
  { id: 'portRef', label: 'Port / NASS Ref' },
  { id: 'suName', label: 'Service User Name' },
  { id: 'noticeDate', label: 'Notice Issued Date' },
  { id: 'evictionDate', label: 'Eviction / Effective Date' },
  { id: 'evictionReason', label: 'Eviction Reason' },
  { id: 'status', label: 'Notice Status' },
  { id: 'notes', label: 'Case Notes / Comments' }
];

interface EvictionTableSectionProps {
  activeTab: 'dispersal' | 'eviction';
  onTabChange: (tab: 'dispersal' | 'eviction') => void;
  dispersalCount: number;
  evictionCount: number;
}

export const EvictionTableSection: React.FC<EvictionTableSectionProps> = ({
  onTabChange,
  dispersalCount,
  evictionCount
}) => {
  const {
    defaultSiteFilter,
    evictionRecords,
    addEvictionRecord,
    updateEvictionRecord,
    deleteEvictionRecord,
    dailyRegisterRecords,
    updateDailyRegisterRecord,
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
    saveColumns,
    resetToDefault
  } = useTableSchema<EvictionRecord>('evictions', EVICTION_TABLE_COLUMNS);

  const [searchQuery, setSearchQuery] = useState('');
  const [siteFilter, setSiteFilter] = useState(defaultSiteFilter);

  // Sync with active property switcher in Header
  useEffect(() => {
    setSiteFilter(defaultSiteFilter);
  }, [defaultSiteFilter]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sortKey, setSortKey] = useState<string>('evictionDate');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const [isSchemaModalOpen, setIsSchemaModalOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<EvictionRecord | null>(null);
  const [viewingRecord, setViewingRecord] = useState<EvictionRecord | null>(null);

  const filteredRecords = useMemo(() => {
    return evictionRecords.filter(r => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch = !q || 
        r.suName.toLowerCase().includes(q) ||
        r.portRef.toLowerCase().includes(q) ||
        (r.roomNo && r.roomNo.toLowerCase().includes(q)) ||
        (r.evictionReason && r.evictionReason.toLowerCase().includes(q)) ||
        (r.hotel && r.hotel.toLowerCase().includes(q)) ||
        (r.notes && r.notes.toLowerCase().includes(q));

      const matchesSite = isSitePermitted(r.hotel, siteFilter);
      const matchesStatus = statusFilter === 'all' || r.status === statusFilter;

      return matchesSearch && matchesSite && matchesStatus;
    });
  }, [evictionRecords, isSitePermitted, searchQuery, siteFilter, statusFilter]);

  const sortedRecords = useMemo(() => {
    return [...filteredRecords].sort((a: any, b: any) => {
      const valA = a[sortKey] ?? '';
      const valB = b[sortKey] ?? '';
      return sortOrder === 'asc' 
        ? String(valA).localeCompare(String(valB)) 
        : String(valB).localeCompare(String(valA));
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

  const handleCreateSubmit = (data: Partial<EvictionRecord>) => {
    const recordStatus = data.status || 'Notice Issued';
    let effectiveSite = data.hotel || (siteFilter !== 'all' ? siteFilter : (assignedSite || allowedSites[0] || 'Brit Hotel'));
    if (!canAccessAllSites()) {
      if ((allowedSites || []).length <= 1) {
        effectiveSite = allowedSites[0] || assignedSite;
      } else if (!allowedSites.some(s => s.toLowerCase() === (effectiveSite || '').toLowerCase())) {
        alert('You can only record evictions for your assigned sites.');
        return;
      }
    }

    addEvictionRecord({
      hotel: effectiveSite,
      roomNo: data.roomNo || '',
      portRef: data.portRef || '',
      suName: data.suName || '',
      noticeDate: data.noticeDate || new Date().toISOString().slice(0, 10),
      evictionDate: data.evictionDate || new Date().toISOString().slice(0, 10),
      evictionReason: data.evictionReason || '',
      status: recordStatus,
      notes: data.notes || '',
      attachments: []
    } as any);

    if (recordStatus === 'Evicted' && data.portRef) {
      const matched = dailyRegisterRecords.find(dr => dr.portRef.toLowerCase().trim() === data.portRef?.toLowerCase().trim());
      if (matched) {
        updateDailyRegisterRecord(matched.id, { occupied: 'No', availableToBook: 'Yes' });
      }
    }

    setIsCreateModalOpen(false);
  };

  const handleEditSubmit = (data: Partial<EvictionRecord>) => {
    if (!editingRecord) return;
    const newStatus = data.status || editingRecord.status;
    updateEvictionRecord(editingRecord.id, { ...editingRecord, ...data });

    if (newStatus === 'Evicted' && editingRecord.status !== 'Evicted') {
      const matched = dailyRegisterRecords.find(dr => 
        dr.portRef.toLowerCase().trim() === editingRecord.portRef.toLowerCase().trim()
      );
      if (matched) {
        updateDailyRegisterRecord(matched.id, { occupied: 'No', availableToBook: 'Yes' });
      }
    }
    setEditingRecord(null);
  };

  const getExportDataForScope = (scope: ExportScope, startDate?: string, endDate?: string) => {
    if (scope === 'selected') return filterBySelectedExportIds(evictionRecords);
    if (scope === 'filtered') return sortedRecords;
    if (scope === 'custom' && startDate && endDate) {
      return evictionRecords.filter(d => {
        const val = d.evictionDate || d.noticeDate || '';
        return (!startDate || val >= startDate) && (!endDate || val <= endDate);
      });
    }
    return evictionRecords;
  };

  const calculateDateRangeCount = (startDate: string, endDate: string): number => {
    return evictionRecords.filter(d => {
      const val = d.evictionDate || d.noticeDate || '';
      return (!startDate || val >= startDate) && (!endDate || val <= endDate);
    }).length;
  };

  // Base columns + every other saved field on the records (full record data)
  const evictionExportColumns = buildFullExportColumns(evictionRecords, evictionExportColumnsBase);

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
      ? evictionExportColumns.filter(c => selectedColumns.includes(c.id))
      : evictionExportColumns;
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
      ? evictionExportColumns.filter(c => selectedColumns.includes(c.id))
      : evictionExportColumns;
    const headers = cols.map(c => c.label);
    const rows = raw.map(row => cols.map(c => exportCellValue(row, c.id)));

    if (format === 'csv') {
      exportTableToCsv({ filename: 'Eviction_Notices_Log.xlsx', headers, rows });
    } else {
      exportTableToPdf({
        filename: `Evictions_${new Date().toISOString().slice(0, 10)}.pdf`,
        title: 'Cessation & Eviction Notices Log',
        subtitle: `Eviction notices for ${siteFilter === 'all' ? 'All Permitted Sites' : siteFilter}`,
        headers,
        rows,
        orientation
      });
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Banner, Header, Actions & Filters in ONE unified section */}
      <div className="bg-white border border-[#e5e5e5] rounded-xs p-4 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-red-50 border border-red-200 text-[#a4262c] rounded-xs">
              <UserMinus className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold text-[#242424] tracking-tight">Cessation &amp; Eviction Notices</h1>
                <span className="text-xs bg-red-50 text-[#a4262c] font-semibold px-2 py-0.5 rounded-xs border border-red-200">
                  {filteredRecords.length} Eviction Notices
                </span>
              </div>
              <p className="text-xs text-neutral-500">Cessation notices, appeals and room vacation orders.</p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap sm:shrink-0 sm:whitespace-nowrap">
            {/* Tab Switcher: Dispersal Sheet | Cessation & Eviction Notices */}
            <div className="flex items-center bg-[#f3f2f1] p-0.5 rounded-xs border border-[#e5e5e5]">
              <button
                type="button"
                id="tab-switcher-dispersal"
                onClick={() => onTabChange('dispersal')}
                className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-xs text-[#605e5c] hover:text-[#242424] transition-colors cursor-pointer"
              >
                <Send className="w-3 h-3 text-[#0078d4]" />
                <span>Dispersals</span>
                <span className="text-[10px] px-1.5 py-0.2 rounded-full font-bold bg-[#e1dfdd] text-[#605e5c]">
                  {dispersalCount}
                </span>
              </button>

              <button
                type="button"
                id="tab-switcher-eviction"
                onClick={() => onTabChange('eviction')}
                className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-xs bg-white text-[#a4262c] shadow-2xs cursor-pointer"
              >
                <UserMinus className="w-3 h-3 text-[#a4262c]" />
                <span>Eviction Notices</span>
                <span className="text-[10px] px-1.5 py-0.2 rounded-full font-bold bg-red-100 text-[#a4262c]">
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
              moduleName="Evictions"
              totalRecordCount={evictionRecords.length}
              filteredRecordCount={filteredRecords.length}
              defaultOrientation="landscape"
              dateRangeRecordCount={calculateDateRangeCount}
              availableColumns={evictionExportColumns}
              records={evictionRecords}
              getPreviewData={getExportPreviewData}
              onExport={handlePerformExport}
              buttonVariant="toolbar"
            />

            {canCreateRecord() && (
              <button
                onClick={() => setIsCreateModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#a4262c] hover:bg-[#8f1d22] text-white rounded-xs shadow-2xs transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ Record Eviction</span>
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
              placeholder="Search Port Ref, SU Name, Room..."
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
            value={statusFilter}
            onChange={e => { setStatusFilter(e.target.value); setCurrentPage(1); }}
            className="w-full px-3 py-1.5 bg-[#fbfbfa] border border-[#e5e5e5] rounded-xs text-xs text-[#242424] focus:bg-white focus:border-[#0d9488] focus:ring-1 focus:ring-[#0d9488] outline-hidden transition-all"
          >
            <option value="all">All Statuses</option>
            <option value="Notice Issued">Notice Issued</option>
            <option value="Pending Appeal">Pending Appeal</option>
            <option value="Evicted">Evicted</option>
          </select>
        </div>
      </div>

      {/* Main Table */}
      <div className="bg-white border border-[#e5e5e5] rounded-xs overflow-hidden shadow-2xs min-h-[500px] lg:min-h-[calc(100vh-270px)] flex flex-col justify-between">
        <div className="overflow-x-auto flex-1">
          <table className="w-full text-left text-xs border-collapse min-w-[1100px]">
            <thead>
              <tr className="bg-[#faf9f8] border-b border-[#edebe9] text-[#605e5c] font-semibold select-none whitespace-nowrap">
                <th className="p-2.5 cursor-pointer hover:bg-[#edebe9]" onClick={() => handleSort('hotel')}>
                  <div className="flex items-center gap-1.5">
                    <span>Hotel</span>
                    {sortKey === 'hotel' ? (sortOrder === 'asc' ? <ArrowUp className="w-3 h-3 text-[#0078d4]" /> : <ArrowDown className="w-3 h-3 text-[#0078d4]" />) : <ArrowUpDown className="w-3 h-3 text-[#a19f9d]" />}
                  </div>
                </th>
                <th className="p-2.5">Room</th>
                <th className="p-2.5 cursor-pointer hover:bg-[#edebe9]" onClick={() => handleSort('portRef')}>
                  <div className="flex items-center gap-1.5">
                    <span>Port Ref</span>
                    {sortKey === 'portRef' ? (sortOrder === 'asc' ? <ArrowUp className="w-3 h-3 text-[#0078d4]" /> : <ArrowDown className="w-3 h-3 text-[#0078d4]" />) : <ArrowUpDown className="w-3 h-3 text-[#a19f9d]" />}
                  </div>
                </th>
                <th className="p-2.5 cursor-pointer hover:bg-[#edebe9]" onClick={() => handleSort('suName')}>
                  <div className="flex items-center gap-1.5">
                    <span>SU Name</span>
                    {sortKey === 'suName' ? (sortOrder === 'asc' ? <ArrowUp className="w-3 h-3 text-[#0078d4]" /> : <ArrowDown className="w-3 h-3 text-[#0078d4]" />) : <ArrowUpDown className="w-3 h-3 text-[#a19f9d]" />}
                  </div>
                </th>
                <th className="p-2.5">Notice Date</th>
                <th className="p-2.5 cursor-pointer hover:bg-[#edebe9]" onClick={() => handleSort('evictionDate')}>
                  <div className="flex items-center gap-1.5">
                    <span>Eviction Date</span>
                    {sortKey === 'evictionDate' ? (sortOrder === 'asc' ? <ArrowUp className="w-3 h-3 text-[#0078d4]" /> : <ArrowDown className="w-3 h-3 text-[#0078d4]" />) : <ArrowUpDown className="w-3 h-3 text-[#a19f9d]" />}
                  </div>
                </th>
                <th className="p-2.5">Reason</th>
                <th className="p-2.5">Status</th>
                <th className="p-2.5 text-right w-24 sticky right-0 bg-[#faf9f8] shadow-[-2px_0_4px_rgba(0,0,0,0.04)]">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#edebe9] text-[#323130]">
              {paginatedRecords.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-[#605e5c]">
                    <UserMinus className="w-8 h-8 mx-auto text-neutral-300 mb-2" />
                    <p className="font-semibold text-sm text-[#242424]">No eviction records logged</p>
                    <p className="text-xs text-[#605e5c] mt-0.5">Click '+ Record Eviction' if an eviction or cessation notice is served.</p>
                  </td>
                </tr>
              ) : (
                paginatedRecords.map(evict => (
                  <tr key={evict.id} className="hover:bg-[#fdf3f4] transition-colors">
                    <td className="p-2.5 font-medium">{evict.hotel}</td>
                    <td className="p-2.5 font-mono text-[#0f766e]">{evict.roomNo || '—'}</td>
                    <td className="p-2.5 font-mono text-indigo-700">{evict.portRef}</td>
                    <td className="p-2.5 font-semibold text-[#242424]">{evict.suName}</td>
                    <td className="p-2.5 text-[#605e5c]">{evict.noticeDate || '—'}</td>
                    <td className="p-2.5 font-medium">{evict.evictionDate}</td>
                    <td className="p-2.5 max-w-xs truncate text-[#323130]" title={evict.evictionReason}>
                      {evict.evictionReason}
                    </td>
                    <td className="p-2.5">
                      <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        evict.status === 'Evicted' 
                          ? 'bg-red-100 text-red-800 border border-red-200' 
                          : evict.status === 'Pending Appeal' 
                            ? 'bg-purple-100 text-purple-800' 
                            : 'bg-amber-100 text-amber-800'
                      }`}>
                        {evict.status}
                      </span>
                    </td>
                    <td className="p-2.5 text-right whitespace-nowrap sticky right-0 bg-white/95 backdrop-blur-xs shadow-[-2px_0_4px_rgba(0,0,0,0.04)]">
                      <RowActions className="flex items-center justify-end gap-1.5">
                        <RecordExportButton record={evict as any} />
                        <button
                          onClick={() => setViewingRecord(evict)}
                          className="p-1 hover:bg-[#edebe9] text-[#605e5c] hover:text-[#242424] rounded-xs cursor-pointer"
                          title="View Details"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        {canEditRecord() && (
                          <button
                            onClick={() => setEditingRecord(evict)}
                            className="p-1 hover:bg-teal-50 text-[#0d9488] rounded-xs cursor-pointer"
                            title="Edit Eviction"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {canDeleteRecord() && (
                          <button
                            onClick={() => {
                              deleteEvictionRecord(evict.id);
                            }}
                            className="p-1 hover:bg-[#fdf3f4] text-[#a4262c] rounded-xs cursor-pointer"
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
      <DynamicRecordFormModal<EvictionRecord>
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Record Eviction Notice"
        columns={columns}
        initialValues={{
          hotel: (!canAccessAllSites() && (allowedSites || []).length <= 1) ? assignedSite : (siteFilter !== 'all' ? siteFilter : (assignedSite || allowedSites[0] || 'Brit Hotel')),
          noticeDate: new Date().toISOString().slice(0, 10),
          evictionDate: new Date().toISOString().slice(0, 10),
          status: 'Notice Issued'
        }}
        onSubmit={handleCreateSubmit}
        submitLabel="Save Eviction Record"
      />

      {/* Dynamic Edit Modal */}
      {editingRecord && (
        <DynamicRecordFormModal<EvictionRecord>
          isOpen={Boolean(editingRecord)}
          onClose={() => setEditingRecord(null)}
          title={`Edit Eviction: ${editingRecord.suName}`}
          columns={columns}
          initialValues={editingRecord}
          onSubmit={handleEditSubmit}
          submitLabel="Save Changes"
        />
      )}

      {/* Dynamic View Modal */}
      {viewingRecord && (
        <DynamicRecordViewModal<EvictionRecord>
          isOpen={Boolean(viewingRecord)}
          onClose={() => setViewingRecord(null)}
          title={`Eviction Details: ${viewingRecord.suName} (${viewingRecord.portRef})`}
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

      {/* Super Admin Schema Customizer */}
      <TableSchemaEditorModal<EvictionRecord>
        isOpen={isSchemaModalOpen}
        onClose={() => setIsSchemaModalOpen(false)}
        moduleTitle="Eviction Log Table"
        columns={columns}
        onSaveColumns={saveColumns}
        onResetToDefault={resetToDefault}
        currentUserRole={currentUserRole}
      />
    </div>
  );
};
