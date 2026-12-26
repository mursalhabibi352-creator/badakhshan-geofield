import { useState } from 'react';
import {
  Cloud,
  Download,
  LogIn,
  LogOut,
  RefreshCw,
  Trash2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { CachedPackRecord, OfflineSector } from '../types/geo';
import { OFFLINE_SECTORS } from '../data/badakhshanGeo';
import { enumerateTilesForBBox, formatBytes } from '../utils/geoMath';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useLanguage } from '../i18n/LanguageContext';
import { GEO_DATA_FA } from '../i18n/translations';

interface OfflinePanelProps {
  browserOnline: boolean;
  simulateOffline: boolean;
  onToggleSimulateOffline: (val: boolean) => void;
  user: User | null;
  authReady: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  pendingCount: number;
  isSyncing: boolean;
  lastSyncMessage: string | null;
  onSyncNow: () => void;
  cacheStats: { tileCount: number; totalBytes: number };
  cachedPacks: CachedPackRecord[];
  activeDownload: { sectorId: string; done: number; total: number } | null;
  onDownloadSector: (sector: OfflineSector) => void;
  onClearTileCache: () => void;
}

export function OfflinePanel({
  browserOnline,
  simulateOffline,
  onToggleSimulateOffline,
  user,
  authReady,
  onSignIn,
  onSignOut,
  pendingCount,
  isSyncing,
  lastSyncMessage,
  onSyncNow,
  cacheStats,
  cachedPacks,
  activeDownload,
  onDownloadSector,
  onClearTileCache,
}: OfflinePanelProps) {
  const { locale, t } = useLanguage();
  const effectiveOnline = browserOnline && !simulateOffline;
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  return (
    <div className="space-y-6 p-4">
      {/* Connectivity & Cloud Sync */}
      <section>
        <h2 className="text-xs font-semibold text-[#142F2E]">{t.offlinePanel.connectionTitle}</h2>
        <div className="mt-2.5 space-y-3 rounded-lg border border-[#E5E9E8] bg-[#F6F7F6] p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-medium text-[#142F2E]">
              {effectiveOnline ? (
                <>
                  <Wifi className="h-3.5 w-3.5 text-[#2E7D5B]" />
                  <span>{t.offlinePanel.onlineAutoSync}</span>
                </>
              ) : (
                <>
                  <WifiOff className="h-3.5 w-3.5 text-[#C89B3C]" />
                  <span>{t.offlinePanel.offlineSavingLocally}</span>
                </>
              )}
            </span>
            <span className="font-mono tabular-nums text-[11px] text-[#617372]">
              {t.offlinePanel.queued(pendingCount)}
            </span>
          </div>

          <label className="flex cursor-pointer items-center justify-between border-t border-[#E5E9E8] pt-2.5 text-xs text-[#142F2E]">
            <span>{t.offlinePanel.simulateOfflineLabel}</span>
            <input
              type="checkbox"
              checked={simulateOffline}
              onChange={(e) => onToggleSimulateOffline(e.target.checked)}
              className="h-4 w-4 accent-[#C89B3C] cursor-pointer"
            />
          </label>

          {/* Firebase Account */}
          <div className="border-t border-[#E5E9E8] pt-2.5">
            {!authReady ? (
              <p className="text-[11px] text-[#617372]">{t.offlinePanel.checkingSession}</p>
            ) : user ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="truncate font-medium text-[#142F2E]">
                      {user.displayName || user.email}
                    </div>
                    <div className="truncate text-[11px] text-[#617372] ltr-nums">{user.email}</div>
                  </div>
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#E5E9E8] bg-white px-2.5 py-1 text-[11px] font-medium text-[#142F2E] hover:bg-[#F3F5F4] cursor-pointer"
                  >
                    <LogOut className="h-3 w-3 text-[#617372]" />
                    <span>{t.offlinePanel.signOut}</span>
                  </button>
                </div>

                <button
                  type="button"
                  disabled={!effectiveOnline || isSyncing}
                  onClick={onSyncNow}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#143A39] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0F2D2C] disabled:opacity-45 cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                  <span>
                    {isSyncing
                      ? t.offlinePanel.syncingQueue
                      : t.offlinePanel.syncNow(pendingCount)}
                  </span>
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-[11px] text-[#617372] leading-relaxed">
                  {t.offlinePanel.signInDescription}
                </p>
                <button
                  type="button"
                  disabled={!effectiveOnline}
                  onClick={onSignIn}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#133432] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1B4543] disabled:opacity-45 cursor-pointer"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  <span>{t.offlinePanel.signInWithGoogle}</span>
                </button>
              </div>
            )}
          </div>

          {lastSyncMessage ? (
            <p className="border-t border-[#E5E9E8] pt-2 text-[11px] text-[#617372] flex items-center gap-1.5">
              <Cloud className="h-3 w-3 shrink-0 text-[#809190]" />
              <span>{lastSyncMessage}</span>
            </p>
          ) : null}
        </div>
      </section>

      {/* Offline Map Tile Packs */}
      <section className="border-t border-[#E5E9E8] pt-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-semibold text-[#142F2E]">{t.offlinePanel.offlinePacksTitle}</h2>
          <button
            type="button"
            disabled={cacheStats.tileCount === 0}
            onClick={onClearTileCache}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#9E3F33] hover:underline disabled:opacity-40 cursor-pointer"
          >
            <Trash2 className="h-3 w-3" />
            <span>{t.offlinePanel.clearCache}</span>
          </button>
        </div>

        <div className="mt-1.5 text-[11px] font-mono tabular-nums text-[#617372]">
          {t.offlinePanel.cachedSummary(cacheStats.tileCount, formatBytes(cacheStats.totalBytes))}
        </div>

        <p className="mt-2 text-[11px] text-[#617372] leading-relaxed">
          {t.offlinePanel.packsDescription}
        </p>

        <div className="mt-3 divide-y divide-[#E5E9E8] border border-[#E5E9E8] rounded-lg overflow-hidden">
          {OFFLINE_SECTORS.map((sector) => {
            const faSector = locale === 'fa' ? GEO_DATA_FA.offlineSectors[sector.id] : null;
            const tileEst = enumerateTilesForBBox(
              sector.bounds,
              sector.minZoom,
              sector.maxZoom,
              120
            ).length;
            const pack = cachedPacks.find((p) => p.sectorId === sector.id);
            const isDownloading = activeDownload?.sectorId === sector.id;
            const progressPct =
              isDownloading && activeDownload.total > 0
                ? Math.round((activeDownload.done / activeDownload.total) * 100)
                : 0;

            return (
              <div key={sector.id} className="bg-white p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#142F2E]">
                      {faSector?.name ?? sector.name}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#617372] leading-snug">
                      {faSector?.description ?? sector.description}
                    </div>
                    <div className="mt-1 text-[11px] font-mono tabular-nums text-[#809190]">
                      {sector.recommendedLayer === 'satellite'
                        ? t.offlinePanel.satellite
                        : t.offlinePanel.topo}{' '}
                      · <span className="ltr-nums">Z{sector.minZoom}–{sector.maxZoom}</span> ·{' '}
                      {t.offlinePanel.tiles(tileEst)}
                      {pack ? ` · ${t.offlinePanel.saved(formatBytes(pack.bytes))}` : ''}
                    </div>
                  </div>
                </div>

                {isDownloading ? (
                  <div className="mt-2">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E5E9E8]">
                      <div
                        className="h-full bg-[#C89B3C] transition-all duration-150"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                    <div className="mt-1 text-[10px] font-mono tabular-nums text-[#617372]">
                      {t.offlinePanel.cachingProgress(activeDownload.done, activeDownload.total, progressPct)}
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={!effectiveOnline || Boolean(activeDownload)}
                    onClick={() => onDownloadSector(sector)}
                    className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#E5E9E8] bg-[#F6F7F6] px-2.5 py-1.5 text-[11px] font-medium text-[#142F2E] hover:bg-[#ECEFED] disabled:opacity-45 cursor-pointer"
                  >
                    <Download className="h-3 w-3 text-[#143A39]" />
                    <span>{pack ? t.offlinePanel.refreshPack : t.offlinePanel.downloadPack}</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* PWA Install Prompt */}
      {!isInstalled && (isInstallable || isIOS) ? (
        <section className="border-t border-[#E5E9E8] pt-5">
          <h2 className="text-xs font-semibold text-[#142F2E]">{t.offlinePanel.installTitle}</h2>
          <p className="mt-1 text-[11px] text-[#617372]">{t.offlinePanel.installDescription}</p>
          {isInstallable ? (
            <button
              type="button"
              onClick={install}
              className="mt-2.5 w-full rounded-lg bg-[#C89B3C] px-3 py-2 text-xs font-semibold text-[#112D2B] hover:bg-[#B98D31] cursor-pointer"
            >
              {t.offlinePanel.installApp}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowIOSGuide((v) => !v)}
              className="mt-2.5 w-full rounded-lg border border-[#E5E9E8] bg-white px-3 py-2 text-xs font-medium text-[#142F2E] hover:bg-[#F6F7F6] cursor-pointer"
            >
              {t.offlinePanel.installIos}
            </button>
          )}
          {showIOSGuide ? (
            <div className="mt-2 rounded-lg border border-[#E5E9E8] bg-[#F6F7F6] p-2.5 text-[11px] text-[#142F2E] leading-relaxed">
              {t.offlinePanel.iosStep1Prefix}
              <strong>{t.offlinePanel.iosShare}</strong>
              {t.offlinePanel.iosStep1Suffix}
              <br />
              {t.offlinePanel.iosStep2Prefix}
              <strong>{t.offlinePanel.iosAddHome}</strong>
              {t.offlinePanel.iosStep2Suffix}
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}

