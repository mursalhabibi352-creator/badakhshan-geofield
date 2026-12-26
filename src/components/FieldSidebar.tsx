import type { ReactNode } from 'react';
import { PanelLeftClose, PanelRightClose, X } from 'lucide-react';
import type { FieldConsoleTab } from '../types/geo';
import { useLanguage } from '../i18n/LanguageContext';

interface FieldSidebarProps {
  activeTab: FieldConsoleTab;
  onSelectTab: (tab: FieldConsoleTab) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  desktopCollapsed: boolean;
  onToggleDesktopCollapse: () => void;
  pendingCount: number;
  children: ReactNode;
}

const TAB_IDS: FieldConsoleTab[] = ['layers', 'notes', 'tracks', 'offline'];

export function FieldSidebar({
  activeTab,
  onSelectTab,
  mobileOpen,
  onCloseMobile,
  desktopCollapsed,
  onToggleDesktopCollapse,
  pendingCount,
  children,
}: FieldSidebarProps) {
  const { locale, isRtl, t } = useLanguage();
  const isFa = locale === 'fa';
  const CollapseIcon = isRtl ? PanelRightClose : PanelLeftClose;

  const drawerEdgeClass = isRtl
    ? `right-0 border-l ${mobileOpen ? 'translate-x-0 shadow-2xl' : 'translate-x-full'}`
    : `left-0 border-r ${mobileOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'}`;

  return (
    <>
      {/* Mobile backdrop */}
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-[500] bg-[#133432]/50 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      ) : null}

      <aside
        aria-label={t.fieldConsole}
        className={`fixed inset-y-0 z-[550] flex w-[308px] max-w-[90vw] flex-col border-[#E5E9E8] bg-white transition-all duration-200 lg:static lg:z-10 lg:translate-x-0 lg:shrink-0 lg:rounded-xl lg:border lg:shadow-[0_1px_3px_rgba(19,52,50,0.05),0_6px_18px_rgba(19,52,50,0.03)] lg:overflow-hidden ${drawerEdgeClass} ${
          desktopCollapsed ? 'lg:hidden' : 'lg:flex'
        }`}
      >
        {/* Desktop crisp inspector header with collapse button */}
        <div className="hidden lg:flex items-center justify-between border-b border-[#E5E9E8] bg-[#FAFBFB] px-4 py-2.5">
          <div className="min-w-0">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#617372]">
              {t.fieldConsole}
            </div>
            <div className="truncate text-xs font-bold text-[#142F2E]">
              {t.tabs[activeTab]}
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleDesktopCollapse}
            data-testid="collapse-inspector-btn"
            aria-label={isFa ? 'جمع‌کردن پنل کنار نقشه' : 'Collapse inspector panel'}
            title={isFa ? 'بزرگ‌نمایی نقشه (بستن پنل)' : 'Expand map (hide panel)'}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#E2E7E6] bg-white text-[#455857] hover:bg-[#F3F5F4] hover:text-[#133432] transition-colors cursor-pointer"
          >
            <CollapseIcon className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Mobile header + tab bar */}
        <div className="flex items-center justify-between bg-[#133432] px-3.5 py-2.5 text-white lg:hidden">
          <span className="text-sm font-semibold">{t.fieldConsole}</span>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label={t.closeFieldConsole}
            className="rounded-lg p-1 text-[#CFE1DF] hover:bg-[#1B4543] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Compact tab strip inside sidebar on smaller screens */}
        <div className="grid grid-cols-4 border-b border-[#E5E9E8] bg-[#F6F7F6] p-1 gap-1 lg:hidden">
          {TAB_IDS.map((id) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectTab(id)}
                className={`rounded-lg py-2 text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#143A39] text-white shadow-2xs'
                    : 'text-[#617372] hover:text-[#142F2E]'
                }`}
              >
                {t.tabs[id]}
                {id === 'notes' && pendingCount > 0 ? (
                  <span className={`ms-1 font-mono ltr-nums text-[10px] ${active ? 'text-[#C89B3C]' : 'text-[#A67C21]'}`}>
                    {pendingCount}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto field-scroll">{children}</div>
      </aside>
    </>
  );
}
