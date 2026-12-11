import React, { useState, useMemo, useEffect } from 'react';
import { filterBySelectedExportIds, pickExportRecords } from '../../utils/exportSelection';
import { buildFullExportColumns, exportCellValue } from '../../utils/fullRecordExport';
import { BulkActionToolbar } from '../common/BulkActionToolbar';
import { ClampedText } from '../common/ClampedText';
import { IconHeartHandshake as HeartHandshake, IconSearch as Search, IconBuilding as Building2, IconStack2 as Layers, IconTable as Grid3X3, IconPlus as Plus, IconTrash as Trash2, IconEdit as Edit3, IconPhone as Phone, IconMail as Mail, IconEye as Eye, IconAdjustmentsHorizontal as SlidersHorizontal, IconArrowsSort as ArrowUpDown, IconArrowUp as ArrowUp, IconArrowDown as ArrowDown } from '@tabler/icons-react';
import { useApp } from '../../context/AppContext';
import { SDVCSAgency } from '../../types';
import { Pagination } from '../common/Pagination';
import { exportTableToCsv } from '../../utils/csvExport';
import { exportTableToPdf } from '../../utils/pdfExport';
import { useTableSchema } from '../../hooks/useTableSchema';
import { VCS_AGENCIES_TABLE_COLUMNS } from '../../data/defaultTableSchemas';
import { TableSchemaEditorModal } from '../common/TableSchemaEditorModal';
import { DynamicRecordFormModal } from '../common/DynamicRecordFormModal';
import { DynamicRecordViewModal } from '../common/DynamicRecordViewModal';
import { TableColumnConfig } from '../../types/tableSchema';
import { ExportDropdown } from '../common/ExportDropdown';
import { ExportColumnOption, ExportFormat, ExportScope, ExportOrientation } from '../common/ExportModal';
import { RecordExportButton } from '../common/RecordExportButton';
import { RowActions } from '../common/RowActions';

const vcsExportColumnsBase: ExportColumnOption[] = [
  { id: 'hotelName', label: 'Hotel / Site' },
  { id: 'agencyName', label: 'Agency Name' },
  { id: 'category', label: 'Support Category' },
  { id: 'servicesProvided', label: 'Services Provided' },
  { id: 'contactPerson', label: 'Key Contact' },
  { id: 'contactNumber', label: 'Phone Number' },
  { id: 'email', label: 'Email Address' },
  { id: 'address', label: 'Location / Address' },
  { id: 'notes', label: 'Operational Notes' }
];

