import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type ReactNode,
} from 'react';
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Database,
  FileText,
  FolderUp,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

interface LibraryStatusSummaryRow {
  status: string;
  count: number;
}

interface LibrarySourceRow {
  book_id: string;
  path: string;
  status: string;
  detail: string;
  page_count: number;
}

interface LibraryStatusResponse {
  summary: LibraryStatusSummaryRow[];
  sources: LibrarySourceRow[];
  list_limit: number;
  total_pages: number;
  is_indexing: boolean;
}

interface LibrarySearchHit {
  book_id: string;
  title: string;
  page: string;
  excerpt: string;
}

interface LibraryPageResponse {
  book_id: string;
  title: string;
  page: string;
  body: string;
  truncated: boolean;
  total_pages: number;
  available_pages: string[];
}

interface ScientificMemoryModalProps {
  open: boolean;
  onClose: () => void;
}

const SUGGESTED_QUERIES_FA = ['Weka Dur', 'لاجورد', 'pegmatite', 'gold', 'Sar-e-Sang', 'spodumene'];
const SUGGESTED_QUERIES_EN = ['Weka Dur', 'lapis lazuli', 'pegmatite', 'gold', 'Sar-e-Sang', 'spodumene'];

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.json', '.txt', '.csv', '.md', '.zip', '.sqlite', '.sqlite3', '.db']);
const MAX_UPLOAD_BYTES = 30 * 1024 * 1024;

