import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { IconPlus as Plus, IconSearch as Search, IconPencil as Pencil, IconEye as Eye, IconTrash as Trash2, IconClipboardList as Clipboard } from '@tabler/icons-react';
import { useApp } from '../../context/AppContext';
import { apiService } from '../../services/apiService';
import { useTableSchema } from '../../hooks/useTableSchema';
import type { TableColumnConfig } from '../../types/tableSchema';
import { TableSchemaEditorModal } from '../common/TableSchemaEditorModal';
import { DynamicRecordFormModal } from '../common/DynamicRecordFormModal';
import { DynamicRecordViewModal } from '../common/DynamicRecordViewModal';
import { RecordExportButton } from '../common/RecordExportButton';
import { RowActions } from '../common/RowActions';
import { ClampedText } from '../common/ClampedText';
import { SiteFilterSelect, ResetFiltersButton, TrackerExport, filterInputCls } from '../common/TrackerToolbar';
import {
  TrackerHeader, CustomizeTableButton, PrimaryButton, TablePanel, SortableTh, ActionsTh, actionsTdCls, EmptyRow, SkeletonRows,
  theadRowCls, tbodyCls, tdCls
} from '../common/TrackerLayout';
import { recordsConcerningSu, type SuLike } from '../../utils/suRecordMatch';
import { formatUkDate } from '../../utils/suTrackerAccess';
import { todayIso } from '../../utils/attendanceLogic';
import {
  type Register, type RegisterView, type RegField, isFileField, isRegisterItemOverdue, defectStatusOf, registerRuleViolation, registerStatusOptions
} from '../../config/siteRegisters';

type Row = Record<string, any> & { id: string; site: string };

const BADGE: Record<string, string> = {
  Received: 'bg-emerald-50 text-emerald-800 border-emerald-200', Completed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Closed: 'bg-emerald-50 text-emerald-800 border-emerald-200', 'Not Received': 'bg-amber-50 text-amber-800 border-amber-200',
  Open: 'bg-amber-50 text-amber-800 border-amber-200', 'In Progress': 'bg-sky-50 text-sky-800 border-sky-200', Overdue: 'bg-red-50 text-red-800 border-red-200'
};

const COLUMN_TYPE: Record<RegField['type'], TableColumnConfig['type']> = {
  text: 'text', textarea: 'textarea', date: 'date', number: 'number', select: 'select', files: 'files', images: 'images'
};

/** The register's fields as the form / table column definitions the shared record modals understand. */
export function registerColumns(reg: Register): TableColumnConfig<any>[] {
  const cols: TableColumnConfig<any>[] = [
    { key: 'site', label: 'Site / Property', type: 'select', required: true, section: 'Record', visibleInTable: true }
  ];
  for (const f of reg.fields) {
    const file = isFileField(f.type);
    cols.push({
      key: f.key, label: f.label, type: COLUMN_TYPE[f.type], required: f.required, options: f.options, fixedOptions: !!f.options,
      helperText: f.helperText, section: file ? 'Documents & pictures' : 'Record', colSpan: f.type === 'textarea' ? 2 : 1,
      visibleInTable: f.inTable !== false && !file && f.type !== 'textarea' ? true : (f.inTable === true),
      defaultValue: file ? (() => []) : undefined,
      ...(file ? { placeholder: 'Nothing uploaded yet.' } : {})
    } as TableColumnConfig<any>);
  }
  if (reg.key === 'crh_maintenance_defects') {
    cols.push({ key: 'defectStatus', label: 'Status', type: 'badge', viewOnly: true, visibleInTable: true, viewValue: (r: any) => r.defectStatus } as TableColumnConfig<any>);
  }
  return cols;
}

/** Past its due date and still not done. */
export const isOverdue = (reg: Register, r: Record<string, any>, today: string) => isRegisterItemOverdue(reg, r, today);

interface Props {
  register: Register;
  view?: RegisterView;
  /** Locks the register to one property (used on a Property profile). */
  lockedSite?: string;
  /** Tab strip shown inside the header card. */
  tabs?: React.ReactNode;
  /**
   * Read-only view of the records about one Service User (used on their profile): no add, edit, delete, import or
   * schema tools, and only the records that concern this person. Everything else stays on the Compliance page.
   */
  suOnly?: SuLike;
  /** Opens this record's details once the list has loaded (a link from another page). */
  openRecordId?: string;
}

