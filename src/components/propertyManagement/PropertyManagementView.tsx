import React, { useState, useEffect, useMemo } from 'react';
import { filterBySelectedExportIds, pickExportRecords } from '../../utils/exportSelection';
import { buildFullExportColumns, resolveExportValue } from '../../utils/fullRecordExport';
import { IconBuilding as Building2, IconPlus as Plus, IconSearch as Search, IconRefresh as RefreshCw, IconEye as Eye, IconEdit as Edit3, IconDoor as DoorClosed, IconUsers as Users, IconMapPin as MapPin, IconAlertCircle as AlertCircle } from '@tabler/icons-react';
import { useApp } from '../../context/AppContext';
import { suPropertyService } from '../../services/suPropertyService';
import { PropertyMaster, PropertyRoom, Placement } from '../../types/masterData';
import { propertyOccupancy, formatOccupancy, formatOccupancyPct, type PropertyOccupancy } from '../../utils/roomManagementLogic';
import { PropertyFormModal } from './PropertyFormModal';
import { PropertyProfileView } from './PropertyProfileView';
import { useNavigationIntent } from '../../hooks/useNavigationIntent';
import { Pagination } from '../common/Pagination';
import { ExportDropdown } from '../common/ExportDropdown';
import { ExportColumnOption } from '../common/ExportModal';
import { exportTableToCsv } from '../../utils/csvExport';
import { exportTableToPdf } from '../../utils/pdfExport';

const propertyExportColumnsBase: ExportColumnOption[] = [
  { id: 'propertyReference', label: 'Property ID', defaultSelected: true },
  { id: 'propertyName', label: 'Property Name', defaultSelected: true },
  { id: 'siteName', label: 'Site / Location', defaultSelected: true },
  { id: 'address', label: 'Full Address', defaultSelected: true },
  { id: 'propertyType', label: 'Property Type', defaultSelected: true },
  { id: 'roomsCount', label: 'Rooms Count', defaultSelected: true },
  { id: 'maximumOccupancy', label: 'Bed Capacity', defaultSelected: true },
  { id: 'occupiedRooms', label: 'Occupied Spaces', defaultSelected: true },
  { id: 'occupancyRate', label: 'Occupancy Rate', defaultSelected: true },
  { id: 'status', label: 'Status', defaultSelected: true }
];

import { BulkActionToolbar } from '../common/BulkActionToolbar';
import { belongsToInactiveSite } from '../../config/recordLifecycle';
import { RecordExportButton } from '../common/RecordExportButton';
import { RowActions } from '../common/RowActions';
import { ensureDone } from '../../utils/writeFeedback';