function renderHighlightedSnippet(excerpt: string): ReactNode[] {
  const parts = excerpt.split(/(\[[^\]\n]{1,80}\])/g);
  return parts.map((part, idx) => {
    if (part.startsWith('[') && part.endsWith(']') && part.length > 2) {
      return (
        <mark
          key={idx}
          className="rounded bg-[#C89B3C]/28 px-1 py-0.5 font-semibold text-[#112D2B]"
        >
          {part.slice(1, -1)}
        </mark>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function ScientificMemoryModal({ open, onClose }: ScientificMemoryModalProps) {
  const { locale, isRtl } = useLanguage();
  const isFa = locale === 'fa';

  const [statusData, setStatusData] = useState<LibraryStatusResponse | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [reindexing, setReindexing] = useState(false);

  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [hits, setHits] = useState<LibrarySearchHit[]>([]);
  const [hasSearched, setHasSearched] = useState(false);

  const [activePage, setActivePage] = useState<LibraryPageResponse | null>(null);
  const [loadingPage, setLoadingPage] = useState(false);
  const [copiedPage, setCopiedPage] = useState(false);

  const [uploadProgress, setUploadProgress] = useState<{
    done: number;
    total: number;
    currentFile: string;
    indexedCount: number;
    skippedCount: number;
  } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const filesInputRef = useRef<HTMLInputElement | null>(null);

  const fetchStatus = useCallback(async () => {
    setLoadingStatus(true);
    try {
      const res = await fetch('/api/library/status');
      if (res.ok) {
        const data = (await res.json()) as LibraryStatusResponse;
        setStatusData(data);
      }
    } catch {
      // Ignore transient network errors
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    void fetchStatus();
  }, [open, fetchStatus]);

  // Poll briefly if background built-in PDF indexing is still running
  useEffect(() => {
    if (!open || !statusData?.is_indexing) return;
    const timer = window.setInterval(() => {
      void fetchStatus();
    }, 2000);
    return () => window.clearInterval(timer);
  }, [open, statusData?.is_indexing, fetchStatus]);

  useEffect(() => {
    if (folderInputRef.current) {
      folderInputRef.current.setAttribute('webkitdirectory', '');
      folderInputRef.current.setAttribute('directory', '');
    }
  }, [open]);

  const handleOpenPage = useCallback(async (bookId: string, page: string) => {
    setLoadingPage(true);
    setNotice(null);
    try {
      const params = new URLSearchParams({ bookId, page });
      const res = await fetch(`/api/library/page?${params.toString()}`);
      if (!res.ok) {
        setNotice(isFa ? 'صفحه مورد نظر در ایندکس یافت نشد.' : 'Indexed page not found.');
        return;
      }
      const data = (await res.json()) as LibraryPageResponse;
      setActivePage(data);
    } catch {
      setNotice(isFa ? 'خطا در خواندن صفحه.' : 'Failed to load indexed page.');
    } finally {
      setLoadingPage(false);
    }
  }, [isFa]);

  const runSearch = useCallback(async (searchTerm: string) => {
    const trimmed = searchTerm.trim();
    if (!trimmed) {
      setHits([]);
      setHasSearched(false);
      return;
    }
    setSearching(true);
    setNotice(null);
    setHasSearched(true);
    try {
      const params = new URLSearchParams({ q: trimmed, limit: '20' });
      const res = await fetch(`/api/library/search?${params.toString()}`);
      if (!res.ok) {
        setNotice(isFa ? 'جستجو با خطا مواجه شد.' : 'Search request failed.');
        return;
      }
      const data = (await res.json()) as { hits?: LibrarySearchHit[] };
      const list = Array.isArray(data.hits) ? data.hits : [];
      setHits(list);
      if (list.length > 0) {
        void handleOpenPage(list[0].book_id, list[0].page);
      }
    } catch {
      setNotice(isFa ? 'ارتباط با سرور کتابخانه برقرار نشد.' : 'Could not reach library search endpoint.');
    } finally {
      setSearching(false);
    }
  }, [handleOpenPage, isFa]);

  const handleUploadSelection = async (e: ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const candidates = Array.from(fileList).filter((file) => {
      const idx = file.name.lastIndexOf('.');
      const ext = idx >= 0 ? file.name.slice(idx).toLowerCase() : '';
      return ALLOWED_EXTENSIONS.has(ext) && file.size > 0 && file.size <= MAX_UPLOAD_BYTES;
    });

    e.target.value = '';

    if (candidates.length === 0) {
      setNotice(
        isFa
          ? 'فایل معتبری پیدا نشد (فرمت‌های مجاز: PDF، JSON، TXT، CSV، MD، ZIP علمی یا index.sqlite3 زیر ۳۰ مگابایت).'
          : 'No supported files found (PDF, JSON, TXT, CSV, MD, scientific ZIP, or index.sqlite3 under 30 MB).'
      );
      return;
    }

    let indexedCount = 0;
    let skippedCount = fileList.length - candidates.length;
    setNotice(null);

    for (let i = 0; i < candidates.length; i++) {
      const file = candidates[i];
      const relPath =
        (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
      setUploadProgress({
        done: i,
        total: candidates.length,
        currentFile: file.name,
        indexedCount,
        skippedCount,
      });

      try {
        const buf = await file.arrayBuffer();
        const contentBase64 = arrayBufferToBase64(buf);
        const res = await fetch('/api/library/upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            path: relPath,
            contentBase64,
            lastModifiedMs: file.lastModified,
          }),
        });
        if (res.ok) indexedCount++;
        else skippedCount++;
      } catch {
        skippedCount++;
      }
    }

    setUploadProgress(null);
    await fetchStatus();
    setNotice(
      isFa
        ? `${indexedCount} منبع با موفقیت در دیتابیس SQLite FTS5 نمایه شد${skippedCount > 0 ? ` (${skippedCount} فایل نادیده گرفته شد)` : ''}.`
        : `Indexed ${indexedCount} source(s) into SQLite FTS5${skippedCount > 0 ? ` (${skippedCount} skipped)` : ''}.`
    );
  };

  const handleReindexBuiltIn = async () => {
    setReindexing(true);
    setNotice(null);
    try {
      const res = await fetch('/api/library/reindex', { method: 'POST' });
      if (res.ok) {
        const data = (await res.json()) as { status?: LibraryStatusResponse };
        if (data.status) setStatusData(data.status);
        setNotice(
          isFa ? 'اسناد علمی پایه مجدداً نمایه شدند.' : 'Built-in geological papers re-indexed.'
        );
      }
    } finally {
      setReindexing(false);
    }
  };

  const handleDeleteSource = async (bookId: string) => {
    try {
      const res = await fetch(`/api/library/source/${encodeURIComponent(bookId)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        if (activePage?.book_id === bookId) setActivePage(null);
        setHits((prev) => prev.filter((h) => h.book_id !== bookId));
        await fetchStatus();
      }
    } catch {
      // Ignore error
    }
  };

  const handleCopyPage = async () => {
    if (!activePage) return;
    try {
      await navigator.clipboard.writeText(activePage.body);
      setCopiedPage(true);
      window.setTimeout(() => setCopiedPage(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  if (!open) return null;

  const statusCounts = {
    indexed: statusData?.summary.find((s) => s.status === 'indexed')?.count ?? 0,
    partial: statusData?.summary.find((s) => s.status === 'partial')?.count ?? 0,
    excluded: statusData?.summary.find((s) => s.status === 'excluded')?.count ?? 0,
  };

  const pageIdx = activePage
    ? activePage.available_pages.indexOf(activePage.page)
    : -1;
  const prevPageNum =
    activePage && pageIdx > 0 ? activePage.available_pages[pageIdx - 1] : null;
  const nextPageNum =
    activePage && pageIdx >= 0 && pageIdx < activePage.available_pages.length - 1
      ? activePage.available_pages[pageIdx + 1]
      : null;

  const suggestedQueries = isFa ? SUGGESTED_QUERIES_FA : SUGGESTED_QUERIES_EN;

  return (
    <div
      className="fixed inset-0 z-[1200] flex items-center justify-center bg-[#0B1E1D]/65 p-2 sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={isFa ? 'حافظه علمی MAIMI V2' : 'MAIMI Scientific Memory V2'}
    >
      <div className="flex h-[92dvh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-[#D8E0DE] bg-[#F6F7F6] shadow-2xl">
        {/* Header */}
        <header className="flex shrink-0 items-center justify-between gap-3 bg-[#133432] px-4 py-3 text-white">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#C89B3C] text-[#112D2B]">
              <Database className="h-4.5 w-4.5" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="truncate text-sm sm:text-base font-bold">
                  {isFa ? 'حافظه علمی MAIMI — جستجوی متنی SQLite FTS5' : 'MAIMI Scientific Memory V2 — SQLite FTS5'}
                </h2>
                {statusData?.is_indexing ? (
                  <span className="inline-flex items-center gap-1 rounded bg-[#C89B3C]/20 px-2 py-0.5 text-[10px] font-semibold text-[#F4D078]">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    {isFa ? 'در حال نمایه‌سازی...' : 'Indexing...'}
                  </span>
                ) : null}
              </div>
              <p className="truncate text-[11px] text-[#B8D1CE]">
                {isFa
                  ? 'جستجوی کلیدواژه‌ای صفحات PDF، داده‌های XRD/Microprobe و کتابخانه علمی بدخشان'
                  : 'Full-text FTS5 search across geological PDFs, XRD/microprobe archives, and uploaded SQLite indexes'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isFa ? 'بستن' : 'Close'}
            className="rounded-lg p-1.5 text-[#CFE1DF] hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        {/* Top Summary & Library Import Bar */}
        <div className="shrink-0 border-b border-[#E5E9E8] bg-white px-4 py-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Status Metrics */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="rounded-lg border border-[#E5E9E8] bg-[#FAFBFB] px-3 py-1.5">
                <span className="text-[#617372]">{isFa ? 'نمایه‌شده:' : 'Indexed:'} </span>
                <strong className="font-mono ltr-nums text-[#2E7D5B]">{statusCounts.indexed}</strong>
              </div>
              <div className="rounded-lg border border-[#E5E9E8] bg-[#FAFBFB] px-3 py-1.5">
                <span className="text-[#617372]">{isFa ? 'جزئی:' : 'Partial:'} </span>
                <strong className="font-mono ltr-nums text-[#A67C21]">{statusCounts.partial}</strong>
              </div>
              <div className="rounded-lg border border-[#E5E9E8] bg-[#FAFBFB] px-3 py-1.5">
                <span className="text-[#617372]">{isFa ? 'مستثنی:' : 'Excluded:'} </span>
                <strong className="font-mono ltr-nums text-[#9E3F33]">{statusCounts.excluded}</strong>
              </div>
              <div className="rounded-lg border border-[#E5E9E8] bg-[#FAFBFB] px-3 py-1.5">
                <span className="text-[#617372]">{isFa ? 'کل صفحات:' : 'Total Pages:'} </span>
                <strong className="font-mono ltr-nums text-[#133432]">
                  {(statusData?.total_pages ?? 0).toLocaleString()}
                </strong>
              </div>
            </div>

            {/* Action Buttons: Folder Upload / File & SQLite Upload / Reindex */}
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={folderInputRef}
                type="file"
                multiple
                onChange={handleUploadSelection}
                className="hidden"
              />
              <input
                ref={filesInputRef}
                type="file"
                multiple
                accept=".pdf,.json,.txt,.csv,.md,.zip,.sqlite,.sqlite3,.db"
                onChange={handleUploadSelection}
                className="hidden"
              />

              <button
                type="button"
                disabled={Boolean(uploadProgress)}
                onClick={() => folderInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#143A39] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0F2D2C] disabled:opacity-50 cursor-pointer transition-colors"
              >
                <FolderUp className="h-3.5 w-3.5 text-[#C89B3C]" />
                <span>
                  {isFa ? 'انتخاب پوشه کتابخانه (D:\\MAIMI...)' : 'Select Library Folder'}
                </span>
              </button>

              <button
                type="button"
                disabled={Boolean(uploadProgress)}
                onClick={() => filesInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8E0DE] bg-[#F6F7F6] px-3 py-1.5 text-xs font-medium text-[#142F2E] hover:bg-[#ECEFED] disabled:opacity-50 cursor-pointer transition-colors"
              >
                <Upload className="h-3.5 w-3.5 text-[#143A39]" />
                <span>{isFa ? 'آپلود PDF یا index.sqlite3' : 'Upload PDF / index.sqlite3'}</span>
              </button>

              <button
                type="button"
                disabled={reindexing || loadingStatus}
                onClick={() => void handleReindexBuiltIn()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8E0DE] bg-white px-2.5 py-1.5 text-xs font-medium text-[#455857] hover:bg-[#F6F7F6] disabled:opacity-50 cursor-pointer"
                title={isFa ? 'بروزرسانی ایندکس اسناد پایه' : 'Re-index built-in papers'}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${reindexing ? 'animate-spin' : ''}`} />
                <span>{isFa ? 'بازخوانی' : 'Re-index'}</span>
              </button>
            </div>
          </div>

          {uploadProgress ? (
            <div className="rounded-lg border border-[#143A39]/25 bg-[#143A39]/6 px-3 py-2 text-xs text-[#133432]">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-medium truncate">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#143A39]" />
                  <span>
                    {isFa ? 'در حال نمایه‌سازی:' : 'Indexing:'} {uploadProgress.currentFile}
                  </span>
                </span>
                <span className="font-mono ltr-nums shrink-0">
                  {uploadProgress.done + 1} / {uploadProgress.total}
                </span>
              </div>
            </div>
          ) : null}

          {notice ? (
            <div className="rounded-lg border border-[#C89B3C]/45 bg-[#FFFDF7] px-3 py-2 text-xs text-[#7A5912]">
              {notice}
            </div>
          ) : null}

          {/* Search Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runSearch(query);
            }}
            className="flex items-center gap-2"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 start-3 h-4 w-4 -translate-y-1/2 text-[#617372]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  isFa
                    ? 'جستجوی کلیدواژه در کتاب‌ها و مقالات (مثلاً: Weka Dur، لاجورد، pegmatite، gold)...'
                    : 'Full-text keyword search across indexed books (e.g. Weka Dur, lapis, pegmatite, gold)...'
                }
                className="w-full rounded-xl border border-[#D8E0DE] bg-[#F6F7F6] py-2 ps-9 pe-3 text-xs sm:text-sm text-[#142F2E] placeholder:text-[#809190] focus:border-[#143A39] focus:bg-white focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={searching || !query.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#C89B3C] px-4 py-2 text-xs sm:text-sm font-semibold text-[#112D2B] hover:bg-[#B98D31] disabled:opacity-50 cursor-pointer transition-colors shrink-0"
            >
              {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              <span>{isFa ? 'جستجو' : 'Search'}</span>
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="text-[#617372]">{isFa ? 'پیشنهاد:' : 'Quick queries:'}</span>
            {suggestedQueries.map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => {
                  setQuery(term);
                  void runSearch(term);
                }}
                className="rounded-md border border-[#E5E9E8] bg-[#FAFBFB] px-2 py-0.5 font-medium text-[#143A39] hover:border-[#143A39]/35 hover:bg-[#143A39]/8 cursor-pointer transition-colors"
              >
                {term}
              </button>
            ))}
          </div>
        </div>

        {/* Main 2-Pane Split: Search Hits + Sources (Left/Start) & Page Reader (Right/End) */}
        <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Left Pane: Results & Indexed Sources */}
          <div className="lg:col-span-5 flex min-h-0 flex-col border-b lg:border-b-0 lg:border-e border-[#E5E9E8] bg-white overflow-y-auto field-scroll p-3.5 space-y-4">
            {/* Search Hits */}
            {hasSearched ? (
              <section className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#617372]">
                    {isFa ? `نتایج جستجو (${hits.length})` : `Search Matches (${hits.length})`}
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      setHasSearched(false);
                      setHits([]);
                      setQuery('');
                    }}
                    className="text-[11px] font-medium text-[#617372] hover:text-[#142F2E] cursor-pointer"
                  >
                    {isFa ? 'پاک کردن' : 'Clear'}
                  </button>
                </div>

                {hits.length === 0 && !searching ? (
                  <div className="rounded-xl border border-[#E5E9E8] bg-[#FAFBFB] p-4 text-center text-xs text-[#617372]">
                    {isFa
                      ? 'نتیجه‌ای یافت نشد. کلیدواژه دیگری امتحان کنید یا اسناد بیشتری از پوشه کتابخانه اضافه کنید.'
                      : 'No matching indexed pages found. Try another keyword or upload more library sources.'}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {hits.map((hit, idx) => {
                      const isActive =
                        activePage?.book_id === hit.book_id && activePage?.page === hit.page;
                      return (
                        <button
                          key={`${hit.book_id}-${hit.page}-${idx}`}
                          type="button"
                          onClick={() => void handleOpenPage(hit.book_id, hit.page)}
                          className={`w-full rounded-xl border p-3 text-start transition-colors cursor-pointer ${
                            isActive
                              ? 'border-[#143A39] bg-[#143A39]/6'
                              : 'border-[#E5E9E8] bg-[#FAFBFB] hover:border-[#143A39]/35 hover:bg-white'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-xs font-bold text-[#133432]">
                              {hit.title}
                            </span>
                            <span className="shrink-0 rounded bg-[#133432] px-1.5 py-0.5 font-mono ltr-nums text-[10px] font-semibold text-[#C89B3C]">
                              {isFa ? `ص ${hit.page}` : `p.${hit.page}`}
                            </span>
                          </div>
                          <p className="mt-1.5 text-[11.5px] leading-relaxed text-[#455857]">
                            {renderHighlightedSnippet(hit.excerpt)}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
            ) : null}

            {/* Sources List (library_status) */}
            <section className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#617372]">
                {isFa
                  ? `منابع نمایه‌شده (${statusData?.sources.length ?? 0})`
                  : `Indexed Sources (${statusData?.sources.length ?? 0})`}
              </h3>

              {loadingStatus && !statusData ? (
                <div className="flex items-center gap-2 py-4 text-xs text-[#617372]">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{isFa ? 'در حال بارگذاری وضعیت کتابخانه...' : 'Loading library status...'}</span>
                </div>
              ) : (
                <div className="space-y-2">
                  {(statusData?.sources ?? []).map((src) => {
                    const isBuiltIn = src.path.startsWith('built-in/');
                    const statusBadge =
                      src.status === 'indexed'
                        ? 'bg-[#2E7D5B]/12 text-[#1E5C42]'
                        : src.status === 'partial'
                          ? 'bg-[#C89B3C]/18 text-[#7A5912]'
                          : 'bg-[#9E3F33]/12 text-[#9E3F33]';

                    return (
                      <div
                        key={src.book_id}
                        className="rounded-xl border border-[#E5E9E8] bg-[#FAFBFB] p-2.5 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => void handleOpenPage(src.book_id, '1')}
                            className="flex min-w-0 flex-1 items-start gap-2 text-start hover:text-[#143A39] cursor-pointer"
                          >
                            <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#143A39]" />
                            <div className="min-w-0">
                              <div className="truncate font-semibold text-[#142F2E]">
                                {src.path}
                              </div>
                              <div className="mt-0.5 text-[10.5px] text-[#617372] line-clamp-1">
                                {src.page_count} {isFa ? 'صفحه/رکورد' : 'records'} · {src.detail}
                              </div>
                            </div>
                          </button>

                          <div className="flex items-center gap-1 shrink-0">
                            <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${statusBadge}`}>
                              {src.status}
                            </span>
                            {!isBuiltIn ? (
                              <button
                                type="button"
                                onClick={() => void handleDeleteSource(src.book_id)}
                                aria-label={isFa ? 'حذف منبع' : 'Delete source'}
                                className="rounded p-1 text-[#809190] hover:bg-[#9E3F33]/10 hover:text-[#9E3F33] cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* Right Pane: Page Reader */}
          <div className="lg:col-span-7 flex min-h-0 flex-col bg-[#F6F7F6] overflow-hidden">
            {loadingPage ? (
              <div className="flex flex-1 items-center justify-center gap-2 text-xs text-[#617372]">
                <Loader2 className="h-5 w-5 animate-spin text-[#143A39]" />
                <span>{isFa ? 'در حال باز کردن صفحه...' : 'Loading indexed page...'}</span>
              </div>
            ) : activePage ? (
              <>
                <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#E5E9E8] bg-white px-4 py-2.5">
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-[#133432]">
                      {activePage.title}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-[11px] text-[#617372]">
                      <span className="font-mono ltr-nums">
                        {isFa ? `صفحه ${activePage.page} از ${activePage.total_pages}` : `Page ${activePage.page} of ${activePage.total_pages}`}
                      </span>
                      {activePage.truncated ? (
                        <span className="rounded bg-[#C89B3C]/20 px-1.5 py-0.5 text-[10px] font-medium text-[#7A5912]">
                          {isFa ? 'نمایش تا ۱۶٬۰۰۰ کاراکتر' : 'Truncated at 16,000 chars'}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={!prevPageNum}
                      onClick={() => prevPageNum && void handleOpenPage(activePage.book_id, prevPageNum)}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#D8E0DE] bg-[#F6F7F6] text-[#142F2E] hover:bg-[#ECEFED] disabled:opacity-40 cursor-pointer"
                      aria-label={isFa ? 'صفحه قبل' : 'Previous page'}
                    >
                      {isRtl ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
                    </button>

                    <select
                      value={activePage.page}
                      onChange={(e) => void handleOpenPage(activePage.book_id, e.target.value)}
                      className="h-7 rounded-lg border border-[#D8E0DE] bg-white px-2 font-mono text-xs text-[#142F2E]"
                      aria-label={isFa ? 'انتخاب صفحه' : 'Select page'}
                    >
                      {activePage.available_pages.map((p) => (
                        <option key={p} value={p}>
                          {isFa ? `ص ${p}` : `p. ${p}`}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      disabled={!nextPageNum}
                      onClick={() => nextPageNum && void handleOpenPage(activePage.book_id, nextPageNum)}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#D8E0DE] bg-[#F6F7F6] text-[#142F2E] hover:bg-[#ECEFED] disabled:opacity-40 cursor-pointer"
                      aria-label={isFa ? 'صفحه بعد' : 'Next page'}
                    >
                      {isRtl ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleCopyPage()}
                      className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#D8E0DE] bg-white px-2.5 text-[11px] font-medium text-[#142F2E] hover:bg-[#F6F7F6] cursor-pointer"
                    >
                      {copiedPage ? <Check className="h-3.5 w-3.5 text-[#2E7D5B]" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{copiedPage ? (isFa ? 'کپی شد' : 'Copied') : (isFa ? 'کپی متن' : 'Copy')}</span>
                    </button>
                  </div>
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto field-scroll p-4">
                  <div className="rounded-xl border border-[#E5E9E8] bg-white p-4 text-xs sm:text-[13px] leading-relaxed text-[#142F2E] whitespace-pre-wrap break-words font-sans">
                    {activePage.body}
                  </div>
                </div>
              </>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#133432]/10 text-[#143A39]">
                  <BookOpen className="h-6 w-6" />
                </span>
                <h4 className="mt-3 text-sm font-bold text-[#142F2E]">
                  {isFa ? 'صفحه‌ای برای خواندن انتخاب کنید' : 'Select a search match or source to read'}
                </h4>
                <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[#617372]">
                  {isFa
                    ? '۳ مقاله و گزارش اصلی زمین‌شناسی بدخشان همین حالا به‌صورت خودکار نمایه‌سازی شده‌اند. برای افزودن کتاب‌ها و فایل‌های پوشه D:\\MAIMI GEO ATLAS MAIN FOLDER روی دکمه «انتخاب پوشه کتابخانه» در بالا کلیک کنید.'
                    : 'The 3 attached Badakhshan geological PDFs are automatically indexed here. To add books from your local library folder or import index.sqlite3, click Select Library Folder above.'}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
