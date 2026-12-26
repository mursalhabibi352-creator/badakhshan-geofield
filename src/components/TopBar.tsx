import { useState } from 'react';
import {
  BookOpen,
  Cloud,
  Database,
  Download,
  HardDrive,
  Languages,
  Menu,
  Microscope,
  Mountain,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  RefreshCw,
  Share,
  WifiOff,
  X,
} from 'lucide-react';
import type { FieldConsoleTab } from '../types/geo';
import { useLanguage } from '../i18n/LanguageContext';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface TopBarProps {
  activeTab: FieldConsoleTab;
  onSelectTab: (tab: FieldConsoleTab) => void;
  onToggleMobileDrawer: () => void;
  sidebarCollapsed: boolean;
  onToggleSidebarCollapse: () => void;
  onNewNote: () => void;
  onOpenBook: () => void;
  onOpen3DAtlas: () => void;
  onOpenDiagnosisLab: () => void;
  onOpenMemory: () => void;
  onOpenDrive: () => void;
  effectiveOnline: boolean;
  pendingCount: number;
  isSyncing: boolean;
  isSignedIn: boolean;
}

export function TopBar({
  activeTab,
  onSelectTab,
  onToggleMobileDrawer,
  sidebarCollapsed,
  onToggleSidebarCollapse,
  onNewNote,
  onOpenBook,
  onOpen3DAtlas,
  onOpenDiagnosisLab,
  onOpenMemory,
  onOpenDrive,
  effectiveOnline,
  pendingCount,
  isSyncing,
  isSignedIn,
}: TopBarProps) {
  const { locale, isRtl, t, toggleLocale } = useLanguage();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [iosGuideOpen, setIosGuideOpen] = useState(false);
  const isFa = locale === 'fa';

  const SidebarToggleIcon = sidebarCollapsed
    ? isRtl
      ? PanelRightOpen
      : PanelLeftOpen
    : isRtl
      ? PanelRightClose
      : PanelLeftClose;

  return (
    <header className="no-print flex h-13 shrink-0 items-center justify-between gap-2 sm:gap-4 border-b border-[#E5E9E8] bg-white px-3 sm:px-5 z-30">
      {/* Zone 1: Mobile drawer trigger + Desktop inspector toggle & Breadcrumb */}
      <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={onToggleMobileDrawer}
          aria-label={t.toggleFieldConsole}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E7E6] bg-[#F6F7F6] text-[#143A39] hover:bg-[#EBEEED] lg:hidden cursor-pointer"
        >
          <Menu className="h-4 w-4" />
        </button>

        {/* Mobile wordmark */}
        <a
          href="#map"
          onClick={(e) => {
            e.preventDefault();
            onSelectTab('layers');
          }}
          className="text-sm font-bold tracking-tight text-[#142F2E] whitespace-nowrap lg:hidden"
        >
          {t.appTitle}
        </a>

        {/* Desktop inspector toggle + clean workspace breadcrumb */}
        <div className="hidden lg:flex items-center gap-2.5 text-xs">
          <button
            type="button"
            onClick={onToggleSidebarCollapse}
            data-testid="topbar-toggle-inspector"
            aria-label={
              sidebarCollapsed
                ? isFa
                  ? 'نمایش پنل کنترل نقشه'
                  : 'Show map inspector panel'
                : isFa
                  ? 'پنهان کردن پنل کنترل برای نمای تمام‌صفحه نقشه'
                  : 'Hide inspector panel for full map view'
            }
            title={
              sidebarCollapsed
                ? isFa
                  ? 'باز کردن پنل ابزارها'
                  : 'Open inspector panel'
                : isFa
                  ? 'تمام‌صفحه کردن نقشه'
                  : 'Expand map canvas'
            }
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors cursor-pointer ${
              sidebarCollapsed
                ? 'border-[#143A39]/30 bg-[#143A39]/8 text-[#133432] hover:bg-[#143A39]/14'
                : 'border-[#E2E7E6] bg-[#F6F7F6] text-[#455857] hover:bg-[#ECEFED] hover:text-[#142F2E]'
            }`}
          >
            <SidebarToggleIcon className="h-3.5 w-3.5" />
            <span>{sidebarCollapsed ? (isFa ? 'پنل نقشه' : 'Inspector') : t.tabs[activeTab]}</span>
          </button>

          <span className="text-[#D2DCDA]" aria-hidden="true">/</span>
          <span className="font-semibold text-[#142F2E] whitespace-nowrap">
            {t.appTitle}
          </span>
        </div>
      </div>

      {/* Zone 2: Medium tablet shortcut links (hidden on lg+ where NavigationRail is visible) */}
      <nav aria-label={t.navAriaLabel} className="hidden md:flex lg:hidden items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onOpenBook}
          data-testid="open-field-book"
          aria-label={t.topBar.fieldBookAria}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E7E6] bg-[#F6F7F6] px-2.5 py-1.5 text-xs font-medium text-[#142F2E] hover:bg-[#ECEFED] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          <BookOpen className="h-3.5 w-3.5 text-[#143A39]" />
          <span>{t.topBar.fieldBook}</span>
        </button>
        <button
          type="button"
          onClick={onOpen3DAtlas}
          data-testid="open-3d-atlas"
          aria-label={isFa ? 'باز کردن نقشه برجسته سه‌بعدی بدخشان' : 'Open 3D topographic relief map of Badakhshan'}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E7E6] bg-[#F6F7F6] px-2.5 py-1.5 text-xs font-medium text-[#142F2E] hover:bg-[#ECEFED] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          <Mountain className="h-3.5 w-3.5 text-[#A67C21]" />
          <span>{isFa ? 'اطلس سه‌بعدی' : '3D Relief'}</span>
        </button>
        <button
          type="button"
          onClick={onOpenDiagnosisLab}
          data-testid="open-diagnosis-lab"
          aria-label={isFa ? 'باز کردن بخش تشخیص رخنمون، سنگ و رگه' : 'Open outcrop, rock, and vein diagnosis lab'}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#143A39]/20 bg-[#143A39]/8 px-2.5 py-1.5 text-xs font-medium text-[#143A39] hover:bg-[#143A39]/14 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          <Microscope className="h-3.5 w-3.5 text-[#143A39]" />
          <span>{isFa ? 'تشخیص رخنمون' : 'Diagnosis Lab'}</span>
        </button>
        <button
          type="button"
          onClick={onOpenMemory}
          data-testid="open-memory-index"
          aria-label={isFa ? 'باز کردن حافظه علمی MAIMI V2' : 'Open MAIMI Scientific Memory V2'}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E7E6] bg-[#F6F7F6] px-2.5 py-1.5 text-xs font-medium text-[#142F2E] hover:bg-[#ECEFED] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          <Database className="h-3.5 w-3.5 text-[#143A39]" />
          <span>{isFa ? 'حافظه علمی' : 'Memory V2'}</span>
        </button>
        <button
          type="button"
          onClick={onOpenDrive}
          data-testid="open-google-drive"
          aria-label={isFa ? 'باز کردن بایگانی گوگل درایو' : 'Open Google Drive archive'}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E7E6] bg-[#F6F7F6] px-2.5 py-1.5 text-xs font-medium text-[#142F2E] hover:bg-[#ECEFED] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          <HardDrive className="h-3.5 w-3.5 text-[#A67C21]" />
          <span>{isFa ? 'گوگل درایو' : 'Drive'}</span>
        </button>
      </nav>

      {/* Zone 3: Mobile tools + Language + Sync badge + Primary CTA */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenBook}
          data-testid="open-field-book-mobile"
          aria-label={t.topBar.fieldBookAria}
          className="inline-flex md:hidden h-8 w-8 items-center justify-center rounded-lg border border-[#E2E7E6] bg-[#F6F7F6] text-[#143A39] hover:bg-[#ECEFED] shrink-0 cursor-pointer transition-colors"
        >
          <BookOpen className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onOpen3DAtlas}
          data-testid="open-3d-atlas-mobile"
          aria-label={isFa ? 'باز کردن نقشه برجسته سه‌بعدی بدخشان' : 'Open 3D topographic relief map of Badakhshan'}
          className="inline-flex md:hidden h-8 w-8 items-center justify-center rounded-lg border border-[#E2E7E6] bg-[#F6F7F6] text-[#A67C21] hover:bg-[#ECEFED] shrink-0 cursor-pointer transition-colors"
        >
          <Mountain className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onOpenDiagnosisLab}
          data-testid="open-diagnosis-lab-mobile"
          aria-label={isFa ? 'باز کردن بخش تشخیص رخنمون، سنگ و رگه' : 'Open outcrop, rock, and vein diagnosis lab'}
          className="inline-flex md:hidden h-8 w-8 items-center justify-center rounded-lg border border-[#143A39]/25 bg-[#143A39]/8 text-[#143A39] hover:bg-[#143A39]/14 shrink-0 cursor-pointer transition-colors"
        >
          <Microscope className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onOpenMemory}
          data-testid="open-memory-index-mobile"
          aria-label={isFa ? 'باز کردن حافظه علمی MAIMI V2' : 'Open MAIMI Scientific Memory V2'}
          className="inline-flex md:hidden h-8 w-8 items-center justify-center rounded-lg border border-[#E2E7E6] bg-[#F6F7F6] text-[#143A39] hover:bg-[#ECEFED] shrink-0 cursor-pointer transition-colors"
        >
          <Database className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onOpenDrive}
          data-testid="open-google-drive-mobile"
          aria-label={isFa ? 'باز کردن بایگانی گوگل درایو' : 'Open Google Drive archive'}
          className="inline-flex md:hidden h-8 w-8 items-center justify-center rounded-lg border border-[#E2E7E6] bg-[#F6F7F6] text-[#A67C21] hover:bg-[#ECEFED] shrink-0 cursor-pointer transition-colors"
        >
          <HardDrive className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={toggleLocale}
          data-testid="language-toggle"
          aria-label={t.topBar.switchLanguageAria}
          className="inline-flex items-center gap-1 rounded-lg border border-[#E2E7E6] bg-[#F6F7F6] px-2.5 py-1.5 text-xs font-medium text-[#142F2E] hover:bg-[#ECEFED] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          <Languages className="h-3.5 w-3.5 text-[#617372]" />
          <span>{locale === 'en' ? 'فارسی' : 'EN'}</span>
        </button>

        {!isInstalled && (isInstallable || isIOS) ? (
          <div className="relative">
            <button
              type="button"
              data-testid="pwa-install-btn"
              onClick={() => {
                if (isInstallable) {
                  void install();
                } else {
                  setIosGuideOpen((v) => !v);
                }
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-[#2E7D5B]/30 bg-[#2E7D5B]/10 px-2.5 py-1.5 text-xs font-medium text-[#1E5C42] hover:bg-[#2E7D5B]/15 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">{isFa ? 'نصب اپلیکیشن' : 'Install App'}</span>
            </button>
            {iosGuideOpen ? (
              <div className="absolute top-10 end-0 z-50 w-64 rounded-xl border border-[#E5E9E8] bg-white p-3 text-xs text-[#455857] shadow-lg">
                <div className="flex items-start justify-between gap-2">
                  <div className="font-semibold text-[#142F2E]">
                    {isFa ? 'نصب روی آیفون / آیپد' : 'Install on iPhone / iPad'}
                  </div>
                  <button
                    type="button"
                    onClick={() => setIosGuideOpen(false)}
                    className="text-[#809190] hover:text-[#142F2E] cursor-pointer"
                    aria-label="Close"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="mt-1.5 leading-relaxed flex items-start gap-1.5">
                  <Share className="h-3.5 w-3.5 text-[#143A39] shrink-0 mt-0.5" />
                  <span>
                    {isFa
                      ? 'دکمه Share را بزنید و سپس گزینه Add to Home Screen را انتخاب کنید تا آفلاین کار کند.'
                      : 'Tap Share in Safari, then choose "Add to Home Screen" for full offline field access.'}
                  </span>
                </p>
              </div>
            ) : null}
          </div>
        ) : null}

        <button
          type="button"
          onClick={() => onSelectTab('offline')}
          aria-label={effectiveOnline ? t.topBar.syncSettingsAriaOnline : t.topBar.syncSettingsAriaOffline}
          className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 rounded-lg border transition-colors cursor-pointer ${
            !effectiveOnline
              ? 'border-[#C89B3C]/45 bg-[#C89B3C]/12 text-[#7A5912] hover:bg-[#C89B3C]/20'
              : pendingCount > 0
                ? 'border-[#143A39]/25 bg-[#143A39]/8 text-[#143A39] hover:bg-[#143A39]/14'
                : 'border-[#E2E7E6] bg-[#F6F7F6] text-[#455857] hover:bg-[#ECEFED]'
          }`}
        >
          {!effectiveOnline ? (
            <>
              <WifiOff className="h-3.5 w-3.5" />
              <span>{t.topBar.offline}</span>
            </>
          ) : isSyncing ? (
            <>
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              <span>{t.topBar.syncing}</span>
            </>
          ) : pendingCount > 0 ? (
            <>
              <Cloud className="h-3.5 w-3.5" />
              <span className="font-mono ltr-nums">{t.topBar.pendingCount(pendingCount)}</span>
            </>
          ) : (
            <>
              <Cloud className="h-3.5 w-3.5 text-[#2E7D5B]" />
              <span>{isSignedIn ? t.topBar.synced : t.topBar.local}</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onNewNote}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#C89B3C] px-3 sm:px-3.5 py-1.5 text-xs font-semibold text-[#112D2B] shadow-2xs hover:bg-[#B98D31] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#143A39] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5 stroke-[2.25]" />
          <span className="hidden xs:inline sm:inline">{t.topBar.newFieldNote}</span>
          <span className="sm:hidden">{isFa ? 'یادداشت' : 'Note'}</span>
        </button>
      </div>
    </header>
  );
}
