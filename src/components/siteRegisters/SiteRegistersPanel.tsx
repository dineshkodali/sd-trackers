import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useNavigationIntent } from '../../hooks/useNavigationIntent';
import { TabSwitcher } from '../common/TrackerLayout';
import type { SuLike } from '../../utils/suRecordMatch';
import { GenericRegisterView } from './GenericRegisterView';
import { HOST_GROUPS, SITE_REGISTER_BY_KEY, type RegisterGroup } from '../../config/siteRegisters';

/** One group of registers: a strip of its registers (e.g. the eight visit categories) above the selected register. */
export const RegisterGroupPanel: React.FC<{ group: RegisterGroup; lockedSite?: string; groupTabs?: React.ReactNode; suOnly?: SuLike; focus?: { viewId?: string; recordId?: string } }> = ({ group, lockedSite, groupTabs, suOnly, focus }) => {
  const { canPageAction } = useApp();
  const views = useMemo(() => group.views.filter(v => {
    const reg = SITE_REGISTER_BY_KEY[v.register];
    return reg && canPageAction(reg.hostPage, 'view');
  }), [group, canPageAction]);
  const [active, setActive] = useState(() => (focus?.viewId && views.some(v => v.id === focus.viewId) ? focus.viewId : views[0]?.id) || '');
  useEffect(() => { if (focus?.viewId && views.some(v => v.id === focus.viewId)) setActive(focus.viewId); }, [focus, views]);
  useEffect(() => { if (!views.some(v => v.id === active)) setActive(views[0]?.id || ''); }, [views, active]);
  const current = views.find(v => v.id === active);
  if (!current) return <div className="p-6 text-xs text-neutral-500 bg-white border border-[#e5e5e5] rounded-xs">You do not have access to these records.</div>;
  const reg = SITE_REGISTER_BY_KEY[current.register];
  const strip = views.length > 1
    ? <TabSwitcher label={`${group.title} registers`} idPrefix={`reg-${group.id}`} active={active} onChange={setActive} tabs={views.map(v => ({ id: v.id, label: v.label }))} />
    : null;
  return (
    <GenericRegisterView
      key={current.id}
      register={reg}
      view={current}
      lockedSite={lockedSite}
      suOnly={suOnly}
      openRecordId={focus?.viewId === current.id ? focus.recordId : undefined}
      tabs={<>{groupTabs}{strip}</>}
    />
  );
};

/**
 * Adds registers to an existing page as extra tabs: the page's own view stays the first tab, unchanged,
 * followed by one tab per register group (see HOST_GROUPS in config/siteRegisters.ts).
 */
export const HostWithRegisters: React.FC<{ pageId: string; pageTitle: string; children: React.ReactNode }> = ({ pageId, pageTitle, children }) => {
  const groups = HOST_GROUPS[pageId] || [];
  const { pendingIntent } = useApp();
  // Opened from a link that names a section (e.g. a Service User's visit): start on it, so the page's own view never claims the link.
  const linked = pendingIntent && pendingIntent.page === pageId && groups.some(g => g.id === pendingIntent.filters.section) ? pendingIntent : null;
  const [active, setActive] = useState<string>(linked?.filters.section || 'main');
  const [focus, setFocus] = useState<{ viewId?: string; recordId?: string } | undefined>(linked ? { viewId: linked.filters.view, recordId: linked.recordId } : undefined);
  useNavigationIntent(pageId, intent => {
    const section = intent.filters.section;
    if (section && groups.some(g => g.id === section)) { setActive(section); setFocus({ viewId: intent.filters.view, recordId: intent.recordId }); }
  });
  const tabs = [{ id: 'main', label: pageTitle }, ...groups.map(g => ({ id: g.id, label: g.title }))];
  const strip = (
    <TabSwitcher label={`${pageTitle} sections`} idPrefix={`host-${pageId}`} active={active} onChange={setActive} tabs={tabs} />
  );
  const group = groups.find(g => g.id === active);
  return (
    <div className="space-y-3">
      <div className="bg-white border border-[#e5e5e5] rounded-xs px-3 pt-2 shadow-2xs">{strip}</div>
      {group ? <RegisterGroupPanel key={group.id} group={group} focus={focus} /> : children}
    </div>
  );
};
