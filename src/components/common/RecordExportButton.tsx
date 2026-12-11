import React from 'react';
import { IconFileSpreadsheet as FileSpreadsheet } from '@tabler/icons-react';
import { useApp } from '../../context/AppContext';
import { APP_PAGES_REGISTRY } from '../../config/pageRegistry';
import { exportSingleRecord } from '../../utils/singleRecordExport';
import type { ExportColumnOption } from './ExportModal';
import { useInRowActionsMenu } from './RowActions';

interface Props {
  record: Record<string, any>;
  /** Defaults to the title of the page the user is on. */
  moduleName?: string;
  baseColumns?: ExportColumnOption[];
  className?: string;
}

/** Row action: downloads this one record as an Excel report. Shown only to users who may export on the page. */
export const RecordExportButton: React.FC<Props> = ({ record, moduleName, baseColumns, className }) => {
  const { canPageAction, activePage } = useApp();
  const inMenu = useInRowActionsMenu();
  if (!record || !canPageAction(activePage, 'export')) return null;
  const name = moduleName || APP_PAGES_REGISTRY.find(p => p.id === activePage)?.title || 'Record';
  return (
    <button
      type="button"
      title="Export record"
      aria-label="Export record to Excel"
      onClick={e => { e.stopPropagation(); exportSingleRecord(record, name, { baseColumns }); }}
      className={inMenu ? 'flex w-full items-center gap-2 px-3 py-1.5 text-left text-[12px] text-neutral-700 hover:bg-[#f3f2f1] cursor-pointer' : className || 'p-1 hover:bg-[#e6f4ea] text-[#107c10] rounded-xs transition-colors cursor-pointer'}
    >
      <FileSpreadsheet className="w-3.5 h-3.5" />{inMenu && <span>Export record</span>}
    </button>
  );
};
