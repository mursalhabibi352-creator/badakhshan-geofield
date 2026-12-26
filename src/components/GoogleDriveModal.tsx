import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CloudUpload,
  ExternalLink,
  FileCode2,
  FileText,
  Folder,
  FolderPlus,
  HardDrive,
  Image as ImageIcon,
  Loader2,
  LogOut,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { DiagnosisSession, ExpeditionTrack, LayerVisibility, PoiNote } from '../types/geo';
import { getDriveAccessToken } from '../firebase/config';
import { signInWithGoogle, signOutUser } from '../firebase/syncService';
import {
  APP_DRIVE_ROOT_FOLDER,
  buildFullArchiveItems,
  deleteDriveFile,
  downloadDriveFileText,
  DriveAuthError,
  findDriveFolder,
  findFileInFolder,
  findOrCreateDriveFolder,
  listDriveFolderFiles,
  upsertDriveFile,
  type DriveBackupItem,
  type DriveFileItem,
} from '../services/googleDriveService';
import { useLanguage } from '../i18n/LanguageContext';

interface GoogleDriveModalProps {
  open: boolean;
  onClose: () => void;
  user: User | null;
  effectiveOnline: boolean;
  pois: PoiNote[];
  tracks: ExpeditionTrack[];
  diagnoses: DiagnosisSession[];
  layers: LayerVisibility;
}

interface PendingConfirmAction {
  kind: 'backup-all' | 'delete-file' | 'upload-overwrite';
  title: string;
  description: string;
  itemsSummary: string[];
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => Promise<void>;
}

