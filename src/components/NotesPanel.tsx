import { useMemo, useState } from 'react';
import { Compass, Download, MapPin, Pencil, Search, Trash2, Crosshair } from 'lucide-react';
import type { PoiCategory, PoiNote } from '../types/geo';
import {
  downloadTextFile,
  exportNotesToCSV,
  exportNotesToGeoJSON,
  POI_CATEGORIES,
} from '../utils/geoMath';
import { useLanguage } from '../i18n/LanguageContext';
import {
  formatMineralSummaryLocalized,
  localizeSeedNote,
  translateRockName,
} from '../i18n/translations';

interface NotesPanelProps {
  notes: PoiNote[];
  onSelectNote: (note: PoiNote) => void;
  onFocusNote: (note: PoiNote) => void;
  onDeleteNote: (note: PoiNote) => void;
  onStartDropMode: () => void;
  onOpenNewNote: () => void;
  onOpenStereonet: () => void;
  onViewPhoto: (src: string, title: string) => void;
}

export function NotesPanel({
  notes,
  onSelectNote,
  onFocusNote,
  onDeleteNote,
  onStartDropMode,
  onOpenNewNote,
  onOpenStereonet,
  onViewPhoto,
}: NotesPanelProps) {
  const { locale, t } = useLanguage();
  const isFa = locale === 'fa';
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | PoiCategory>('all');
  const [syncFilter, setSyncFilter] = useState<'all' | 'pending' | 'synced' | 'local'>('all');

  const structuralCount = useMemo(
    () => notes.filter((n) => n.strikeDeg !== null && n.dipDeg !== null).length,
    [notes]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes.filter((n) => {
      if (categoryFilter !== 'all' && n.category !== categoryFilter) return false;
      if (syncFilter !== 'all' && n.syncStatus !== syncFilter) return false;
      if (!q) return true;
      const loc = localizeSeedNote(n, locale);
      const locIugs = translateRockName(n.iugsRockName, locale);
      return (
        n.title.toLowerCase().includes(q) ||
        loc.title.toLowerCase().includes(q) ||
        n.rockType.toLowerCase().includes(q) ||
        loc.rockType.toLowerCase().includes(q) ||
        (n.iugsRockName ?? '').toLowerCase().includes(q) ||
        locIugs.toLowerCase().includes(q) ||
        n.district.toLowerCase().includes(q) ||
        loc.district.toLowerCase().includes(q) ||
        n.notes.toLowerCase().includes(q) ||
        loc.notes.toLowerCase().includes(q)
      );
    });
  }, [notes, search, categoryFilter, syncFilter, locale]);

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-[#E5E9E8] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="whitespace-nowrap text-xs font-semibold text-[#142F2E]">
            {t.notesPanel.title}{' '}
            <span className="font-mono ltr-nums font-normal text-[#617372] tabular-nums">
              ({filtered.length})
            </span>
          </h2>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onStartDropMode}
              title={t.notesPanel.pickMapTitle}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E5E9E8] bg-white px-2.5 py-1 text-[11px] font-medium text-[#142F2E] hover:bg-[#F6F7F6] cursor-pointer whitespace-nowrap"
            >
              <Crosshair className="h-3 w-3 text-[#617372]" />
              <span>{t.notesPanel.pickMap}</span>
            </button>
            <button
              type="button"
              onClick={onOpenNewNote}
              className="inline-flex items-center gap-1 rounded-lg bg-[#143A39] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#0F2D2C] cursor-pointer whitespace-nowrap"
            >
              <span>{t.notesPanel.addNote}</span>
            </button>
          </div>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="pointer-events-none absolute start-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#809190]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.notesPanel.searchPlaceholder}
            aria-label={t.notesPanel.searchAria}
            className="w-full rounded-lg border border-[#E5E9E8] bg-[#F6F7F6] py-1.5 ps-8 pe-3 text-xs text-[#142F2E] placeholder:text-[#809190] focus:border-[#143A39] focus:bg-white focus:outline-none"
          />
        </div>

        {/* Filters */}
        <div className="grid grid-cols-2 gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | PoiCategory)}
            aria-label={t.notesPanel.filterCategoryAria}
            className="rounded-lg border border-[#E5E9E8] bg-white px-2 py-1.5 text-xs text-[#142F2E] focus:border-[#143A39] focus:outline-none"
          >
            <option value="all">{t.notesPanel.allCategories}</option>
            {POI_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {t.categories[c]}
              </option>
            ))}
          </select>

          <select
            value={syncFilter}
            onChange={(e) =>
              setSyncFilter(e.target.value as 'all' | 'pending' | 'synced' | 'local')
            }
            aria-label={t.notesPanel.filterSyncAria}
            className="rounded-lg border border-[#E5E9E8] bg-white px-2 py-1.5 text-xs text-[#142F2E] focus:border-[#143A39] focus:outline-none"
          >
            <option value="all">{t.notesPanel.allSyncStates}</option>
            <option value="pending">{t.notesPanel.pendingSync}</option>
            <option value="synced">{t.notesPanel.syncedCloud}</option>
            <option value="local">{t.notesPanel.localOnly}</option>
          </select>
        </div>

        {/* Stereonet + Export actions */}
        <button
          type="button"
          onClick={onOpenStereonet}
          data-testid="open-stereonet"
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#C89B3C]/35 bg-[#C89B3C]/12 px-2.5 py-1.5 text-[11px] font-semibold text-[#133432] hover:bg-[#C89B3C]/20 cursor-pointer transition-colors"
        >
          <Compass className="h-3.5 w-3.5 text-[#9A721E]" />
          <span>{isFa ? 'استریونت و نمودار گل‌سرخی' : 'Stereonet & Rose Diagram'}</span>
          <span className="font-mono ltr-nums text-[10px] text-[#617372] tabular-nums">
            ({structuralCount})
          </span>
        </button>

        <div className="flex items-center gap-2 pt-0.5">
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={() =>
              downloadTextFile(
                'badakhshan-field-notes.geojson',
                exportNotesToGeoJSON(filtered),
                'application/geo+json'
              )
            }
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#E5E9E8] bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#142F2E] hover:bg-[#F6F7F6] disabled:opacity-40 cursor-pointer"
          >
            <Download className="h-3 w-3 text-[#617372]" />
            <span>{t.notesPanel.exportGeoJSON}</span>
          </button>
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={() =>
              downloadTextFile(
                'badakhshan-field-notes.csv',
                exportNotesToCSV(filtered),
                'text/csv;charset=utf-8'
              )
            }
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#E5E9E8] bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#142F2E] hover:bg-[#F6F7F6] disabled:opacity-40 cursor-pointer"
          >
            <Download className="h-3 w-3 text-[#617372]" />
            <span>{t.notesPanel.exportCSV}</span>
          </button>
        </div>
      </div>

      {/* Notes list */}
      <div className="flex-1 overflow-y-auto field-scroll divide-y divide-[#E5E9E8]">
        {filtered.length === 0 ? (
          <div className="p-6 text-center">
            <p className="text-xs font-medium text-[#142F2E]">{t.notesPanel.emptyTitle}</p>
            <p className="mt-1 text-[11px] text-[#617372]">{t.notesPanel.emptyHint}</p>
          </div>
        ) : (
          filtered.map((note) => {
            const loc = localizeSeedNote(note, locale);
            const syncLabel = t.syncStates[note.syncStatus] ?? t.syncStates.local;
            const syncColor =
              note.syncStatus === 'pending'
                ? 'text-[#A67C22]'
                : note.syncStatus === 'synced'
                  ? 'text-[#2E7D5B]'
                  : note.syncStatus === 'error'
                    ? 'text-[#9E3F33]'
                    : 'text-[#617372]';
            const rockLabel = note.iugsRockName
              ? translateRockName(note.iugsRockName, locale)
              : loc.rockType;
            const classLabel = note.iugsClass ? t.iugsClasses[note.iugsClass] : '';
            const mineralSummary = formatMineralSummaryLocalized(note.mineralComposition, locale);

            return (
              <article key={note.id} className="bg-white p-3.5 hover:bg-[#F6F7F6] transition-colors">
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onFocusNote(note)}
                    className="min-w-0 text-start cursor-pointer"
                  >
                    <div className="flex items-center gap-1.5 text-[11px] text-[#617372]">
                      <span>{t.categories[note.category]}</span>
                      <span aria-hidden="true">·</span>
                      <span className={syncColor}>{syncLabel}</span>
                    </div>
                    <h3 className="mt-0.5 text-sm font-semibold text-[#142F2E] leading-snug">
                      {loc.title}
                    </h3>
                  </button>
                </div>

                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono tabular-nums text-[#617372]">
                  <span className="ltr-nums">
                    {note.latitude.toFixed(4)}°N, {note.longitude.toFixed(4)}°E
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="ltr-nums">
                    {Math.round(note.elevationM)} {t.tracksPanel.m}
                  </span>
                  {note.strikeDeg !== null && note.dipDeg !== null ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="ltr-nums">
                        {note.strikeDeg}°/{note.dipDeg}°
                      </span>
                    </>
                  ) : null}
                </div>

                {rockLabel || loc.district ? (
                  <div className="mt-1 text-[11px] text-[#617372]">
                    {rockLabel ? (
                      <span className="font-medium text-[#142F2E]">{rockLabel}</span>
                    ) : null}
                    {rockLabel && classLabel ? (
                      <span className="text-[#809190]"> ({classLabel})</span>
                    ) : null}
                    {(rockLabel || classLabel) && loc.district ? ' · ' : ''}
                    {loc.district}
                  </div>
                ) : null}

                {mineralSummary ? (
                  <div className="mt-0.5 font-mono text-[10.5px] tabular-nums text-[#617372]">
                    {mineralSummary}
                  </div>
                ) : null}

                {loc.notes ? (
                  <p className="mt-1.5 text-xs text-[#617372] leading-relaxed line-clamp-2">
                    {loc.notes}
                  </p>
                ) : null}

                {note.photoDataUrl ? (
                  <button
                    type="button"
                    onClick={() => onViewPhoto(note.photoDataUrl!, loc.title)}
                    className="mt-2 block w-full overflow-hidden rounded-lg border border-[#E5E9E8] cursor-zoom-in"
                    aria-label={isFa ? `بزرگ‌نمایی عکس ${loc.title}` : `Zoom photo for ${loc.title}`}
                  >
                    <img
                      src={note.photoDataUrl}
                      alt={loc.title}
                      className="h-24 w-full object-cover hover:opacity-95 transition-opacity"
                    />
                  </button>
                ) : null}

                <div className="mt-2.5 flex items-center gap-3.5">
                  <button
                    type="button"
                    onClick={() => onFocusNote(note)}
                    aria-label={t.notesPanel.locateAria(loc.title)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#143A39] hover:underline cursor-pointer"
                  >
                    <MapPin className="h-3 w-3" />
                    <span>{t.notesPanel.locate}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectNote(note)}
                    aria-label={t.notesPanel.editAria(loc.title)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#617372] hover:text-[#142F2E] cursor-pointer"
                  >
                    <Pencil className="h-3 w-3" />
                    <span>{t.notesPanel.edit}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteNote(note)}
                    aria-label={t.notesPanel.deleteAria(loc.title)}
                    className="ms-auto inline-flex items-center gap-1 text-[11px] font-medium text-[#9E3F33] hover:text-[#7D3127] cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>{t.notesPanel.delete}</span>
                  </button>
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}

