import React, { useState, useMemo, useEffect } from 'react';
import { filterBySelectedExportIds, pickExportRecords } from '../../utils/exportSelection';
import { buildFullExportColumns, exportCellValue } from '../../utils/fullRecordExport';
import { BulkActionToolbar } from '../common/BulkActionToolbar';
import { ClampedText } from '../common/ClampedText';
import { IconFileText as FileText, IconUpload as Upload, IconTrash as Trash2, IconEye as Eye, IconEdit as Edit3, IconSearch as Search, IconAdjustmentsHorizontal as SlidersHorizontal, IconArrowsSort as ArrowUpDown, IconArrowUp as ArrowUp, IconArrowDown as ArrowDown } from '@tabler/icons-react';
import { useApp } from '../../context/AppContext';
import { DocumentRecord } from '../../types';
import { Pagination } from '../common/Pagination';
import { ExportDropdown } from '../common/ExportDropdown';
import { ExportColumnOption, ExportFormat, ExportScope, ExportOrientation } from '../common/ExportModal';
import { exportTableToPdf } from '../../utils/pdfExport';
import { exportTableToCsv } from '../../utils/csvExport';
import { useTableSchema } from '../../hooks/useTableSchema';
import { DOCUMENTS_TABLE_COLUMNS } from '../../data/defaultTableSchemas';
import { TableSchemaEditorModal } from '../common/TableSchemaEditorModal';
import { DynamicRecordFormModal } from '../common/DynamicRecordFormModal';
import { DynamicRecordViewModal } from '../common/DynamicRecordViewModal';
import { TableColumnConfig } from '../../types/tableSchema';
import { DocumentUploadWizard, DocumentUploadTarget, SU_DOCUMENT_TYPES, PROPERTY_DOCUMENT_TYPES, GENERAL_DOCUMENT_TYPES } from './DocumentUploadWizard';
import { describeFirstAttachment } from '../../utils/repositoryDocuments';
import { RecordExportButton } from '../common/RecordExportButton';
import { RowActions } from '../common/RowActions';

const documentsExportColumnsBase: ExportColumnOption[] = [
  { id: 'documentTitle', label: 'Document Title' },
  { id: 'site', label: 'Hotel / Site' },
  { id: 'suName', label: 'Resident Name' },
  { id: 'refNumber', label: 'Port Ref' },
  { id: 'category', label: 'Category' },
  { id: 'fileFormat', label: 'Format' },
  { id: 'fileSizeKb', label: 'Size (KB)' },
  { id: 'confidentiality', label: 'Confidentiality' },
  { id: 'uploadedBy', label: 'Uploaded By' },
  { id: 'uploadDate', label: 'Upload Date' },
  { id: 'notes', label: 'Notes' }
];

