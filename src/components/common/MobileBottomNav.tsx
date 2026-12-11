import React from 'react';
import { IconCompass as Compass, IconBuilding as Building2, IconTool as Wrench, IconSearch as Search, IconMenu2 as Menu } from '@tabler/icons-react';
import { useApp } from '../../context/AppContext';

/**
 * Fixed bottom bar for phones and tablets (hidden on desktop where the sidebar is always visible).
 * Four quick destinations plus search and the full menu, so navigation is always one thumb tap away.
 */
const TABS: { page: string; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { page: 'operations', label: 'Home', icon: Compass },
  { page: 'dailyRegisters', label: 'Registers', icon: Building2 },
  { page: 'maintenance', label: 'Defects', icon: Wrench }
];

export const MobileBottomNav: React.FC = () => {
  const { activePage, setActivePage, canAccessPage, isMobileSidebarOpen, setIsMobileSidebarOpen } = useApp();

  const itemCls = (active: boolean) =>
    `flex-1 min-w-0 flex flex-col items-center justify-center gap-0.5 py-1.5 text-[10px] font-semibold cursor-pointer transition-colors ${
      active ? 'text-[#0d9488]' : 'text-[#605e5c] hover:text-[#242424]'
    }`;

  return (
    <nav
      id="mobile-bottom-nav"
      aria-label="Quick navigation"
      className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#e1dfdd] shadow-[0_-2px_8px_rgba(0,0,0,0.06)] flex items-stretch safe-bottom"
    >
      {TABS.filter(t => canAccessPage(t.page)).map(({ page, label, icon: Icon }) => {
        const active = activePage === page;
        return (
          <button
            key={page}
            type="button"
            onClick={() => { setActivePage(page as any); setIsMobileSidebarOpen(false); }}
            className={itemCls(active)}
            aria-current={active ? 'page' : undefined}
          >
            <Icon className="w-5 h-5" />
            <span className="truncate max-w-full">{label}</span>
          </button>
        );
      })}
      <button
        type="button"
        onClick={() => window.dispatchEvent(new Event('open-quick-jump'))}
        className={itemCls(false)}
      >
        <Search className="w-5 h-5" />
        <span>Search</span>
      </button>
      <button
        id="btn-bottom-nav-menu"
        type="button"
        onClick={() => setIsMobileSidebarOpen(prev => !prev)}
        className={itemCls(isMobileSidebarOpen)}
        aria-expanded={isMobileSidebarOpen}
      >
        <Menu className="w-5 h-5" />
        <span>Menu</span>
      </button>
    </nav>
  );
};