export const SDVCSDirectoryView: React.FC = () => {
  const {
    defaultSiteFilter,
    vcsAgencies,
    addVCSAgency,
    updateVCSAgency,
    deleteVCSAgency,
    assignedSite,
    allowedSites,
    canAccessAllSites,
    isSitePermitted,
    canCreateRecord,
    canEditRecord,
    canDeleteRecord,
    currentUserRole,
    sites
  , requestConfirmation } = useApp();

  // Table Schema Hook
  const {
    columns,
    visibleColumns,
    saveColumns,
    resetToDefault
  } = useTableSchema<SDVCSAgency>('vcsDirectory', VCS_AGENCIES_TABLE_COLUMNS);

  const [selectedProperty, setSelectedProperty] = useState<string>(defaultSiteFilter);

  useEffect(() => {
    setSelectedProperty(defaultSiteFilter);
  }, [defaultSiteFilter]);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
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

  const [gridMode, setGridMode] = useState<'table' | 'matrix'>('table');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [sortKey, setSortKey] = useState<string>('agencyName');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  // Modals
  const [isSchemaModalOpen, setIsSchemaModalOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingAgency, setEditingAgency] = useState<SDVCSAgency | null>(null);
  const [viewDetailAgency, setViewDetailAgency] = useState<SDVCSAgency | null>(null);

  const categories = [
    'All Categories',
    'Charity & Welfare',
    'Food & Nutrition',
    'Family & Children',
    'ESOL & Education',
    'Faith & Community',
    'Advocacy & Legal',
    'Statutory / Council'
  ];

  // Dynamically assemble authoritative active property names from Property Management
  const hotelFilterOptions = useMemo(() => {
    const set = new Set<string>();
    (sites || [])
      .filter(s => (s as any).status !== 'Decommissioned' && (s as any).status !== 'Archived')
      .forEach(s => {
        const name = typeof s === 'string' ? s : s?.name;
        if (name && name !== 'All Sites' && name !== 'all') set.add(name);
      });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [sites]);

  // Robust property matching between cluster shorthands and full site names
  const matchesPropertyName = (recordHotel?: string, filterHotel?: string): boolean => {
    if (!filterHotel || filterHotel === 'all') return true;
    if (!recordHotel) return false;
    const r = recordHotel.toLowerCase().trim();
    const f = filterHotel.toLowerCase().trim();
    if (r === f) return true;
    if (r.includes(f) || f.includes(r)) return true;
    const clean = (s: string) => s.replace(/^(hotel|ibis|mercure|ramada|holiday inn|express|styles|london|manchester|birmingham)\s+/i, '').replace(/[^a-z0-9]/g, '');
    const cleanR = clean(r);
    const cleanF = clean(f);
    return cleanR.length > 2 && cleanF.length > 2 && (cleanR.includes(cleanF) || cleanF.includes(cleanR));
  };

  const filteredAgencies = useMemo(() => {
    return vcsAgencies.filter(a => {
      const matchesProperty = isSitePermitted(a.hotelName, selectedProperty);
      const matchesCategory = selectedCategory === 'all' || selectedCategory === 'All Categories' || a.category === selectedCategory;
      const q = searchQuery.toLowerCase().trim();
      const matchesQuery = !q || 
        (a.agencyName && a.agencyName.toLowerCase().includes(q)) ||
        (a.hotelName && a.hotelName.toLowerCase().includes(q)) ||
        (a.servicesProvided && a.servicesProvided.toLowerCase().includes(q)) ||
        (a.category && a.category.toLowerCase().includes(q)) ||
        (a.contactPerson && a.contactPerson.toLowerCase().includes(q)) ||
        (a.contactNumber && a.contactNumber.toLowerCase().includes(q)) ||
        (a.email && a.email.toLowerCase().includes(q));

      return matchesProperty && matchesCategory && matchesQuery;
    });
  }, [vcsAgencies, isSitePermitted, selectedProperty, selectedCategory, searchQuery]);

  const sortedAgencies = useMemo(() => {
    return [...filteredAgencies].sort((a: any, b: any) => {
      const valA = a[sortKey] ?? '';
      const valB = b[sortKey] ?? '';
      return sortOrder === 'asc' 
        ? String(valA).localeCompare(String(valB)) 
        : String(valB).localeCompare(String(valA));
    });
  }, [filteredAgencies, sortKey, sortOrder]);

  const paginatedAgencies = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return sortedAgencies.slice(startIndex, startIndex + pageSize);
  }, [sortedAgencies, currentPage, pageSize]);

  const handleSort = (key: string) => {
    if (sortKey === key) {
      setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(key);
      setSortOrder('asc');
    }
  };

  const handleCreateSubmit = (data: Partial<SDVCSAgency>) => {
    let effectiveHotel = data.hotelName || (selectedProperty !== 'all' ? selectedProperty : allowedSites[0]);
    if (!canAccessAllSites()) {
      if ((allowedSites || []).length <= 1) {
        effectiveHotel = allowedSites[0] || assignedSite;
      } else if (!allowedSites.some(s => s.toLowerCase() === (effectiveHotel || '').toLowerCase())) {
        alert('You can only add agencies for your assigned sites.');
        return;
      }
    }

    addVCSAgency({
      hotelName: effectiveHotel || '',
      agencyName: data.agencyName || '',
      category: (data.category as any) || 'Charity & Welfare',
      servicesProvided: data.servicesProvided || '',
      contactPerson: data.contactPerson || '',
      contactNumber: data.contactNumber || '',
      email: data.email || '',
      address: data.address || '',
      notes: data.notes || '',
      attachments: data.attachments || []
    });
    setIsAddModalOpen(false);
  };

  const handleEditSubmit = (data: Partial<SDVCSAgency>) => {
    if (!editingAgency) return;
    updateVCSAgency(editingAgency.id, {
      ...editingAgency,
      ...data,
      attachments: Array.isArray((data as any).attachments) ? (data as any).attachments : []
    });
    setEditingAgency(null);
  };

  // Export Handlers with Custom Download & PDF/CSV Options
  // Base columns + every other saved field on the records (full record data)
  const vcsExportColumns = buildFullExportColumns(vcsAgencies, vcsExportColumnsBase);

  const getExportDataForScope = (scope: ExportScope, startDate?: string, endDate?: string) => {
    let sourceData = vcsAgencies;
    if (scope === 'selected') sourceData = filterBySelectedExportIds(sourceData);
    else if (scope === 'filtered') sourceData = sortedAgencies;
    else if (scope === 'custom' && startDate && endDate) {
      sourceData = vcsAgencies.filter(a => {
        const d = (a as any).createdAt ? (a as any).createdAt.slice(0, 10) : '';
        return (!startDate || d >= startDate) && (!endDate || d <= endDate);
      });
    }
    return sourceData;
  };

  const calculateDateRangeCount = (startDate: string, endDate: string): number => {
    return vcsAgencies.filter(a => {
      const d = (a as any).createdAt ? (a as any).createdAt.slice(0, 10) : '';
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
      ? vcsExportColumns.filter(c => selectedColumns.includes(c.id))
      : vcsExportColumns;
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
      ? vcsExportColumns.filter(c => selectedColumns.includes(c.id))
      : vcsExportColumns;
    const headers = cols.map(c => c.label);
    const rows = raw.map(row => cols.map(c => exportCellValue(row, c.id)));

    if (format === 'csv') {
      exportTableToCsv({ 
        filename: `SD_VCS_Support_Agencies_${selectedProperty === 'all' ? 'All_Properties' : selectedProperty.replace(/\s+/g, '_')}.xlsx`, 
        headers, 
        rows 
      });
    } else {
      exportTableToPdf({
        filename: `SD_VCS_Support_Agencies_${selectedProperty === 'all' ? 'All_Properties' : selectedProperty.replace(/\s+/g, '_')}.pdf`,
        title: 'SD VCS Support Agencies & Community Partners Directory',
        headers,
        rows,
        orientation
      });
    }
  };

  const getCategoryBadgeColor = (category?: string) => {
    switch (category) {
      case 'Food & Nutrition':
        return 'bg-amber-50 text-amber-800 border-amber-200';
      case 'Family & Children':
        return 'bg-pink-50 text-pink-800 border-pink-200';
      case 'ESOL & Education':
        return 'bg-blue-50 text-blue-800 border-blue-200';
      case 'Faith & Community':
        return 'bg-purple-50 text-purple-800 border-purple-200';
      case 'Advocacy & Legal':
        return 'bg-teal-50 text-teal-800 border-teal-200';
      case 'Statutory / Council':
        return 'bg-emerald-50 text-emerald-800 border-emerald-200';
      default:
        return 'bg-gray-50 text-gray-800 border-gray-200';
    }
  };

  const renderColumnCell = (col: TableColumnConfig<SDVCSAgency>, agency: SDVCSAgency) => {
    if (col.renderCell) {
      return col.renderCell((agency as any)[col.key], agency);
    }

    const value = (agency as any)[col.key];

    if (col.key === 'category') {
      return (
        <span className={`inline-flex items-center text-[10px] font-semibold px-2 py-0.5 rounded-xs border ${getCategoryBadgeColor(value)}`}>
          {value || 'General Support'}
        </span>
      );
    }

    if (col.key === 'hotelName') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-xs bg-[#f3f2f1] border border-[#e1dfdd] text-[11px] font-semibold text-[#242424]">
          <Building2 className="w-3 h-3 text-[#0d9488]" />
          {value}
        </span>
      );
    }

    if (col.key === 'agencyName') {
      return <span className="font-bold text-[#242424]">{value || '—'}</span>;
    }

    if (col.key === 'contactNumber' && value) {
      return (
        <div className="flex items-center gap-1 font-mono text-[#323130] text-[11px]">
          <Phone className="w-3 h-3 text-[#8a8886]" />
          <span>{value}</span>
        </div>
      );
    }

    if (col.key === 'email' && value) {
      return (
        <div className="flex items-center gap-1 text-[#0078d4] text-[11px] hover:underline">
          <Mail className="w-3 h-3 text-[#8a8886]" />
          <span>{value}</span>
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
            <div className="p-2.5 bg-teal-50 border border-teal-200 text-[#0d9488] rounded-xs">
              <HeartHandshake className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold text-[#242424] tracking-tight">SD VCS Support Agencies</h1>
                <span className="text-xs bg-[#f0fdfa] text-[#0f766e] font-semibold px-2 py-0.5 rounded-xs border border-[#99f6e4]">
                  {filteredAgencies.length} Partner Organisations
                </span>
              </div>
              <p className="text-xs text-neutral-500">Voluntary, community and faith sector partners by property.</p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap sm:shrink-0 sm:whitespace-nowrap">
            {/* View Mode Switcher */}
            <div className="inline-flex rounded-xs border border-[#e5e5e5] p-0.5 bg-[#fbfbfa]">
              <button
                type="button"
                onClick={() => setGridMode('table')}
                className={`flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-xs transition-all ${
                  gridMode === 'table' ? 'bg-[#0d9488] text-white shadow-2xs' : 'text-neutral-600 hover:text-[#242424]'
                }`}
              >
                <Grid3X3 className="w-3.5 h-3.5" />
                <span>Table</span>
              </button>
              <button
                type="button"
                onClick={() => setGridMode('matrix')}
                className={`flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-xs transition-all ${
                  gridMode === 'matrix' ? 'bg-[#0d9488] text-white shadow-2xs' : 'text-neutral-600 hover:text-[#242424]'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Matrix</span>
              </button>
            </div>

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
              moduleName="VCS Agencies"
              totalRecordCount={vcsAgencies.length}
              filteredRecordCount={filteredAgencies.length}
              defaultOrientation="landscape"
              dateRangeRecordCount={calculateDateRangeCount}
              availableColumns={vcsExportColumns}
              records={vcsAgencies}
              getPreviewData={getExportPreviewData}
              onExport={handlePerformExport}
              buttonVariant="toolbar"
            />

            {canCreateRecord() && (
              <button
                onClick={() => setIsAddModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#0d9488] hover:bg-[#0f766e] text-white rounded-xs shadow-2xs transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ Add Support Agency</span>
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
              placeholder="Search agency, services, contact, notes..."
              value={searchQuery}
              onChange={e => { setSearchQuery(e.target.value); setCurrentPage(1); }}
              className="w-full pl-9 pr-3 py-1.5 bg-[#fbfbfa] border border-[#e5e5e5] rounded-xs text-xs text-[#242424] placeholder-neutral-400 focus:bg-white focus:border-[#0d9488] focus:ring-1 focus:ring-[#0d9488] outline-hidden transition-all"
            />
          </div>

          <select
            value={selectedProperty}
            onChange={e => { setSelectedProperty(e.target.value); setCurrentPage(1); }}
            disabled={!canAccessAllSites() && (allowedSites || []).length <= 1}
            title={!canAccessAllSites() && (allowedSites || []).length <= 1 ? "Locked to your assigned site" : "Filter by site"}
            className="w-full px-3 py-1.5 bg-[#fbfbfa] border border-[#e5e5e5] rounded-xs text-xs text-[#242424] focus:bg-white focus:border-[#0d9488] focus:ring-1 focus:ring-[#0d9488] outline-hidden transition-all disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {(canAccessAllSites() || (allowedSites && allowedSites.length > 1)) && (
              <option value="all">
                {canAccessAllSites() ? `All Properties (${hotelFilterOptions.length} Clusters)` : `All Assigned Sites (${allowedSites.length})`}
              </option>
            )}
            {(canAccessAllSites() ? hotelFilterOptions : (allowedSites || [])).map(h => (
              <option key={h} value={h}>{h}</option>
            ))}
          </select>

          <select
            value={selectedCategory}
            onChange={e => { setSelectedCategory(e.target.value); setCurrentPage(1); }}
            className="w-full px-3 py-1.5 bg-[#fbfbfa] border border-[#e5e5e5] rounded-xs text-xs text-[#242424] focus:bg-white focus:border-[#0d9488] focus:ring-1 focus:ring-[#0d9488] outline-hidden transition-all"
          >
            {categories.map(c => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Data Panel */}
      <div className="bg-white border border-[#e5e5e5] rounded-xs overflow-hidden shadow-2xs min-h-[520px] lg:min-h-[calc(100vh-270px)] flex flex-col justify-between">
        {gridMode === 'table' ? (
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
                {paginatedAgencies.length === 0 ? (
                  <tr>
                    <td colSpan={visibleColumns.length + 1} className="py-12 text-center text-[#605e5c]">
                      <HeartHandshake className="w-8 h-8 mx-auto text-neutral-300 mb-2" />
                      <p className="font-semibold text-sm text-[#242424]">No support agencies found</p>
                      <p className="text-xs text-[#605e5c] mt-0.5">Try adjusting your property or category filter, or click '+ Add Support Agency'.</p>
                    </td>
                  </tr>
                ) : (
                  paginatedAgencies.map((agency) => (
                    <tr key={agency.id} className="hover:bg-[#f3f8fd] transition-colors">
                      {visibleColumns.map(col => (
                        <td key={String(col.key)} className="p-2.5">
                          {renderColumnCell(col, agency)}
                        </td>
                      ))}
                      <td className="p-2.5 text-right whitespace-nowrap sticky right-0 bg-white/95 backdrop-blur-xs shadow-[-2px_0_4px_rgba(0,0,0,0.04)]">
                        <RowActions className="flex items-center justify-end gap-1.5">
                          <RecordExportButton record={agency as any} />
                          <button
                            onClick={() => setViewDetailAgency(agency)}
                            className="p-1 hover:bg-[#edebe9] text-[#605e5c] hover:text-[#242424] rounded-xs transition-colors"
                            title="View Details"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {canEditRecord() && (
                            <button
                              onClick={() => setEditingAgency(agency)}
                              className="p-1 hover:bg-[#f0fdfa] text-[#0d9488] rounded-xs transition-colors"
                              title="Edit Agency Profile"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canDeleteRecord() && (
                            <button
                              onClick={() => {
                                deleteVCSAgency(agency.id);
                              }}
                              className="p-1 hover:bg-[#fdf3f4] text-[#a4262c] rounded-xs transition-colors"
                              title="Delete Agency"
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
        ) : (
          /* Matrix Grid View */
          <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 overflow-y-auto max-h-[680px]">
            {filteredAgencies.map(agency => (
              <div 
                key={agency.id} 
                className="bg-[#faf9f8] border border-[#e1dfdd] hover:border-[#0d9488] rounded-xs p-3.5 shadow-xs hover:shadow-sm transition-all flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-xs bg-white border border-[#e1dfdd] text-[#605e5c]">
                      {agency.hotelName}
                    </span>
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-xs border ${getCategoryBadgeColor(agency.category)}`}>
                      {agency.category || 'General'}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-[#242424] group-hover:text-[#0d9488] transition-colors line-clamp-1 mb-1.5">
                    {agency.agencyName}
                  </h3>
                  <p className="text-xs text-[#605e5c] line-clamp-2 leading-relaxed mb-3">
                    {agency.servicesProvided || 'Community assistance, resident welfare and local advocacy.'}
                  </p>
                </div>
                <div className="pt-2 border-t border-[#edebe9] flex items-center justify-between text-xs">
                  <span className="text-[#8a8886] text-[11px]">{agency.contactPerson || 'Office Team'}</span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setViewDetailAgency(agency)}
                      className="px-2 py-1 text-xs text-[#0d9488] hover:bg-[#f0fdfa] rounded-xs font-semibold"
                    >
                      View Details
                    </button>
                    {canEditRecord() && (
                      <button
                        onClick={() => setEditingAgency(agency)}
                        className="p-1 hover:bg-[#f0fdfa] text-[#0d9488] rounded-xs"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Pagination Footer */}
        <Pagination
          currentPage={currentPage}
          pageSize={pageSize}
          totalItems={filteredAgencies.length}
          onPageChange={setCurrentPage}
          onPageSizeChange={size => { setPageSize(size); setCurrentPage(1); }}
        />
      </div>

      {/* Dynamic Create Modal */}
      <DynamicRecordFormModal<SDVCSAgency>
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="Add Partner Agency"
        columns={columns}
        initialValues={{
          hotelName: (!canAccessAllSites() && (allowedSites || []).length <= 1) ? assignedSite : (selectedProperty !== 'all' ? selectedProperty : (assignedSite || allowedSites[0])),
          agencyName: '',
          category: 'Charity & Welfare',
          servicesProvided: '',
          contactPerson: '',
          contactNumber: '',
          email: '',
          address: '',
          notes: '',
          attachments: []
        }}
        onSubmit={handleCreateSubmit}
        submitLabel="Register Agency"
      />

      {/* Dynamic Edit Modal */}
      {editingAgency && (
        <DynamicRecordFormModal<SDVCSAgency>
          isOpen={Boolean(editingAgency)}
          onClose={() => setEditingAgency(null)}
          title={`Edit Agency - ${editingAgency.agencyName}`}
          columns={columns}
          initialValues={editingAgency}
          isEdit={true}
          onSubmit={handleEditSubmit}
          submitLabel="Save Changes"
        />
      )}

      {/* Dynamic View Details Modal */}
      {viewDetailAgency && (
        <DynamicRecordViewModal<SDVCSAgency>
          isOpen={Boolean(viewDetailAgency)}
          onClose={() => setViewDetailAgency(null)}
          title={`Agency Details - ${viewDetailAgency.agencyName}`}
          columns={columns}
          record={viewDetailAgency}
          onEdit={() => {
            const rec = viewDetailAgency;
            setViewDetailAgency(null);
            setEditingAgency(rec);
          }}
          canEdit={canEditRecord()}
        />
      )}

      {/* Super Admin Table Schema Customizer Modal */}
      <TableSchemaEditorModal<SDVCSAgency>
        isOpen={isSchemaModalOpen}
        onClose={() => setIsSchemaModalOpen(false)}
        moduleTitle="SD VCS Support Agencies"
        columns={columns}
        onSaveColumns={saveColumns}
        onResetToDefault={resetToDefault}
        currentUserRole={currentUserRole}
      />
    </div>
  );
};