export const DocumentsView: React.FC = () => {
  const {
    defaultSiteFilter,
    documents,
    allowedSites,
    addDocument,
    updateDocument,
    deleteDocument,
    canDeleteRecord,
    canEditRecord,
    canCreateRecord,
    canAccessAllSites,
    isSitePermitted,
    assignedSite,
    settings,
    currentUserName,
    currentUserRole , requestConfirmation } = useApp();

  // Table Schema Hook
  const {
    columns,
    visibleColumns,
    saveColumns,
    resetToDefault
  } = useTableSchema<DocumentRecord>('documents', DOCUMENTS_TABLE_COLUMNS);

  const [siteFilter, setSiteFilter] = useState<string>(defaultSiteFilter);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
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


  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(settings.pageSize || 10);
  const [sortKey, setSortKey] = useState<string>('uploadDate');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Modals
  const [isSchemaModalOpen, setIsSchemaModalOpen] = useState(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [uploadTarget, setUploadTarget] = useState<DocumentUploadTarget | null>(null);
  const [editingRecord, setEditingRecord] = useState<DocumentRecord | null>(null);
  const [viewingRecord, setViewingRecord] = useState<DocumentRecord | null>(null);

  const filteredData = useMemo(() => {
    return documents.filter(d => {
      if (!isSitePermitted(d.site, siteFilter)) return false;
      if (categoryFilter !== 'all' && d.category !== categoryFilter) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const str = `${d.documentTitle || ''} ${d.suName || ''} ${d.refNumber || ''} ${d.category || ''} ${d.uploadedBy || ''}`.toLowerCase();
        if (!str.includes(q)) return false;
      }
      return true;
    });
  }, [documents, isSitePermitted, siteFilter, categoryFilter, searchQuery]);

  const sortedData = useMemo(() => {
    return [...filteredData].sort((a: any, b: any) => {
      const valA = a[sortKey] ?? '';
      const valB = b[sortKey] ?? '';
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

  // The upload form follows what the wizard chose: document types for that kind of document, the linked
  // resident / property locked in, and no resident fields for property documents.
  const uploadColumns = useMemo<TableColumnConfig<DocumentRecord>[]>(() => {
    if (!uploadTarget) return columns;
    const types = uploadTarget.linkType === 'service_user' ? SU_DOCUMENT_TYPES : uploadTarget.linkType === 'property' ? PROPERTY_DOCUMENT_TYPES : GENERAL_DOCUMENT_TYPES;
    return columns
      .filter(c => !(uploadTarget.linkType === 'property' && (c.key === 'suName' || c.key === 'refNumber')))
      .filter(c => !(uploadTarget.linkType === 'general' && (c.key === 'suName' || c.key === 'refNumber')))
      .map(c => {
        if (c.key === 'category') return { ...c, optionCategory: undefined, allowQuickAdd: false, options: types };
        if (uploadTarget.linkType !== 'general' && (c.key === 'site' || c.key === 'suName' || c.key === 'refNumber')) return { ...c, editable: false };
        return c;
      });
  }, [columns, uploadTarget]);

  const handleCreateSubmit = (data: Partial<DocumentRecord>) => {
    let effectiveSite = data.site || (siteFilter !== 'all' ? siteFilter : allowedSites[0]);
    if (!canAccessAllSites()) {
      if ((allowedSites || []).length <= 1) {
        effectiveSite = allowedSites[0] || assignedSite;
      } else if (!allowedSites.some(s => s.toLowerCase() === (effectiveSite || '').toLowerCase())) {
        alert('You can only upload documents for your assigned sites.');
        return;
      }
    }
    addDocument({
      documentTitle: data.documentTitle || 'Untitled Document',
      suName: data.suName || '',
      refNumber: data.refNumber || '',
      category: (data.category as any) || 'Risk Assessment',
      site: effectiveSite || '',
      confidentiality: (data.confidentiality as any) || 'Restricted',
      uploadDate: data.uploadDate || new Date().toISOString().slice(0, 10),
      notes: data.notes || '',
      ...data,
      // The real file's size and format, and the person actually logged in
      fileFormat: (describeFirstAttachment(data.attachments).fileFormat || data.fileFormat || 'PDF') as any,
      fileSizeKb: describeFirstAttachment(data.attachments).fileSizeKb || Number(data.fileSizeKb) || 0,
      uploadedBy: currentUserName || data.uploadedBy || 'Staff',
      // What the document belongs to, so it also shows in that resident's / property's profile
      linkType: uploadTarget?.linkType || 'general',
      suId: uploadTarget?.suId,
      propertyId: uploadTarget?.propertyId,
      propertyName: uploadTarget?.propertyName,
      attachments: Array.isArray(data.attachments) ? data.attachments : []
    } as any);
    setIsUploadModalOpen(false);
    setUploadTarget(null);
  };

  const handleEditSubmit = (data: Partial<DocumentRecord>) => {
    if (!editingRecord) return;
    updateDocument(editingRecord.id, {
      ...editingRecord,
      ...data,
      attachments: Array.isArray(data.attachments) ? data.attachments : []
    });
    setEditingRecord(null);
  };

  // Export handlers
  const calculateDateRangeCount = (startDate: string, endDate: string): number => {
    return documents.filter(d => (!startDate || d.uploadDate >= startDate) && (!endDate || d.uploadDate <= endDate)).length;
  };

  // Base columns + every other saved field on the records (full record data)
  const documentsExportColumns = buildFullExportColumns(documents, documentsExportColumnsBase);

  const getExportDataForScope = (scope: ExportScope, startDate?: string, endDate?: string) => {
    let sourceData = documents;
    if (scope === 'selected') sourceData = filterBySelectedExportIds(sourceData);
    else if (scope === 'filtered') sourceData = sortedData;
    else if (scope === 'custom' && startDate && endDate) {
      sourceData = documents.filter(d => d.uploadDate >= startDate && d.uploadDate <= endDate);
    }
    return sourceData;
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
      ? documentsExportColumns.filter(c => selectedColumns.includes(c.id))
      : documentsExportColumns;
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
      ? documentsExportColumns.filter(c => selectedColumns.includes(c.id))
      : documentsExportColumns;
    const headers = cols.map(c => c.label);
    const rows = raw.map(row => cols.map(c => exportCellValue(row, c.id)));

    if (format === 'csv') {
      exportTableToCsv({ filename: 'Compliance_Documents.xlsx', headers, rows });
    } else {
      exportTableToPdf({
        filename: 'Compliance_Documents.pdf',
        title: 'Compliance & Document Repository Report',
        headers,
        rows,
        orientation
      });
    }
  };

  const renderColumnCell = (col: TableColumnConfig<DocumentRecord>, doc: DocumentRecord) => {
    if (col.renderCell) {
      return col.renderCell((doc as any)[col.key], doc);
    }

    const value = (doc as any)[col.key];

    if (col.badgeColors && value) {
      const badgeClass = col.badgeColors[value] || 'bg-gray-100 text-gray-800';
      return (
        <span className={`inline-flex items-center px-2 py-0.5 rounded-xs text-[11px] font-semibold ${badgeClass}`}>
          {value}
        </span>
      );
    }

    if (col.key === 'documentTitle') {
      return (
        <div className="flex items-center gap-2 font-semibold text-[#242424]">
          <FileText className="w-3.5 h-3.5 text-[#0078d4] shrink-0" />
          <span>{value}</span>
        </div>
      );
    }

    if (col.key === 'refNumber') {
      return <span className="font-mono text-[#0f766e]">{value || '—'}</span>;
    }

    if (col.key === 'fileFormat') {
      return (
        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#edebe9] text-[#323130] font-semibold">
          {value || 'PDF'}
        </span>
      );
    }

    if (col.type === 'date') {
      return <span className="font-mono text-[#323130]">{value || '—'}</span>;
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
            <div className="p-2.5 bg-slate-50 border border-slate-200 text-slate-700 rounded-xs">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold text-[#242424] tracking-tight">Compliance &amp; Document Repository</h1>
                <span className="text-xs bg-slate-50 text-slate-700 font-semibold px-2 py-0.5 rounded-xs border border-slate-200">
                  {filteredData.length} Documents
                </span>
              </div>
              <p className="text-xs text-neutral-500">Risk assessments, MOUs, medical assessments and support plans.</p>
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
              moduleName="Documents"
              totalRecordCount={documents.length}
              filteredRecordCount={filteredData.length}
              defaultOrientation="landscape"
              dateRangeRecordCount={calculateDateRangeCount}
              availableColumns={documentsExportColumns}
              records={documents}
              getPreviewData={getExportPreviewData}
              onExport={handlePerformExport}
              buttonVariant="toolbar"
            />

            {canCreateRecord && canCreateRecord() && (
              <button
                onClick={() => setIsWizardOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#0d9488] hover:bg-[#0f766e] text-white rounded-xs shadow-2xs transition-colors"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>+ Upload Document</span>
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
              placeholder="Search document title, resident, ref..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 bg-[#fbfbfa] border border-[#e5e5e5] rounded-xs text-xs text-[#242424] placeholder-neutral-400 focus:bg-white focus:border-[#0d9488] focus:ring-1 focus:ring-[#0d9488] outline-hidden transition-all"
            />
          </div>

          <select
            value={siteFilter}
            onChange={e => setSiteFilter(e.target.value)}
            disabled={!canAccessAllSites() && (allowedSites || []).length <= 1}
            className="w-full px-3 py-1.5 bg-[#fbfbfa] border border-[#e5e5e5] rounded-xs text-xs text-[#242424] focus:bg-white focus:border-[#0d9488] focus:ring-1 focus:ring-[#0d9488] outline-hidden transition-all disabled:opacity-60"
          >
            {(canAccessAllSites() || (allowedSites && allowedSites.length > 1)) && (
              <option value="all">
                {canAccessAllSites() ? `All Sites (${allowedSites.length})` : `All Assigned Sites (${allowedSites.length})`}
              </option>
            )}
            {allowedSites.map((s, idx) => <option key={`${s}-${idx}`} value={s}>{s}</option>)}
          </select>

          <select
            value={categoryFilter}
            onChange={e => setCategoryFilter(e.target.value)}
            className="w-full px-3 py-1.5 bg-[#fbfbfa] border border-[#e5e5e5] rounded-xs text-xs text-[#242424] focus:bg-white focus:border-[#0d9488] focus:ring-1 focus:ring-[#0d9488] outline-hidden transition-all"
          >
            <option value="all">All Categories</option>
            <option value="Risk Assessment">Risk Assessment</option>
            <option value="Safeguarding Plan">Safeguarding Plan</option>
            <option value="Medical Assessment">Medical Assessment</option>
            <option value="Incident Report">Incident Report</option>
            <option value="Proof of Support">Proof of Support</option>
            <option value="Consent Form">Consent Form</option>
          </select>
        </div>
      </div>

      {/* Main Table Panel */}
      <div className="bg-white border border-[#e5e5e5] rounded-xs overflow-hidden shadow-2xs min-h-[520px] lg:min-h-[calc(100vh-270px)] flex flex-col justify-between">
        <div className="overflow-x-auto flex-1">
          <table className="w-full text-left text-xs border-collapse min-w-[1050px]">
            <thead>
              <tr className="bg-[#faf9f8] border-b border-[#edebe9] text-[#605e5c] font-semibold select-none whitespace-nowrap">
                <th className="p-2.5 w-10 text-center sticky left-0 bg-[#faf9f8] z-10 border-r border-[#edebe9]">
                  <input 
                    type="checkbox" 
                    className="cursor-pointer"
                    checked={paginatedData.length > 0 && selectedIds.length === paginatedData.length}
                    onChange={handleToggleSelectAll}
                  />
                </th>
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
                    <FileText className="w-8 h-8 mx-auto text-neutral-300 mb-2" />
                    <p className="font-semibold text-sm text-[#242424]">No documents found</p>
                    <p className="text-xs text-[#605e5c] mt-0.5">Click 'Upload Document' to index a new compliance file.</p>
                  </td>
                </tr>
              ) : (
                paginatedData.map(doc => (
                  <tr 
                    key={doc.id} 
                    className={`transition-colors cursor-pointer group ${selectedIds.includes(doc.id) ? 'bg-[#e5f3ff]' : 'hover:bg-[#f3f8fd]'}`}
                    onClick={() => setViewingRecord(doc)}
                  >
                    <td className="p-2.5 text-center sticky left-0 bg-white group-hover:bg-[#f3f8fd] z-10 border-r border-[#edebe9]" onClick={e => e.stopPropagation()}>
                      <input 
                        type="checkbox" 
                        className="cursor-pointer"
                        checked={selectedIds.includes(doc.id)}
                        onChange={(e) => handleToggleSelect(e, doc.id)}
                      />
                    </td>
                    {visibleColumns.map(col => (
                      <td key={String(col.key)} className="p-2.5">
                        {renderColumnCell(col, doc)}
                      </td>
                    ))}
                    <td className="p-2.5 text-right whitespace-nowrap sticky right-0 bg-white/95 backdrop-blur-xs shadow-[-2px_0_4px_rgba(0,0,0,0.04)]">
                      <RowActions className="flex items-center justify-end gap-1.5">
                        <RecordExportButton record={doc as any} />
                        <button
                          onClick={() => setViewingRecord(doc)}
                          className="p-1 hover:bg-[#edebe9] text-[#605e5c] hover:text-[#242424] rounded-xs transition-colors"
                          title="View Document Details"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        {canEditRecord && canEditRecord(doc.site) && (
                          <button
                            onClick={() => setEditingRecord(doc)}
                            className="p-1 hover:bg-[#f0fdfa] text-[#0d9488] rounded-xs transition-colors"
                            title="Edit Document Info"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {canDeleteRecord() && (
                          <button
                            onClick={() => {
                              deleteDocument(doc.id);
                            }}
                            className="p-1 hover:bg-[#fdf3f4] text-[#a4262c] rounded-xs transition-colors"
                            title="Delete Document"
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

        {/* Pagination */}
        <Pagination
          currentPage={currentPage}
          pageSize={pageSize}
          totalItems={filteredData.length}
          onPageChange={setCurrentPage}
          onPageSizeChange={size => { setPageSize(size); setCurrentPage(1); }}
        />
      </div>

      {/* Step 1: what is the document for? */}
      <DocumentUploadWizard
        isOpen={isWizardOpen}
        onClose={() => setIsWizardOpen(false)}
        onSelect={target => { setUploadTarget(target); setIsWizardOpen(false); setIsUploadModalOpen(true); }}
      />

      {/* Step 2: the document form for that kind of document */}
      {uploadTarget && (
        <DynamicRecordFormModal<DocumentRecord>
          isOpen={isUploadModalOpen}
          onClose={() => { setIsUploadModalOpen(false); setUploadTarget(null); }}
          title={
            uploadTarget.linkType === 'service_user' ? `Upload Document - ${uploadTarget.suName}`
              : uploadTarget.linkType === 'property' ? `Upload Document - ${uploadTarget.propertyName}`
              : 'Upload & Index Document'
          }
          columns={uploadColumns}
          initialValues={{
            documentTitle: '',
            suName: uploadTarget.suName || '',
            refNumber: uploadTarget.refNumber || '',
            category: uploadTarget.category as any,
            site: uploadTarget.site,
            fileFormat: 'PDF',
            fileSizeKb: 0,
            confidentiality: 'Restricted',
            uploadDate: new Date().toISOString().slice(0, 10),
            notes: '',
            attachments: []
          }}
          onSubmit={handleCreateSubmit}
          submitLabel="Upload Document"
        />
      )}

      {/* Dynamic Edit Modal */}
      {editingRecord && (
        <DynamicRecordFormModal<DocumentRecord>
          isOpen={Boolean(editingRecord)}
          onClose={() => setEditingRecord(null)}
          title={`Edit Document - ${editingRecord.documentTitle}`}
          columns={columns}
          initialValues={editingRecord}
          onSubmit={handleEditSubmit}
          submitLabel="Save Changes"
        />
      )}

      {/* Dynamic View Details Modal */}
      {viewingRecord && (
        <DynamicRecordViewModal<DocumentRecord>
          isOpen={Boolean(viewingRecord)}
          onClose={() => setViewingRecord(null)}
          title={`Document Details - ${viewingRecord.documentTitle}`}
          columns={columns}
          record={viewingRecord}
          onEdit={() => {
            const rec = viewingRecord;
            setViewingRecord(null);
            setEditingRecord(rec);
          }}
          canEdit={canEditRecord ? canEditRecord(viewingRecord.site) : true}
        />
      )}

      {/* Super Admin Table Schema Customizer Modal */}
      <TableSchemaEditorModal<DocumentRecord>
        isOpen={isSchemaModalOpen}
        onClose={() => setIsSchemaModalOpen(false)}
        moduleTitle="Compliance & Document Repository"
        columns={columns}
        onSaveColumns={saveColumns}
        onResetToDefault={resetToDefault}
        currentUserRole={currentUserRole}
      />
    </div>
  );
};