export const PropertyManagementView: React.FC = () => {
  const { sites, canAccessAllSites, isSitePermitted, assignedSite, allowedSites, inactiveSiteKeys, canManageProperties, canEditPropertyData, requestConfirmation } = useApp();
  const canCRUD = canManageProperties();

  const [allProperties, setProperties] = useState<PropertyMaster[]>([]);
  const [allRooms, setRooms] = useState<PropertyRoom[]>([]);
  const [allPlacements, setPlacements] = useState<Placement[]>([]);
  // A property whose site is archived or deleted is not part of Property Management (its rooms and placements go with it).
  const properties = useMemo(
    () => allProperties.filter(p => !belongsToInactiveSite({ id: p.id, site_id: (p as any).siteId, property_name: (p as any).propertyName }, inactiveSiteKeys)),
    [allProperties, inactiveSiteKeys]
  );
  const activePropertyIds = useMemo(() => new Set(properties.map(p => p.id)), [properties]);
  const rooms = useMemo(() => allRooms.filter(r => activePropertyIds.has(r.propertyId)), [allRooms, activePropertyIds]);
  const placements = useMemo(() => allPlacements.filter(pl => !(pl as any).propertyId || activePropertyIds.has((pl as any).propertyId)), [allPlacements, activePropertyIds]);
  const [loading, setLoading] = useState(false);

  // Initial site filter based on permissions
  const initialSiteFilter = useMemo(() => {
    if (canAccessAllSites() || (allowedSites || []).length > 1) return 'all';
    if (!assignedSite || assignedSite === 'All Sites' || assignedSite === 'all') return 'all';
    const found = sites.find(s => s.name === assignedSite || s.id === assignedSite);
    return found ? found.id : assignedSite;
  }, [sites, assignedSite, canAccessAllSites, allowedSites]);

  // Filters & Search
  const [searchTerm, setSearchTerm] = useState('');
  const [siteFilter, setSiteFilter] = useState(initialSiteFilter);

  useEffect(() => {
    setSiteFilter(initialSiteFilter);
  }, [initialSiteFilter]);

  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Modals & Drawers
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingProperty, setEditingProperty] = useState<PropertyMaster | null>(null);
  const [selectedProperty, setSelectedProperty] = useState<PropertyMaster | null>(null);

  // Bulk Selection State
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const activeSiteId = siteFilter !== 'all' && siteFilter !== 'All Sites' ? siteFilter : undefined;
      const [propsRes, plcsRes, roomsRes] = await Promise.all([
        suPropertyService.getProperties(activeSiteId),
        suPropertyService.getPlacements({ status: 'Active', siteId: activeSiteId }),
        suPropertyService.getRooms()
      ]);

      if (!propsRes.success) {
        setLoadError(propsRes.error || 'Failed to authenticate or load property master data.');
      }

      const loadedProps = propsRes.success && propsRes.data ? propsRes.data : [];
      const loadedPlcs = plcsRes.success && plcsRes.data ? plcsRes.data : [];
      const propIdSet = new Set(loadedProps.map(p => p.id));
      const loadedRooms = (roomsRes.success && roomsRes.data ? roomsRes.data : []).filter(r => propIdSet.has(r.propertyId));

      setProperties(loadedProps);
      setPlacements(loadedPlcs);
      setRooms(loadedRooms);
      setSelectedProperty(prev => prev ? (loadedProps.find(p => p.id === prev.id) || prev) : null);
    } catch (err: any) {
      console.error('Failed to load property data:', err);
      setLoadError(err?.message || 'Network error connecting to master database.');
    } finally {
      setLoading(false);
    }
  };

  // Opened from a link naming a property (e.g. a room inspection on the operations dashboard): open it once loaded.
  // The request lapses after 15 seconds so it cannot open a property later by surprise.
  const [openProperty, setOpenProperty] = useState<{ id: string; at: number } | null>(null);
  useNavigationIntent('propertyManagement', intent => setOpenProperty(intent.recordId ? { id: intent.recordId, at: Date.now() } : null));
  useEffect(() => {
    if (!openProperty) return;
    if (Date.now() - openProperty.at > 15000) { setOpenProperty(null); return; }
    if (loading || properties.length === 0) return;
    const target = properties.find(p => p.id === openProperty.id);
    if (target) setSelectedProperty(target);
    setOpenProperty(null);
  }, [openProperty, loading, properties]);

  useEffect(() => { setSiteFilter(initialSiteFilter); }, [initialSiteFilter]);
  useEffect(() => { loadData(); }, [siteFilter]);

  // Real-time listener for any property or master data mutations
  useEffect(() => {
    const handleMasterUpdate = () => { loadData(); };
    window.addEventListener('sdtracker:masterDataUpdated', handleMasterUpdate);
    return () => window.removeEventListener('sdtracker:masterDataUpdated', handleMasterUpdate);
  }, []);

  const siteMap = useMemo(() => new Map(sites.map(s => [s.id, s.name])), [sites]);

  const propertyMetrics = useMemo(() => {
    // Bed spaces = the capacity of the property's real rooms that are in use; residents = active placements in them.
    // The typed "maximum occupancy" of a property is never used for these figures.
    const map = new Map<string, PropertyOccupancy>();
    properties.forEach(p => {
      map.set(p.id, propertyOccupancy(rooms.filter(r => r.propertyId === p.id), placements.filter(pl => pl.propertyId === p.id)));
    });
    return map;
  }, [properties, rooms, placements]);

  const filteredProperties = useMemo(() => {
    return properties.filter(p => {
      const siteName = siteMap.get(p.siteId || '') || '';
      const activeFilterName = siteFilter === 'all' ? 'all' : (siteMap.get(siteFilter) || siteFilter);
      if (!isSitePermitted(siteName, activeFilterName)) return false;

      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const matchesRef = p.propertyReference.toLowerCase().includes(q);
        const matchesName = p.propertyName.toLowerCase().includes(q);
        const matchesCity = p.city?.toLowerCase().includes(q);
        const matchesPostcode = p.postcode?.toLowerCase().includes(q);
        const matchesSite = siteName.toLowerCase().includes(q);
        if (!matchesRef && !matchesName && !matchesCity && !matchesPostcode && !matchesSite) return false;
      }
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (typeFilter !== 'all' && p.propertyType !== typeFilter) return false;
      return true;
    });
  }, [properties, isSitePermitted, siteFilter, searchTerm, statusFilter, typeFilter, siteMap]);

  const dashboardStats = useMemo(() => {
    const totalProps = filteredProperties.length;
    const activeProps = filteredProperties.filter(p => p.status === 'Active').length;
    const visiblePropIds = new Set(filteredProperties.map(p => p.id));
    const o = propertyOccupancy(
      rooms.filter(r => visiblePropIds.has(r.propertyId)),
      placements.filter(pl => visiblePropIds.has(pl.propertyId))
    );
    return {
      totalProps, activeProps,
      totalCapacity: o.beds, totalActivePlacements: o.residents, totalRooms: o.rooms, availableRooms: o.roomsAvailable,
      occupancyRate: formatOccupancyPct(o), outOfUse: o.outOfUse, hasRooms: o.rooms > 0,
    };
  }, [filteredProperties, placements, rooms]);

  const paginatedProperties = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredProperties.slice(start, start + pageSize);
  }, [filteredProperties, currentPage, pageSize]);

  // Base columns + every other saved field on the records (full record data)
  const propertyExportColumns = buildFullExportColumns(filteredProperties, propertyExportColumnsBase);

  const handlePerformExport = (options: { format: 'csv' | 'pdf'; orientation: 'portrait' | 'landscape'; selectedColumns?: string[]; scope?: string }) => {
    const cols = options.selectedColumns && options.selectedColumns.length > 0
      ? propertyExportColumns.filter(c => options.selectedColumns?.includes(c.id))
      : propertyExportColumns;
    const headers = cols.map(c => c.label);
    const rows = pickExportRecords(options.scope, filteredProperties).map(p => {
      const siteName = siteMap.get(p.siteId || '') || '—';
      const metrics = propertyMetrics.get(p.id) || propertyOccupancy([], []);
      const fullAddr = [p.addressLine1, p.city, p.postcode].filter(Boolean).join(', ') || '—';
      const rate = formatOccupancyPct(metrics);

      return cols.map(c => {
        if (c.id === 'siteName') return siteName;
        if (c.id === 'address') return fullAddr;
        if (c.id === 'roomsCount') return String(metrics.rooms);
        if (c.id === 'maximumOccupancy') return String(metrics.beds);
        if (c.id === 'occupiedRooms') return String(metrics.residents);
        if (c.id === 'occupancyRate') return rate;
        return (resolveExportValue(p, c.id) ?? String((p as any)[c.id] ?? '—'));
      });
    });

    if (options.format === 'csv') {
      exportTableToCsv({ filename: `Properties-Master-${new Date().toISOString().slice(0, 10)}.xlsx`, headers, rows });
    } else {
      exportTableToPdf({
        title: 'Properties Master Register',
        subtitle: 'Central register for accommodation facilities, room capacity, and active occupancy.',
        filename: `Properties-Master-${new Date().toISOString().slice(0, 10)}.pdf`,
        headers,
        rows
      });
    }
  };


  const handleToggleSelectAll = () => {
    if (selectedIds.length === paginatedProperties.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(paginatedProperties.map(p => p.id));
    }
  };

  const handleToggleSelect = (e: React.SyntheticEvent, id: string) => {
    e.stopPropagation();
    setSelectedIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
  };

  const handleDeleteSelected = () => {
    if (selectedIds.length === 0) return;
    requestConfirmation({
      title: 'Delete Selected Properties',
      message: `Are you sure you want to delete ${selectedIds.length} propert${selectedIds.length === 1 ? 'y' : 'ies'}? This action cannot be undone.`,
      confirmLabel: 'Delete Properties',
      isDanger: true,
      onConfirm: async () => {
        for (const id of selectedIds) {
          const prop = properties.find(p => p.id === id);
          if (!ensureDone(await suPropertyService.deleteProperty(id, prop?.propertyReference, prop?.propertyName), `Deleting ${prop?.propertyName || 'the property'}`)) break;
        }
        setSelectedIds([]);
        await loadData();
      }
    });
  };

  if (selectedProperty) {
    return (
      <div className="space-y-4 w-full animate-fade-in">
        <PropertyProfileView
          property={selectedProperty}
          onBack={() => setSelectedProperty(null)}
          onEditProperty={(prop) => {
            setEditingProperty(prop);
            setIsFormOpen(true);
          }}
          onRefreshData={loadData}
        />

        <PropertyFormModal
          isOpen={isFormOpen}
          onClose={() => { setIsFormOpen(false); setEditingProperty(null); }}
          propertyToEdit={editingProperty}
          onSuccess={() => { loadData(); setIsFormOpen(false); setEditingProperty(null); }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4 w-full animate-fade-in">
      {loadError && (
        <div className="p-3 bg-red-50 border border-red-200 rounded text-red-700 text-xs flex items-center justify-between shadow-2xs">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{loadError}</span>
          </div>
          <button
            onClick={loadData}
            className="px-2.5 py-1 bg-red-100 hover:bg-red-200 text-red-800 rounded font-medium text-xs transition-colors cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}
      {/* Top Banner, Header, Actions & Filters in ONE unified card */}
      <div className="bg-white border border-[#e5e5e5] rounded-xs p-4 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-teal-50 border border-teal-200 text-[#0d9488] rounded-xs">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold text-[#242424] tracking-tight">Property Management</h1>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-xs bg-[#f0fdfa] text-[#0f766e] border border-[#99f6e4]">
                  {filteredProperties.length} Properties
                </span>
              </div>
              <p className="text-xs text-neutral-500">Sites, properties, rooms, occupancy and facilities.</p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap sm:shrink-0 sm:whitespace-nowrap">
            <button
              onClick={loadData}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white hover:bg-[#f3f2f1] text-[#323130] border border-[#8a8886] rounded-xs shadow-xs transition-colors cursor-pointer"
              title="Refresh property data"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#0d9488] ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>

            <ExportDropdown
              moduleName="Properties"
              totalRecordCount={properties.length}
              filteredRecordCount={filteredProperties.length}
              defaultOrientation="landscape"
              availableColumns={propertyExportColumns}

              records={filteredProperties}
              onExport={handlePerformExport}
            />

            {canCRUD && (
              <button
                id="btn-add-property"
                onClick={() => { setEditingProperty(null); setIsFormOpen(true); }}
                className="flex items-center gap-1.5 px-3.5 py-1.5 bg-[#0d9488] hover:bg-[#0f766e] text-white text-xs font-semibold rounded-xs shadow-xs transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ Add Property</span>
              </button>
            )}
          </div>
        </div>

        {/* Integrated Filter Bar */}
        <div className="mt-4 pt-3 border-t border-[#f0f0f0] grid grid-cols-1 sm:grid-cols-4 gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by ID, name, city, or postcode..."
              value={searchTerm}
              onChange={e => { setSearchTerm(e.target.value); setCurrentPage(1); }}
              className="w-full pl-8 pr-2.5 py-1.5 bg-[#fbfbfa] border border-[#e5e5e5] rounded-xs text-xs focus:bg-white focus:border-[#0d9488] outline-hidden transition-all"
            />
          </div>

          <div>
            <select
              value={siteFilter}
              onChange={e => { setSiteFilter(e.target.value); setCurrentPage(1); }}
              disabled={!canAccessAllSites() && (allowedSites || []).length <= 1}
              title={!canAccessAllSites() && (allowedSites || []).length <= 1 ? "Locked to your assigned site" : "Filter by site"}
              className="w-full px-2.5 py-1.5 bg-[#fbfbfa] border border-[#e5e5e5] rounded-xs text-xs focus:bg-white focus:border-[#0d9488] outline-hidden transition-all disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {(canAccessAllSites() || (allowedSites && allowedSites.length > 1)) && (
                <option value="all">
                  {canAccessAllSites() ? `All Sites (${sites.length})` : `All Assigned Sites (${allowedSites.length})`}
                </option>
              )}
              {sites
                .filter(s => canAccessAllSites() || (allowedSites || []).includes(s.name) || (allowedSites || []).includes(s.id))
                .map(s => (<option key={s.id} value={s.id}>{s.name}</option>))}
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
              <option value="Under Maintenance">Under Maintenance</option>
              <option value="Inactive">Inactive</option>
              <option value="Archived">Archived</option>
            </select>
          </div>

          <div>
            <select
              value={typeFilter}
              onChange={e => { setTypeFilter(e.target.value); setCurrentPage(1); }}
              className="w-full px-2.5 py-1.5 bg-[#fbfbfa] border border-[#e5e5e5] rounded-xs text-xs focus:bg-white focus:border-[#0d9488] outline-hidden transition-all"
            >
              <option value="all">All Property Types</option>
              <option value="HMO">HMO</option>
              <option value="House">House</option>
              <option value="Apartment">Apartment</option>
              <option value="Hostel">Hostel</option>
              <option value="Commercial">Commercial</option>
            </select>
          </div>
        </div>
      </div>

      {/* KPI Stats Row matching SDTracker design */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white border border-[#e5e5e5] rounded-xs p-3 shadow-2xs">
          <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-wider block">Total Properties</span>
          <p className="text-xl font-bold text-[#242424] mt-0.5">{dashboardStats.totalProps}</p>
          <span className="text-[11px] text-[#0f766e] font-semibold mt-0.5 block">{dashboardStats.activeProps} operational</span>
        </div>
        <div className="bg-white border border-[#e5e5e5] rounded-xs p-3 shadow-2xs">
          <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-wider block">Registered Rooms</span>
          <p className="text-xl font-bold text-[#0d9488] mt-0.5">{dashboardStats.totalRooms}</p>
          <span className="text-[11px] text-neutral-500 mt-0.5 block">{dashboardStats.availableRooms} empty{dashboardStats.outOfUse ? `, ${dashboardStats.outOfUse} out of use` : ''}</span>
        </div>
        <div className="bg-white border border-[#e5e5e5] rounded-xs p-3 shadow-2xs">
          <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-wider block">Bed Capacity</span>
          <p className="text-xl font-bold text-[#242424] mt-0.5">{dashboardStats.totalCapacity}</p>
          <span className="text-[11px] text-neutral-500 mt-0.5 block">{dashboardStats.hasRooms ? `${dashboardStats.totalActivePlacements} occupied of the rooms' bed spaces` : 'Add rooms to count bed spaces'}</span>
        </div>
        <div className="bg-white border border-[#e5e5e5] rounded-xs p-3 shadow-2xs">
          <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-wider block">Occupancy Rate</span>
          <p className="text-xl font-bold text-[#0f766e] mt-0.5">{dashboardStats.occupancyRate}</p>
          <span className="text-[11px] text-neutral-500 mt-0.5 block">Residents ÷ bed spaces in rooms</span>
        </div>
      </div>

      {/* Main Table Container */}
      <div className="bg-white border border-[#e5e5e5] rounded-xs overflow-hidden shadow-2xs min-h-[520px] lg:min-h-[calc(100vh-270px)] flex flex-col justify-between">
        <div className="overflow-x-auto flex-1 custom-scrollbar">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#faf9f8] border-b border-[#e5e5e5] text-neutral-600 font-semibold select-none">
                <th className="py-2.5 px-3 w-8">
                  <input
                    type="checkbox"
                    checked={paginatedProperties.length > 0 && selectedIds.length === paginatedProperties.length}
                    onChange={handleToggleSelectAll}
                    className="rounded-xs text-[#0d9488] focus:ring-[#0d9488]"
                  />
                </th>
                <th className="py-2.5 px-3">Property ID</th>
                <th className="py-2.5 px-3">Property Name</th>
                <th className="py-2.5 px-3">Site</th>
                <th className="py-2.5 px-3">Address</th>
                <th className="py-2.5 px-3">Type</th>
                <th className="py-2.5 px-3 text-center">Rooms</th>
                <th className="py-2.5 px-3 text-center">Occupancy</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right w-24 sticky right-0 bg-[#faf9f8] shadow-[-2px_0_4px_rgba(0,0,0,0.05)] z-10 select-none">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f0f0f0]">
              {loading && paginatedProperties.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-neutral-400">
                    <RefreshCw className="w-8 h-8 mx-auto mb-2 text-[#0d9488] animate-spin" />
                    <p className="font-medium text-xs">Loading property records...</p>
                  </td>
                </tr>
              ) : paginatedProperties.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-neutral-400">
                    <Building2 className="w-8 h-8 mx-auto mb-2 text-neutral-300 opacity-60" />
                    <p className="font-medium text-xs">No properties matching current filters</p>
                    <p className="text-[11px] mt-0.5">Click "+ Add Property" to register a new building.</p>
                  </td>
                </tr>
              ) : (
                paginatedProperties.map(prop => {
                  const siteName = siteMap.get(prop.siteId || '') || '—';
                  const metrics = propertyMetrics.get(prop.id) || propertyOccupancy([], []);
                  const availableBeds = metrics.freeBeds;
                  const isFull = metrics.beds > 0 && availableBeds === 0;

                  return (
                    <tr 
                      key={prop.id}
                      onClick={() => setSelectedProperty(prop)}
                      className="group hover:bg-[#fbfbfa] transition-colors cursor-pointer"
                    >
                      <td className="py-2.5 px-3 w-8" onClick={e => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(prop.id)}
                          onChange={e => handleToggleSelect(e, prop.id)}
                          className="rounded-xs text-[#0d9488] focus:ring-[#0d9488]"
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="font-mono font-bold text-xs bg-[#f0fdfa] text-[#0f766e] px-2 py-0.5 rounded-xs border border-[#99f6e4] inline-block">
                          {prop.propertyReference}
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-[#242424] group-hover:text-[#0d9488] transition-colors">
                          {prop.propertyName}
                        </div>
                        {prop.provider && (
                          <span className="text-[10px] text-neutral-400 block">Provider: {prop.provider}</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-[#242424]">{siteName}</td>
                      <td className="py-2.5 px-3 text-neutral-600 text-[11px]">
                        <div className="flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-neutral-400 shrink-0" />
                          <span className="truncate max-w-[200px]">
                            {[prop.addressLine1, prop.city, prop.postcode].filter(Boolean).join(', ') || '—'}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="inline-block px-2 py-0.5 text-[11px] font-medium bg-[#f3f2f1] text-[#323130] rounded-xs border border-[#e5e5e5]">
                          {prop.propertyType}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span className="inline-flex items-center gap-1 font-semibold text-neutral-700">
                          <DoorClosed className="w-3.5 h-3.5 text-neutral-400" />
                          {metrics.rooms}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span className="inline-flex items-center gap-1 font-semibold text-[#0f766e]">
                          <Users className="w-3.5 h-3.5 text-[#0d9488]" />
                          {formatOccupancy(metrics)}
                        </span>
                        <div className="text-[10px] text-neutral-400">
                          {metrics.beds === 0 ? <span>No rooms added</span>
                            : metrics.overCapacityResidents > 0 ? <span className="text-red-600 font-medium">{metrics.overCapacityResidents} over capacity</span>
                            : isFull ? <span className="text-amber-600 font-medium">Full</span> : <span>{availableBeds} free</span>}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className={`inline-block px-2 py-0.5 text-[11px] font-semibold rounded border ${
                          prop.status === 'Active' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' :
                          prop.status === 'Under Maintenance' ? 'bg-amber-50 text-amber-900 border-amber-200' :
                          'bg-neutral-100 text-neutral-700 border-neutral-300'
                        }`}>
                          {prop.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right sticky right-0 bg-white group-hover:bg-[#fbfbfa] shadow-[-2px_0_4px_rgba(0,0,0,0.05)] z-10 select-none">
                        <RowActions className="flex items-center justify-end gap-1" onClick={e => e.stopPropagation()}>
                          <RecordExportButton record={prop as any} />
                          <button
                            type="button"
                            onClick={() => setSelectedProperty(prop)}
                            className="p-1 text-neutral-500 hover:text-[#0d9488] hover:bg-[#f0efeb] rounded transition-colors cursor-pointer"
                            title="View Property Profile"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {canEditPropertyData(prop.siteId) && (
                            <button
                              type="button"
                              onClick={() => { setEditingProperty(prop); setIsFormOpen(true); }}
                              className="p-1 text-neutral-500 hover:text-blue-600 hover:bg-[#f0efeb] rounded transition-colors cursor-pointer"
                              title="Edit Property"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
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

        {/* Standard Pagination Footer */}
        <Pagination
          currentPage={currentPage}
          totalItems={filteredProperties.length}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          onPageSizeChange={setPageSize}
        />
      </div>

      <BulkActionToolbar
        selectedCount={selectedIds.length}
        totalCount={filteredProperties.length}
        onClearSelection={() => setSelectedIds([])}
        onSelectAll={() => setSelectedIds(filteredProperties.map(p => p.id))}
        onDeleteSelected={canCRUD ? handleDeleteSelected : undefined}
      />

      {/* Property Creation/Edit Modal */}
      <PropertyFormModal
        isOpen={isFormOpen}
        onClose={() => { setIsFormOpen(false); setEditingProperty(null); }}
        propertyToEdit={editingProperty}
        onSuccess={() => { loadData(); setIsFormOpen(false); setEditingProperty(null); }}
      />

    </div>
  );
};