function formatBytes(rawSize?: string): string {
  const n = rawSize ? Number(rawSize) : 0;
  if (!Number.isFinite(n) || n <= 0) return '';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

export function GoogleDriveModal({
  open,
  onClose,
  user,
  effectiveOnline,
  pois,
  tracks,
  diagnoses,
  layers,
}: GoogleDriveModalProps) {
  const { locale } = useLanguage();
  const isFa = locale === 'fa';

  const [driveToken, setDriveToken] = useState<string | null>(() => getDriveAccessToken());
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [rootFolder, setRootFolder] = useState<DriveFileItem | null>(null);
  const [folderStack, setFolderStack] = useState<DriveFileItem[]>([]);
  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [needsReauth, setNeedsReauth] = useState(false);

  const [syncProgress, setSyncProgress] = useState<{
    done: number;
    total: number;
    currentFile: string;
  } | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [previewFile, setPreviewFile] = useState<{ name: string; content: string } | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmAction | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const fileUploadRef = useRef<HTMLInputElement | null>(null);

  const activeFolder = folderStack[folderStack.length - 1] ?? rootFolder;

  const refreshDriveView = useCallback(
    async (explicitFolderId?: string, explicitToken?: string | null) => {
      const token = explicitToken ?? getDriveAccessToken();
      if (!token) {
        setDriveToken(null);
        return;
      }
      setLoadingFiles(true);
      setApiError(null);
      setNeedsReauth(false);
      try {
        let targetRoot = rootFolder;
        if (!targetRoot) {
          targetRoot = await findDriveFolder(APP_DRIVE_ROOT_FOLDER, undefined, token);
          setRootFolder(targetRoot);
        }

        const folderIdToList = explicitFolderId ?? folderStack[folderStack.length - 1]?.id ?? targetRoot?.id;
        if (!folderIdToList) {
          setFiles([]);
          return;
        }
        const listed = await listDriveFolderFiles(folderIdToList, token);
        setFiles(listed);
      } catch (err) {
        if (err instanceof DriveAuthError) {
          setNeedsReauth(true);
          setDriveToken(null);
          setAuthError(
            isFa
              ? 'نشست دسترسی به Google Drive منقضی شده است. لطفاً دوباره وارد شوید.'
              : 'Your Google Drive access token has expired. Please sign in again.'
          );
        } else {
          setApiError(err instanceof Error ? err.message : 'Failed to load Google Drive files.');
        }
      } finally {
        setLoadingFiles(false);
      }
    },
    [folderStack, isFa, rootFolder]
  );

  useEffect(() => {
    if (!open) return;
    const tok = getDriveAccessToken();
    setDriveToken(tok);
    if (tok && effectiveOnline) {
      void refreshDriveView(undefined, tok);
    }
  }, [open, user, effectiveOnline, refreshDriveView]);

  const handleGoogleConnect = async () => {
    setSigningIn(true);
    setAuthError(null);
    setNeedsReauth(false);
    try {
      await signInWithGoogle();
      const freshToken = getDriveAccessToken();
      setDriveToken(freshToken);
      if (!freshToken) {
        setAuthError(
          isFa
            ? 'دسترسی به Google Drive صادر نشد. لطفاً پنجره پاپ‌آپ را مجاز کرده و دوباره امتحان کنید.'
            : 'Drive permission was not granted. Please allow pop-ups and grant Google Drive access.'
        );
        return;
      }
      setRootFolder(null);
      setFolderStack([]);
      await refreshDriveView(undefined, freshToken);
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : isFa
            ? 'ورود با گوگل لغو یا مسدود شد.'
            : 'Google sign-in was cancelled or blocked.'
      );
    } finally {
      setSigningIn(false);
    }
  };

  const handleDisconnect = async () => {
    await signOutUser();
    setDriveToken(null);
    setRootFolder(null);
    setFolderStack([]);
    setFiles([]);
    setStatusMessage(null);
  };

  const executeBackupAll = async (items: DriveBackupItem[]) => {
    const token = getDriveAccessToken();
    if (!token) {
      setNeedsReauth(true);
      setDriveToken(null);
      return;
    }

    setApiError(null);
    setStatusMessage(null);
    try {
      setSyncProgress({ done: 0, total: items.length, currentFile: APP_DRIVE_ROOT_FOLDER });
      const root = await findOrCreateDriveFolder(APP_DRIVE_ROOT_FOLDER, undefined, token);
      setRootFolder(root);
      setFolderStack([]);

      const subfolderCache = new Map<string, string>();
      let uploadedCount = 0;

      for (const item of items) {
        setSyncProgress({
          done: uploadedCount,
          total: items.length,
          currentFile: item.fileName,
        });

        let targetFolderId = root.id;
        if (item.subfolder) {
          const cachedId = subfolderCache.get(item.subfolder);
          if (cachedId) {
            targetFolderId = cachedId;
          } else {
            const sub = await findOrCreateDriveFolder(item.subfolder, root.id, token);
            subfolderCache.set(item.subfolder, sub.id);
            targetFolderId = sub.id;
          }
        }

        const existing = await findFileInFolder(item.fileName, targetFolderId, token);
        await upsertDriveFile({
          name: item.fileName,
          mimeType: item.mimeType,
          content: item.content,
          folderId: targetFolderId,
          existingFileId: existing?.id,
          token,
        });
        uploadedCount++;
      }

      setSyncProgress(null);
      setStatusMessage(
        isFa
          ? `همه ${uploadedCount} مورد با موفقیت در پوشه «${APP_DRIVE_ROOT_FOLDER}» روی Google Drive ذخیره شد.`
          : `Successfully saved all ${uploadedCount} items into "${APP_DRIVE_ROOT_FOLDER}" on Google Drive.`
      );
      await refreshDriveView(root.id, token);
    } catch (err) {
      setSyncProgress(null);
      if (err instanceof DriveAuthError) {
        setNeedsReauth(true);
        setDriveToken(null);
      } else {
        setApiError(err instanceof Error ? err.message : 'Backup to Google Drive failed.');
      }
    }
  };

  const handleRequestBackupAll = async () => {
    const items = await buildFullArchiveItems({
      pois,
      tracks,
      diagnoses,
      layers,
    });

    const diagPhotos = diagnoses.reduce(
      (sum, d) =>
        sum + d.messages.reduce((mSum, m) => mSum + (m.photoDataUrls?.length ?? 0), 0),
      0
    );
    const photoCount = pois.filter((p) => Boolean(p.photoDataUrl)).length + diagPhotos;

    setPendingConfirm({
      kind: 'backup-all',
      title: isFa
        ? 'ایجاد پوشه و انتقال همه موارد به Google Drive؟'
        : 'Create Drive folder and upload all app data?',
      description: isFa
        ? `پوشه «${APP_DRIVE_ROOT_FOLDER}» در Google Drive ایجاد (یا به‌روزرسانی) می‌شود و موارد زیر در زیرپوشه‌های منظم ذخیره یا جایگزین خواهند شد:`
        : `Folder "${APP_DRIVE_ROOT_FOLDER}" will be created (or updated if already present) in your Google Drive, and the following ${items.length} files will be uploaded or updated:`,
      itemsSummary: isFa
        ? [
            `نسخه پشتیبان کامل برنامه + اطلس زمین‌شناسی و ۳۴ سایت USGS`,
            `یادداشت‌های میدانی (${pois.length} مورد — GeoJSON و CSV) + ${photoCount} عکس نمونه`,
            `مسیرهای GPS ثبت‌شده (${tracks.length} مسیر — GeoJSON)`,
            `گزارش‌های آزمایشگاه تشخیص رخنمون (${diagnoses.length} جلسه)`,
            `کتاب جامع زمین‌شناسی بدخشان (نسخه فارسی و انگلیسی)`,
            `دیتابیس جستجوی کتابخانه علمی (index.sqlite3 و فهرست منابع)`,
          ]
        : [
            `Complete JSON Backup + Badakhshan Geological Atlas & 34 USGS Sites`,
            `Field Notes (${pois.length} notes — GeoJSON & CSV) + ${photoCount} specimen photos`,
            `GPS Expedition Tracks (${tracks.length} tracks — GeoJSON)`,
            `Diagnosis Lab Reports (${diagnoses.length} sessions — Markdown & JSON)`,
            `Badakhshan Geological Field Textbook (English & Persian Markdown)`,
            `MAIMI Scientific Memory V2 SQLite index (index.sqlite3 & summary)`,
          ],
      confirmLabel: isFa ? 'تأیید و انتقال همه به Drive' : 'Confirm & Save All to Drive',
      onConfirm: () => executeBackupAll(items),
    });
  };

  const handleRequestDeleteFile = (file: DriveFileItem) => {
    setPendingConfirm({
      kind: 'delete-file',
      title: isFa ? 'حذف فایل از Google Drive؟' : 'Delete file from Google Drive?',
      description: isFa
        ? `آیا مطمئن هستید که می‌خواهید «${file.name}» را برای همیشه از Google Drive حذف کنید؟ این عمل قابل بازگشت نیست.`
        : `Are you sure you want to delete "${file.name}" from Google Drive? This action cannot be undone.`,
      itemsSummary: [file.name],
      confirmLabel: isFa ? 'تأیید حذف' : 'Delete File',
      destructive: true,
      onConfirm: async () => {
        await deleteDriveFile(file.id);
        setStatusMessage(
          isFa ? `«${file.name}» از Google Drive حذف شد.` : `Deleted "${file.name}" from Google Drive.`
        );
        await refreshDriveView(activeFolder?.id);
      },
    });
  };

  const handleLocalFilePick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const token = getDriveAccessToken();
      if (!token) {
        setNeedsReauth(true);
        setDriveToken(null);
        return;
      }

      const targetRoot = rootFolder ?? (await findOrCreateDriveFolder(APP_DRIVE_ROOT_FOLDER, undefined, token));
      if (!rootFolder) setRootFolder(targetRoot);
      const targetFolderId = activeFolder?.id ?? targetRoot.id;
      const existing = await findFileInFolder(file.name, targetFolderId, token);

      const performUpload = async () => {
        setSyncProgress({ done: 0, total: 1, currentFile: file.name });
        try {
          await upsertDriveFile({
            name: file.name,
            mimeType: file.type || 'application/octet-stream',
            content: file,
            folderId: targetFolderId,
            existingFileId: existing?.id,
            token,
          });
          setStatusMessage(
            isFa
              ? `فایل «${file.name}» در Google Drive ذخیره شد.`
              : `Uploaded "${file.name}" to Google Drive.`
          );
          await refreshDriveView(targetFolderId, token);
        } finally {
          setSyncProgress(null);
        }
      };

      if (existing) {
        setPendingConfirm({
          kind: 'upload-overwrite',
          title: isFa ? 'جایگزینی فایل موجود در Google Drive؟' : 'Overwrite existing file in Google Drive?',
          description: isFa
            ? `فایل «${file.name}» هم‌اکنون در این پوشه وجود دارد. آیا مایل به جایگزینی محتوای آن هستید؟`
            : `"${file.name}" already exists in this folder. Confirm overwriting its contents in Google Drive?`,
          itemsSummary: [file.name],
          confirmLabel: isFa ? 'تأیید جایگزینی' : 'Overwrite File',
          onConfirm: performUpload,
        });
      } else {
        await performUpload();
      }
    } catch (err) {
      if (err instanceof DriveAuthError) {
        setNeedsReauth(true);
        setDriveToken(null);
      } else {
        setApiError(err instanceof Error ? err.message : 'Upload failed.');
      }
    }
  };

  const handleOpenItem = async (item: DriveFileItem) => {
    if (item.mimeType === 'application/vnd.google-apps.folder') {
      setFolderStack((prev) => [...prev, item]);
      await refreshDriveView(item.id);
      return;
    }

    if (
      item.mimeType.includes('json') ||
      item.mimeType.includes('text') ||
      item.name.endsWith('.md') ||
      item.name.endsWith('.geojson') ||
      item.name.endsWith('.csv')
    ) {
      try {
        const text = await downloadDriveFileText(item.id);
        setPreviewFile({ name: item.name, content: text.slice(0, 30000) });
      } catch (err) {
        if (err instanceof DriveAuthError) {
          setNeedsReauth(true);
          setDriveToken(null);
        } else {
          setApiError(err instanceof Error ? err.message : 'Could not read file.');
        }
      }
    }
  };

  if (!open) return null;

  const isConnected = Boolean(user && driveToken && !needsReauth);

  return (
    <div
      className="fixed inset-0 z-[1200] flex items-center justify-center bg-[#0B1E1D]/65 p-2 sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={isFa ? 'بایگانی Google Drive' : 'Google Drive Workspace'}
    >
      <div className="relative flex max-h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#D8E0DE] bg-[#F6F7F6] shadow-2xl">
        {/* Header */}
        <header className="flex shrink-0 items-center justify-between gap-3 bg-[#133432] px-4 py-3 text-white">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#C89B3C] text-[#112D2B]">
              <HardDrive className="h-4.5 w-4.5" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-sm sm:text-base font-bold">
                {isFa ? 'بایگانی Google Drive — بدخشان ژئوفیلد' : 'Google Drive — Badakhshan GeoField Archive'}
              </h2>
              <p className="truncate text-[11px] text-[#B8D1CE]">
                {isFa
                  ? 'ایجاد پوشه اختصاصی در Google Drive و انتقال تمام یادداشت‌ها، مسیرها، عکس‌ها و اسناد علمی'
                  : 'Create your dedicated Google Drive folder and store all field notes, photos, tracks, reports, and library data'}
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

        {/* Body */}
        {!effectiveOnline ? (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
            <AlertTriangle className="h-10 w-10 text-[#C89B3C]" />
            <h3 className="mt-3 text-sm font-bold text-[#142F2E]">
              {isFa ? 'اتصال به اینترنت برقرار نیست' : 'Offline Mode Active'}
            </h3>
            <p className="mt-1 max-w-md text-xs text-[#617372]">
              {isFa
                ? 'برای اتصال به Google Drive و آپلود فایل‌ها، لطفاً حالت آفلاین را خاموش کرده و به اینترنت متصل شوید.'
                : 'Reconnect to the internet and disable simulated offline mode to connect to Google Drive.'}
            </p>
          </div>
        ) : !isConnected ? (
          /* Signed-Out / Connect Landing Screen (strictly zero mocked/fake Drive files) */
          <div className="flex flex-1 flex-col items-center justify-center p-6 sm:p-10 text-center bg-white">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#133432]/10 text-[#143A39]">
              <HardDrive className="h-7 w-7" />
            </div>
            <h3 className="mt-4 text-base sm:text-lg font-bold text-[#142F2E]">
              {isFa ? 'اتصال به Google Drive شما' : 'Connect Your Google Drive'}
            </h3>
            <p className="mt-2 max-w-lg text-xs sm:text-sm leading-relaxed text-[#455857]">
              {isFa
                ? `با ورود از طریق حساب گوگل، برنامه با اجازه شما پوشه «${APP_DRIVE_ROOT_FOLDER}» را در Google Drive می‌سازد و تمام موارد برنامه (${pois.length} یادداشت و عکس، ${tracks.length} مسیر GPS، ${diagnoses.length} گزارش آزمایشگاه، کتاب جامع بدخشان و دیتابیس کتابخانه علمی) را در آن ذخیره و مدیریت می‌کند.`
                : `Sign in with Google to grant permission to create the "${APP_DRIVE_ROOT_FOLDER}" folder in your Google Drive and save all app items (${pois.length} field notes & photos, ${tracks.length} GPS tracks, ${diagnoses.length} diagnosis reports, textbook, and scientific library index).`}
            </p>

            {authError ? (
              <div className="mt-4 max-w-md rounded-xl border border-[#9E3F33]/35 bg-[#9E3F33]/8 px-3.5 py-2.5 text-xs text-[#9E3F33]">
                {authError}
              </div>
            ) : null}

            <div className="mt-6">
              <button
                type="button"
                onClick={() => void handleGoogleConnect()}
                disabled={signingIn}
                className="gsi-material-button"
              >
                <div className="gsi-material-button-content-wrapper">
                  <div className="gsi-material-button-icon">
                    <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" style={{ display: 'block' }}>
                      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                      <path fill="none" d="M0 0h48v48H0z" />
                    </svg>
                  </div>
                  <span className="gsi-material-button-contents">
                    {signingIn
                      ? isFa
                        ? 'در حال اتصال...'
                        : 'Connecting...'
                      : isFa
                        ? 'ورود با Google و اتصال Drive'
                        : 'Sign in with Google'}
                  </span>
                </div>
              </button>
            </div>
          </div>
        ) : (
          /* Authenticated Google Drive Workspace */
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            {/* Toolbar */}
            <div className="shrink-0 border-b border-[#E5E9E8] bg-white px-4 py-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#2E7D5B]/12 px-2.5 py-1 font-semibold text-[#1E5C42]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>{user?.email || user?.displayName}</span>
                  </span>
                  {rootFolder?.webViewLink ? (
                    <a
                      href={rootFolder.webViewLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-[#D8E0DE] bg-[#F6F7F6] px-2.5 py-1 font-medium text-[#143A39] hover:bg-[#ECEFED]"
                    >
                      <span>{isFa ? 'باز کردن در Google Drive' : 'Open in Drive'}</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={fileUploadRef}
                    type="file"
                    onChange={handleLocalFilePick}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={Boolean(syncProgress)}
                    onClick={() => void handleRequestBackupAll()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#C89B3C] px-3 py-1.5 text-xs font-semibold text-[#112D2B] shadow-2xs hover:bg-[#B98D31] disabled:opacity-50 cursor-pointer transition-colors"
                  >
                    <CloudUpload className="h-3.5 w-3.5" />
                    <span>
                      {isFa ? 'انتقال همه موارد به Google Drive' : 'Save All App Data to Drive'}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={Boolean(syncProgress)}
                    onClick={() => fileUploadRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8E0DE] bg-[#F6F7F6] px-2.5 py-1.5 text-xs font-medium text-[#142F2E] hover:bg-[#ECEFED] disabled:opacity-50 cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5 text-[#143A39]" />
                    <span>{isFa ? 'آپلود فایل' : 'Upload File'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={loadingFiles}
                    onClick={() => void refreshDriveView(activeFolder?.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#D8E0DE] bg-white px-2.5 py-1.5 text-xs font-medium text-[#455857] hover:bg-[#F6F7F6] cursor-pointer"
                    title={isFa ? 'بروزرسانی لیست' : 'Refresh'}
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${loadingFiles ? 'animate-spin' : ''}`} />
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleDisconnect()}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E5E9E8] bg-white px-2.5 py-1.5 text-xs font-medium text-[#617372] hover:text-[#9E3F33] cursor-pointer"
                    title={isFa ? 'خروج' : 'Sign out'}
                  >
                    <LogOut className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Progress / Notice */}
              {syncProgress ? (
                <div className="rounded-lg border border-[#143A39]/25 bg-[#143A39]/6 px-3 py-2 text-xs text-[#133432]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 font-medium truncate">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#143A39]" />
                      <span>
                        {isFa ? 'در حال ذخیره در Drive:' : 'Uploading to Drive:'} {syncProgress.currentFile}
                      </span>
                    </span>
                    <span className="font-mono ltr-nums shrink-0">
                      {syncProgress.done + 1} / {syncProgress.total}
                    </span>
                  </div>
                </div>
              ) : null}

              {statusMessage ? (
                <div className="rounded-lg border border-[#2E7D5B]/30 bg-[#2E7D5B]/10 px-3 py-2 text-xs font-medium text-[#1E5C42]">
                  {statusMessage}
                </div>
              ) : null}

              {apiError ? (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-[#9E3F33]/35 bg-[#9E3F33]/10 px-3 py-2 text-xs text-[#9E3F33]">
                  <span>{apiError}</span>
                  <button
                    type="button"
                    onClick={() => void refreshDriveView(activeFolder?.id)}
                    className="font-semibold underline cursor-pointer shrink-0"
                  >
                    {isFa ? 'تلاش مجدد' : 'Retry'}
                  </button>
                </div>
              ) : null}

              {/* Folder Breadcrumb */}
              {rootFolder ? (
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#617372]">
                  <button
                    type="button"
                    onClick={() => {
                      setFolderStack([]);
                      void refreshDriveView(rootFolder.id);
                    }}
                    className={`font-semibold hover:text-[#143A39] cursor-pointer ${
                      folderStack.length === 0 ? 'text-[#133432]' : ''
                    }`}
                  >
                    {rootFolder.name}
                  </button>
                  {folderStack.map((folder, idx) => (
                    <span key={folder.id} className="inline-flex items-center gap-1.5">
                      <span>/</span>
                      <button
                        type="button"
                        onClick={() => {
                          const next = folderStack.slice(0, idx + 1);
                          setFolderStack(next);
                          void refreshDriveView(folder.id);
                        }}
                        className={`font-semibold hover:text-[#143A39] cursor-pointer ${
                          idx === folderStack.length - 1 ? 'text-[#133432]' : ''
                        }`}
                      >
                        {folder.name}
                      </button>
                    </span>
                  ))}
                </div>
              ) : null}
            </div>

            {/* Live Drive File List */}
            <div className="min-h-0 flex-1 overflow-y-auto field-scroll p-4">
              {loadingFiles ? (
                <div className="space-y-2.5">
                  {[1, 2, 3, 4].map((skeleton) => (
                    <div
                      key={skeleton}
                      className="h-14 w-full animate-pulse rounded-xl border border-[#E5E9E8] bg-white"
                    />
                  ))}
                </div>
              ) : !rootFolder ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#CBD5D3] bg-white p-8 text-center">
                  <FolderPlus className="h-10 w-10 text-[#143A39]" />
                  <h4 className="mt-3 text-sm font-bold text-[#142F2E]">
                    {isFa
                      ? `پوشه «${APP_DRIVE_ROOT_FOLDER}» هنوز ساخته نشده است`
                      : `Folder "${APP_DRIVE_ROOT_FOLDER}" has not been created yet`}
                  </h4>
                  <p className="mt-1 max-w-md text-xs text-[#617372]">
                    {isFa
                      ? 'روی دکمه «انتقال همه موارد به Google Drive» کلیک کنید تا پوشه ساخته شده و تمام یادداشت‌ها، عکس‌ها، مسیرها، گزارش‌ها و کتاب در آن ذخیره شوند.'
                      : 'Click "Save All App Data to Drive" above to create the folder and store all notes, photos, tracks, reports, and library data inside it.'}
                  </p>
                </div>
              ) : files.length === 0 ? (
                <div className="rounded-2xl border border-[#E5E9E8] bg-white p-8 text-center text-xs text-[#617372]">
                  {isFa ? 'این پوشه در Google Drive خالی است.' : 'This Google Drive folder is currently empty.'}
                </div>
              ) : (
                <div className="space-y-2">
                  {folderStack.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => {
                        const next = folderStack.slice(0, -1);
                        setFolderStack(next);
                        const parentId = next[next.length - 1]?.id ?? rootFolder.id;
                        void refreshDriveView(parentId);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E9E8] bg-white px-2.5 py-1.5 text-xs font-medium text-[#143A39] hover:bg-[#FAFBFB] cursor-pointer"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span>{isFa ? 'بازگشت به پوشه قبلی' : 'Back'}</span>
                    </button>
                  ) : null}

                  {files.map((item) => {
                    const isFolder = item.mimeType === 'application/vnd.google-apps.folder';
                    const isImage = item.mimeType.startsWith('image/');
                    const isCodeOrJson =
                      item.mimeType.includes('json') || item.name.endsWith('.geojson');

                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-[#E5E9E8] bg-white px-3.5 py-2.5 hover:border-[#143A39]/30 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => void handleOpenItem(item)}
                          className="flex min-w-0 flex-1 items-center gap-3 text-start cursor-pointer"
                        >
                          <span
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                              isFolder
                                ? 'bg-[#C89B3C]/18 text-[#9E741E]'
                                : isImage
                                  ? 'bg-[#0284C7]/12 text-[#0284C7]'
                                  : isCodeOrJson
                                    ? 'bg-[#143A39]/10 text-[#143A39]'
                                    : 'bg-[#F2F5F4] text-[#455857]'
                            }`}
                          >
                            {isFolder ? (
                              <Folder className="h-4.5 w-4.5" />
                            ) : isImage ? (
                              <ImageIcon className="h-4.5 w-4.5" />
                            ) : isCodeOrJson ? (
                              <FileCode2 className="h-4.5 w-4.5" />
                            ) : (
                              <FileText className="h-4.5 w-4.5" />
                            )}
                          </span>

                          <div className="min-w-0">
                            <div className="truncate text-xs font-semibold text-[#142F2E]">
                              {item.name}
                            </div>
                            <div className="mt-0.5 flex items-center gap-2 text-[10.5px] text-[#617372]">
                              <span>{isFolder ? (isFa ? 'پوشه' : 'Folder') : formatBytes(item.size) || item.mimeType}</span>
                              {item.modifiedTime ? (
                                <span className="font-mono ltr-nums">
                                  · {new Date(item.modifiedTime).toLocaleDateString()}
                                </span>
                              ) : null}
                            </div>
                          </div>
                        </button>

                        <div className="flex items-center gap-1 shrink-0">
                          {item.webViewLink ? (
                            <a
                              href={item.webViewLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="rounded-lg p-1.5 text-[#617372] hover:bg-[#F3F5F4] hover:text-[#143A39]"
                              title={isFa ? 'باز کردن در Drive' : 'Open in Drive'}
                            >
                              <ExternalLink className="h-4 w-4" />
                            </a>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => handleRequestDeleteFile(item)}
                            className="rounded-lg p-1.5 text-[#809190] hover:bg-[#9E3F33]/10 hover:text-[#9E3F33] cursor-pointer"
                            title={isFa ? 'حذف از Drive' : 'Delete from Drive'}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* File Text Preview Drawer */}
        {previewFile ? (
          <div className="absolute inset-0 z-20 flex flex-col bg-white">
            <div className="flex shrink-0 items-center justify-between border-b border-[#E5E9E8] bg-[#133432] px-4 py-2.5 text-white">
              <span className="truncate text-xs font-bold">{previewFile.name}</span>
              <button
                type="button"
                onClick={() => setPreviewFile(null)}
                className="rounded-lg p-1 text-[#CFE1DF] hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <pre className="min-h-0 flex-1 overflow-auto p-4 font-mono text-xs leading-relaxed text-[#142F2E] whitespace-pre-wrap break-words bg-[#F6F7F6]">
              {previewFile.content}
            </pre>
          </div>
        ) : null}

        {/* Explicit User Confirmation Modal for All Mutating/Destructive Drive Operations */}
        {pendingConfirm ? (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0B1E1D]/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md rounded-2xl border border-[#D8E0DE] bg-white p-5 shadow-2xl">
              <div className="flex items-start gap-3">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    pendingConfirm.destructive
                      ? 'bg-[#9E3F33]/12 text-[#9E3F33]'
                      : 'bg-[#C89B3C]/20 text-[#9E741E]'
                  }`}
                >
                  <AlertTriangle className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-[#142F2E]">{pendingConfirm.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#455857]">
                    {pendingConfirm.description}
                  </p>
                </div>
              </div>

              <ul className="mt-3 max-h-40 overflow-y-auto space-y-1 rounded-xl border border-[#E5E9E8] bg-[#FAFBFB] p-3 text-[11.5px] text-[#142F2E]">
                {pendingConfirm.itemsSummary.map((line, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <span className="text-[#C89B3C] font-bold">•</span>
                    <span>{line}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-4 flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={confirmBusy}
                  onClick={() => setPendingConfirm(null)}
                  className="rounded-lg border border-[#D8E0DE] bg-white px-3.5 py-1.5 text-xs font-medium text-[#455857] hover:bg-[#F6F7F6] cursor-pointer"
                >
                  {isFa ? 'انصراف' : 'Cancel'}
                </button>
                <button
                  type="button"
                  disabled={confirmBusy}
                  onClick={async () => {
                    setConfirmBusy(true);
                    const action = pendingConfirm.onConfirm;
                    setPendingConfirm(null);
                    try {
                      await action();
                    } finally {
                      setConfirmBusy(false);
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                    pendingConfirm.destructive
                      ? 'bg-[#9E3F33] text-white hover:bg-[#843328]'
                      : 'bg-[#133432] text-white hover:bg-[#1B4543]'
                  }`}
                >
                  {confirmBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                  <span>{pendingConfirm.confirmLabel}</span>
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