export const GenericRegisterView: React.FC<Props> = ({ register: reg, view, lockedSite, tabs, suOnly, openRecordId }) => {
  const { sites, isSitePermitted, currentUserRole, defaultSiteFilter, requestConfirmation, canPageAction, canCreateRecord, canEditRecord, canDeleteRecord } = useApp();
  const preset = view?.preset;
  const baseColumns = useMemo(() => registerColumns(reg), [reg]);
  const { columns, visibleColumns, saveColumns, resetToDefault } = useTableSchema<any>(`siteRegister:${reg.key}`, baseColumns);

  const mayCreate = !suOnly && canPageAction(reg.hostPage, 'create') && canCreateRecord();
  const mayEdit = !suOnly && canPageAction(reg.hostPage, 'edit') && canEditRecord();
  const mayDelete = !suOnly && canPageAction(reg.hostPage, 'delete') && canDeleteRecord();

  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [siteFilter, setSiteFilter] = useState<string>(lockedSite || defaultSiteFilter);
  useEffect(() => { setSiteFilter(lockedSite || defaultSiteFilter); }, [defaultSiteFilter, lockedSite]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [sortKey, setSortKey] = useState(reg.dateKey);
  const [sortAsc, setSortAsc] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [dialog, setDialog] = useState<{ mode: 'create' | 'edit' | 'view'; record?: Row } | null>(null);
  const [isSchemaOpen, setIsSchemaOpen] = useState(false);
  const today = todayIso();
  const [opened, setOpened] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    const res = await apiService.fetchEntityRecordsFresh<Row>(reg.key as any);
    if (!res.success) {
      setError(res.tableMissing ? `The ${reg.title} table has not been created yet. Apply db/migrations/044_site_registers.sql.` : (res.error || `Could not load ${reg.title}.`));
      setRows([]);
    } else {
      setRows(res.data.map(r => (reg.key === 'crh_maintenance_defects' ? { ...r, defectStatus: defectStatusOf(r as any, todayIso()) } : r)));
    }
    setLoading(false);
  }, [reg.key, reg.title]);
  useEffect(() => { setPage(1); setStatusFilter('all'); setSortKey(reg.dateKey); load(); }, [load, reg.dateKey]);
  useEffect(() => {
    if (!openRecordId || loading || opened === openRecordId) return;
    const hit = rows.find(r => r.id === openRecordId);
    if (hit) setDialog({ mode: 'view', record: hit });
    setOpened(openRecordId);
  }, [openRecordId, loading, rows, opened]);

  const statusKey = reg.key === 'crh_maintenance_defects' ? 'defectStatus' : reg.statusKey;
  const statusOptions = registerStatusOptions(reg);

  const suRows = useMemo(() => new Set(suOnly ? recordsConcerningSu(rows, suOnly) : []), [rows, suOnly]);

  const scoped = useMemo(() => rows.filter(r => {
    if (preset && Object.entries(preset).some(([k, v]) => r[k] !== v)) return false;
    return isSitePermitted(r.site, 'all');
  }).filter(r => !suOnly || suRows.has(r)), [rows, preset, isSitePermitted, suOnly, suRows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = scoped.filter(r => {
      const effectiveSite = lockedSite || siteFilter;
      if (effectiveSite && effectiveSite !== 'all' && r.site !== effectiveSite) return false;
      if (statusFilter !== 'all' && statusKey && r[statusKey] !== statusFilter) return false;
      const d = String(r[reg.dateKey] || '').slice(0, 10);
      if (from && (!d || d < from)) return false;
      if (to && (!d || d > to)) return false;
      if (q && !reg.fields.some(f => !isFileField(f.type) && String(r[f.key] ?? '').toLowerCase().includes(q)) && !String(r.site || '').toLowerCase().includes(q)) return false;
      return true;
    });
    return [...list].sort((a, b) => {
      const av = a[sortKey] ?? '', bv = b[sortKey] ?? '';
      const cmp = typeof av === 'number' && typeof bv === 'number' ? av - bv : String(av).localeCompare(String(bv), undefined, { numeric: true });
      return sortAsc ? cmp : -cmp;
    });
  }, [scoped, search, siteFilter, lockedSite, statusFilter, statusKey, from, to, sortKey, sortAsc, reg]);

  const paged = useMemo(() => filtered.slice((page - 1) * pageSize, page * pageSize), [filtered, page, pageSize]);
  const resetPage = () => setPage(1);
  const filtersActive = !!(search || statusFilter !== 'all' || from || to || (!lockedSite && siteFilter !== defaultSiteFilter));
  const resetFilters = () => { setSearch(''); setStatusFilter('all'); setFrom(''); setTo(''); setSiteFilter(lockedSite || defaultSiteFilter); resetPage(); };
  const sortBy = (k: string) => { if (k === sortKey) setSortAsc(a => !a); else { setSortKey(k); setSortAsc(true); } resetPage(); };

  const overdueCount = useMemo(() => filtered.filter(r => isOverdue(reg, r, today)).length, [filtered, reg, today]);

  const audit = (action: 'CREATE' | 'UPDATE' | 'DELETE', r: Partial<Row>, details: string) => ({
    action, module: 'Site Registers', targetItem: `${reg.title}: ${r[reg.dateKey] || r.id}`, site: r.site, details
  });
  const cleaned = (data: Record<string, any>) => { const { defectStatus: _s, ...rest } = data; return rest; };

  const handleCreate = async (data: Record<string, any>) => {
    const problem = registerRuleViolation(reg, data);
    if (problem) throw new Error(problem);
    const record = { ...cleaned(data), ...(preset || {}), id: `${reg.key}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, site: data.site || (lockedSite || '') } as Row;
    if (!record.site) throw new Error('Choose the site / property.');
    const res = await apiService.saveEntityRecord(reg.key as any, record, audit('CREATE', record, `Added ${reg.noun.toLowerCase()}.`));
    if (!res.success) throw new Error(res.error || `Could not save the ${reg.noun.toLowerCase()}.`);
    const saved = { ...record, ...((res as any).record || {}) } as Row;
    setRows(prev => [reg.key === 'crh_maintenance_defects' ? { ...saved, defectStatus: defectStatusOf(saved as any, todayIso()) } : saved, ...prev]);
  };

  const handleEdit = async (data: Record<string, any>) => {
    const current = dialog?.record; if (!current) return;
    const problem = registerRuleViolation(reg, data);
    if (problem) throw new Error(problem);
    const changes = cleaned(data);
    const res = await apiService.updateEntityRecord(reg.key as any, current.id, changes, audit('UPDATE', { ...current, ...changes }, `Updated ${reg.noun.toLowerCase()}.`));
    if (!res.success) throw new Error(res.error || `Could not save the changes.`);
    setRows(prev => prev.map(r => {
      if (r.id !== current.id) return r;
      const merged = { ...r, ...changes, ...((res as any).record || {}) } as Row;
      return reg.key === 'crh_maintenance_defects' ? { ...merged, defectStatus: defectStatusOf(merged as any, todayIso()) } : merged;
    }));
  };

  const handleDelete = (r: Row) => requestConfirmation({
    title: `Delete ${reg.noun}`, message: `Delete this ${reg.noun.toLowerCase()} (${formatUkDate(r[reg.dateKey]) || r.id})? This cannot be undone.`, isDanger: true,
    onConfirm: async () => {
      const res = await apiService.deleteEntityRecord(reg.key as any, r.id, audit('DELETE', r, `Deleted ${reg.noun.toLowerCase()}.`));
      if (!res.success) { setError(res.error || 'Could not delete the record.'); return; }
      setRows(prev => prev.filter(x => x.id !== r.id));
    }
  });

  const cell = (col: TableColumnConfig<any>, r: Row): React.ReactNode => {
    const key = String(col.key);
    const v = r[key];
    if (col.renderCell) return col.renderCell(v, r);
    if (key === 'defectStatus' || (key === statusKey)) return v ? <span className={`inline-flex px-2 py-0.5 rounded-xs text-[11px] font-semibold border ${BADGE[v] || 'bg-neutral-50 text-neutral-700 border-neutral-200'}`}>{v}</span> : <span className="text-[#a19f9d]">—</span>;
    if (col.type === 'files' || col.type === 'images') return Array.isArray(v) && v.length ? <span className="text-[11px] font-semibold text-[#0d9488]">{v.length} file{v.length === 1 ? '' : 's'}</span> : <span className="text-[#a19f9d]">—</span>;
    if (col.type === 'date') return v ? formatUkDate(v) : <span className="text-[#a19f9d]">—</span>;
    if (v === undefined || v === null || v === '') return <span className="text-[#a19f9d]">—</span>;
    if (col.type === 'number') return <span className="font-mono">{v}</span>;
    return <ClampedText text={String(v)} />;
  };

  const exportCols = reg.fields.map(f => ({
    id: f.key, label: f.label,
    get: (r: Row) => isFileField(f.type) ? (Array.isArray(r[f.key]) ? r[f.key].map((a: any) => a?.name).filter(Boolean).join(', ') : '') : f.type === 'date' ? formatUkDate(r[f.key]) : r[f.key]
  }));
  exportCols.unshift({ id: 'site', label: 'Site / Property', get: (r: Row) => r.site });

  const initialValues = useMemo(() => ({
    site: lockedSite || (defaultSiteFilter && defaultSiteFilter !== 'all' ? defaultSiteFilter : ''),
    ...(preset || {}),
    ...Object.fromEntries(reg.fields.filter(f => isFileField(f.type)).map(f => [f.key, []]))
  }), [lockedSite, defaultSiteFilter, preset, reg]);

  const siteNames = (sites || []).map((s: any) => (typeof s === 'string' ? s : s.name)).filter(Boolean);
  void siteNames;
  const title = view?.label && view.label !== reg.title ? `${reg.title}: ${view.label}` : reg.title;

  return (
    <div className="space-y-4">
      <TrackerHeader
        icon={<Clipboard className="w-5 h-5" />}
        title={title}
        countLabel={loading || error ? undefined : `${filtered.length} Record${filtered.length === 1 ? '' : 's'}`}
        description={reg.description}
        tabs={tabs}
        actions={
          <>
            {!suOnly && currentUserRole === 'Super Admin' && <CustomizeTableButton onClick={() => setIsSchemaOpen(true)} />}
            <TrackerExport<Row> moduleName={reg.title} filename={reg.key} title={title} allRows={scoped} filteredRows={filtered} dateOf={r => String(r[reg.dateKey] || '')} columns={exportCols} />
            {mayCreate && <PrimaryButton onClick={() => setDialog({ mode: 'create' })} label={`+ Add ${reg.noun}`} icon={<Plus className="w-3.5 h-3.5" />} />}
          </>
        }
        summary={overdueCount > 0 ? <div className="mt-3 p-2 bg-red-50 border border-red-200 text-red-900 text-xs rounded-xs"><strong>{overdueCount}</strong> overdue: past the due / requested date and not yet {reg.key === 'action_plans' ? 'completed' : reg.key === 'crh_maintenance_defects' ? 'closed' : 'received'}.</div> : null}
        filtersClassName="flex flex-wrap lg:flex-nowrap items-center gap-2"
        filters={
          <>
            <div className="relative flex-[2] min-w-[140px]">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input value={search} onChange={e => { setSearch(e.target.value); resetPage(); }} placeholder={`Search ${reg.title}...`} className={`${filterInputCls} pl-7`} aria-label="Search" />
            </div>
            {!lockedSite && !suOnly && <SiteFilterSelect value={siteFilter} onChange={v => { setSiteFilter(v); resetPage(); }} />}
            {statusKey && statusOptions.length > 0 && (
              <select className={filterInputCls} value={statusFilter} onChange={e => { setStatusFilter(e.target.value); resetPage(); }} aria-label="Status">
                <option value="all">All Statuses</option>{statusOptions.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            )}
            <input type="date" className={filterInputCls} value={from} max={to || undefined} onChange={e => { setFrom(e.target.value); resetPage(); }} aria-label="From date" title="From date" />
            <input type="date" className={filterInputCls} value={to} min={from || undefined} onChange={e => { setTo(e.target.value); resetPage(); }} aria-label="To date" title="To date" />
            <ResetFiltersButton onClick={resetFilters} active={filtersActive} />
          </>
        }
      />

      <TablePanel totalItems={filtered.length} page={page} pageSize={pageSize} onPage={setPage} onPageSize={s => { setPageSize(s); setPage(1); }} error={error} onRetry={load} errorTitle={`Could not load ${reg.title}`}>
        <table className="w-full text-left text-xs border-collapse min-w-[900px]">
          <thead>
            <tr className={theadRowCls}>
              {visibleColumns.map(col => <SortableTh key={String(col.key)} label={col.label} active={sortKey === col.key} asc={sortAsc} onSort={() => sortBy(String(col.key))} />)}
              <ActionsTh />
            </tr>
          </thead>
          <tbody className={tbodyCls}>
            {loading ? <SkeletonRows cols={visibleColumns.length + 1} /> : paged.length === 0 ? (
              <EmptyRow colSpan={visibleColumns.length + 1} icon={<Clipboard className="w-8 h-8" />}
                title={scoped.length === 0 ? (suOnly ? `No ${reg.title.toLowerCase()} recorded for this Service User` : `No ${reg.title.toLowerCase()} recorded yet`) : 'No records match your filters'}
                hint={scoped.length === 0 && mayCreate ? `Click '+ Add ${reg.noun}' to record the first one.` : undefined} />
            ) : paged.map(r => (
              <tr key={r.id} className={isOverdue(reg, r, today) ? 'bg-red-50/60' : 'hover:bg-[#f3f8fd] transition-colors'}>
                {visibleColumns.map(col => <td key={String(col.key)} className={tdCls}>{cell(col, r)}</td>)}
                <td className={actionsTdCls}>
                  <RowActions className="flex items-center justify-end gap-1.5">
                    <RecordExportButton record={r} moduleName={reg.title} />
                    <button type="button" title="View details" onClick={() => setDialog({ mode: 'view', record: r })} className="p-1 hover:bg-[#edebe9] text-[#605e5c] hover:text-[#242424] rounded-xs transition-colors cursor-pointer"><Eye className="w-3.5 h-3.5" /></button>
                    {mayEdit && <button type="button" title="Edit" onClick={() => setDialog({ mode: 'edit', record: r })} className="p-1 hover:bg-[#f0fdfa] text-[#0d9488] rounded-xs transition-colors cursor-pointer"><Pencil className="w-3.5 h-3.5" /></button>}
                    {mayDelete && <button type="button" title="Delete" onClick={() => handleDelete(r)} className="p-1 hover:bg-[#fdf3f4] text-[#a4262c] rounded-xs transition-colors cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>}
                  </RowActions>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TablePanel>

      {dialog?.mode === 'create' && (
        <DynamicRecordFormModal<any> isOpen onClose={() => setDialog(null)} title={`Add ${reg.noun}`} columns={columns} initialValues={initialValues} onSave={handleCreate} submitLabel={`Save ${reg.noun}`} />
      )}
      {dialog?.mode === 'edit' && dialog.record && (
        <DynamicRecordFormModal<any> isOpen onClose={() => setDialog(null)} title={`Edit ${reg.noun}`} columns={columns} initialValues={dialog.record} isEdit onSave={handleEdit} submitLabel="Save Changes" />
      )}
      {dialog?.mode === 'view' && dialog.record && (
        <DynamicRecordViewModal<any> isOpen onClose={() => setDialog(null)} title={`${reg.noun} details`} columns={columns} record={dialog.record}
          onEdit={() => setDialog({ mode: 'edit', record: dialog.record })} canEdit={mayEdit} />
      )}

      <TableSchemaEditorModal<any> isOpen={isSchemaOpen} onClose={() => setIsSchemaOpen(false)} moduleTitle={reg.title} columns={columns} onSaveColumns={saveColumns} onResetToDefault={resetToDefault} currentUserRole={currentUserRole} />
    </div>
  );
};
