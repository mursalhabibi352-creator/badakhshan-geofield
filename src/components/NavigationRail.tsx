import {
  BookOpen,
  Cloud,
  Compass,
  Database,
  HardDrive,
  Layers,
  LogIn,
  MapPin,
  Microscope,
  Mountain,
  RefreshCw,
  Route,
  User as UserIcon,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { FieldConsoleTab } from '../types/geo';
import { useLanguage } from '../i18n/LanguageContext';

interface NavigationRailProps {
  activeTab: FieldConsoleTab;
  sidebarCollapsed: boolean;
  onSelectTab: (tab: FieldConsoleTab) => void;
  onOpenBook: () => void;
  onOpen3DAtlas: () => void;
  onOpenDiagnosisLab: () => void;
  onOpenStereonet: () => void;
  onOpenMemory: () => void;
  onOpenDrive: () => void;
  pendingCount: number;
  notesCount: number;
  tracksCount: number;
  user: User | null;
  effectiveOnline: boolean;
  isSyncing: boolean;
  onSyncOrSignIn: () => void;
}

export function NavigationRail({
  activeTab,
  sidebarCollapsed,
  onSelectTab,
  onOpenBook,
  onOpen3DAtlas,
  onOpenDiagnosisLab,
  onOpenStereonet,
  onOpenMemory,
  onOpenDrive,
  pendingCount,
  notesCount,
  tracksCount,
  user,
  effectiveOnline,
  isSyncing,
  onSyncOrSignIn,
}: NavigationRailProps) {
  const { locale, t } = useLanguage();
  const isFa = locale === 'fa';

  const navItems: { id: FieldConsoleTab; label: string; icon: typeof Layers; badge?: number }[] = [
    { id: 'layers', label: t.tabs.layers, icon: Layers },
    { id: 'notes', label: t.tabs.notes, icon: MapPin, badge: notesCount },
    { id: 'tracks', label: t.tabs.tracks, icon: Route, badge: tracksCount },
    { id: 'offline', label: t.tabs.offline, icon: Cloud, badge: pendingCount > 0 ? pendingCount : undefined },
  ];

  const toolItems = [
    {
      id: 'book',
      label: t.topBar.fieldBook,
      icon: BookOpen,
      onClick: onOpenBook,
      testId: 'rail-open-field-book',
    },
    {
      id: 'atlas',
      label: isFa ? 'اطلس سه‌بعدی' : '3D Relief',
      icon: Mountain,
      onClick: onOpen3DAtlas,
      testId: 'rail-open-3d-atlas',
    },
    {
      id: 'diagnosis',
      label: isFa ? 'تشخیص رخنمون' : 'Diagnosis Lab',
      icon: Microscope,
      onClick: onOpenDiagnosisLab,
      testId: 'rail-open-diagnosis-lab',
    },
    {
      id: 'stereonet',
      label: isFa ? 'استریونت' : 'Stereonet',
      icon: Compass,
      onClick: onOpenStereonet,
      testId: 'rail-open-stereonet',
    },
    {
      id: 'memory',
      label: isFa ? 'حافظه علمی V2' : 'Memory Index V2',
      icon: Database,
      onClick: onOpenMemory,
      testId: 'rail-open-memory',
    },
    {
      id: 'drive',
      label: isFa ? 'گوگل درایو' : 'Google Drive',
      icon: HardDrive,
      onClick: onOpenDrive,
      testId: 'rail-open-drive',
    },
  ];

  const displayName = user?.displayName || user?.email?.split('@')[0] || (isFa ? 'کیف میدانی محلی' : 'Local Field Kit');
  const roleSubtitle = user
    ? effectiveOnline
      ? isFa
        ? 'همگام‌سازی ابری فعال'
        : 'Cloud sync active'
      : isFa
        ? 'حالت آفلاین · ذخیره محلی'
        : 'Offline · cached locally'
    : isFa
      ? 'ذخیره‌سازی آفلاین دستگاه'
      : 'Offline device storage';

  return (
    <aside
      aria-label={t.navAriaLabel}
      className="no-print hidden lg:flex w-[204px] shrink-0 flex-col justify-between bg-[#133432] px-3 py-3.5 text-[#EAF1F0]"
    >
      <div className="space-y-5">
        {/* Brand Wordmark Header */}
        <a
          href="#map"
          onClick={(e) => {
            e.preventDefault();
            onSelectTab('layers');
          }}
          className="flex items-center gap-2.5 px-2 py-1 group"
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#C89B3C] text-[#112D2B] shadow-xs">
            <Mountain className="h-4 w-4 stroke-[2.25]" />
          </span>
          <span className="truncate text-[15px] font-bold tracking-tight text-white">
            {isFa ? 'بدخشان ژئوفیلد' : (
              <>
                Geo<span className="text-[#C89B3C]">Field</span>
              </>
            )}
          </span>
        </a>

        {/* Primary Workspace Navigation */}
        <div className="space-y-1">
          <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#7A9E9B]">
            {isFa ? 'نمای کلی' : 'Overview'}
          </div>
          {navItems.map((item) => {
            const active = !sidebarCollapsed && activeTab === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-[12.5px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#C89B3C] text-[#112D2B] font-semibold shadow-xs'
                    : activeTab === item.id && sidebarCollapsed
                      ? 'bg-[#194240] text-white'
                      : 'text-[#CFE1DF] hover:bg-[#1B4543] hover:text-white'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#112D2B]' : 'text-[#8CB0AD]'}`} />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined ? (
                  <span
                    className={`font-mono ltr-nums text-[11px] tabular-nums ${
                      active ? 'text-[#112D2B]/80 font-semibold' : 'text-[#8CB0AD]'
                    }`}
                  >
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        {/* Scientific Field & Lab Tools */}
        <div className="space-y-1">
          <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#7A9E9B]">
            {isFa ? 'ابزارهای زمین‌شناسی' : 'Field & Lab Tools'}
          </div>
          {toolItems.map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.id}
                type="button"
                data-testid={tool.testId}
                onClick={tool.onClick}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[12.5px] font-medium text-[#CFE1DF] transition-colors hover:bg-[#1B4543] hover:text-white cursor-pointer"
              >
                <Icon className="h-4 w-4 shrink-0 text-[#8CB0AD]" />
                <span className="truncate">{tool.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Profile & Cloud Sync Card */}
      <div className="space-y-2">
        <div className="rounded-xl border border-white/10 bg-[#19403E] p-3 text-center">
          <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-[#22524F] text-[#C89B3C]">
            <UserIcon className="h-4 w-4" />
          </div>
          <div className="mt-2 truncate text-xs font-semibold text-white">{displayName}</div>
          <div className="mt-0.5 truncate text-[10.5px] text-[#8FB1AE]">{roleSubtitle}</div>
          <button
            type="button"
            onClick={onSyncOrSignIn}
            disabled={isSyncing}
            className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-[#22524F] px-2.5 py-1.5 text-[11px] font-medium text-white transition-colors hover:bg-[#2B635F] disabled:opacity-50 cursor-pointer"
          >
            {user ? (
              <>
                <RefreshCw className={`h-3 w-3 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>
                  {isSyncing
                    ? t.topBar.syncing
                    : pendingCount > 0
                      ? t.offlinePanel.syncNow(pendingCount)
                      : t.tabs.offline}
                </span>
              </>
            ) : (
              <>
                <LogIn className="h-3 w-3" />
                <span>{isFa ? 'ورود و همگام‌سازی' : 'Sign in & Sync'}</span>
              </>
            )}
          </button>
        </div>
        <div className="px-2 text-center text-[10px] text-[#6E9390]">
          {isFa ? 'اکتشاف بدخشان · USGS OFR 02-110' : 'Badakhshan Survey · USGS'}
        </div>
      </div>
    </aside>
  );
}
