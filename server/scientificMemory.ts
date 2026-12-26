import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import JSZip from 'jszip';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const APP_ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.resolve(APP_ROOT, 'data');
const DB_PATH = path.resolve(DATA_DIR, 'index.sqlite3');
const BUILTIN_ASSETS_DIR = path.resolve(APP_ROOT, 'public', 'assets', 'aistudio');

const BUILTIN_PAPERS: { filename: string; relPath: string; title: string }[] = [
  {
    filename: 'of02-110__1__4786a708.pdf',
    relPath: 'built-in/USGS_OFR_02-110_Afghanistan_Minerals.pdf',
    title: 'USGS OFR 02-110 — Mines & Mineral Occurrences of Afghanistan',
  },
  {
    filename: '03A__2__0b10ce1a.pdf',
    relPath: 'built-in/USGS_03A_Badakhshan_Gold_AOI.pdf',
    title: 'USGS Ch. 3A — Badakhshan Gold Area of Interest (AOI)',
  },
  {
    filename: '2025ES000998_c3b575ef.pdf',
    relPath: 'built-in/Badakhshan_Rare_Metal_Pegmatites_2025ES000998.pdf',
    title: 'Badakhshan Rare-Metal Pegmatite Belt (2025ES000998)',
  },
];

const SUPPORTED_DOC_EXTENSIONS = new Set(['.pdf', '.json', '.txt', '.csv', '.md', '.zip']);
const SQLITE_MAGIC = Buffer.from('SQLite format 3\0', 'utf8');

export interface LibraryStatusSummaryRow {
  status: string;
  count: number;
}

export interface LibrarySourceRow {
  book_id: string;
  path: string;
  status: string;
  detail: string;
  page_count: number;
}

export interface LibraryStatusResponse {
  summary: LibraryStatusSummaryRow[];
  sources: LibrarySourceRow[];
  list_limit: number;
  total_pages: number;
  is_indexing: boolean;
}

export interface LibrarySearchHit {
  book_id: string;
  title: string;
  page: string;
  excerpt: string;
}

export interface LibraryPageResponse {
  book_id: string;
  title: string;
  page: string;
  body: string;
  truncated: boolean;
  total_pages: number;
  available_pages: string[];
}

export function normalizeScientificText(input: unknown): string {
  return String(input ?? '')
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\u200c/g, ' ');
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function openLibraryDb(): DatabaseSync {
  ensureDataDir();
  const db = new DatabaseSync(DB_PATH, { timeout: 15000 });
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS sources(
      id TEXT PRIMARY KEY,
      path TEXT UNIQUE,
      mtime INT,
      size INT,
      status TEXT,
      detail TEXT
    );
    CREATE VIRTUAL TABLE IF NOT EXISTS pages USING fts5(
      book_id UNINDEXED,
      title,
      page UNINDEXED,
      body,
      tokenize='unicode61'
    );
  `);
  return db;
}

let dbSingleton: DatabaseSync | null = null;
function getDb(): DatabaseSync {
  if (!dbSingleton) {
    dbSingleton = openLibraryDb();
  }
  return dbSingleton;
}

function computeSourceKey(relPath: string): string {
  return crypto.createHash('sha256').update(relPath, 'utf8').digest('hex').slice(0, 20);
}

let pdfjsModulePromise: Promise<typeof import('pdfjs-dist/legacy/build/pdf.mjs')> | null = null;
async function getPdfJs() {
  if (!pdfjsModulePromise) {
    pdfjsModulePromise = import('pdfjs-dist/legacy/build/pdf.mjs');
  }
  return pdfjsModulePromise;
}

async function extractRecordsFromBuffer(
  filename: string,
  ext: string,
  buffer: Buffer
): Promise<{
  records: { page: string; body: string }[];
  blankCount: number;
  statusOverride?: 'partial' | 'excluded';
  detailNote?: string;
}> {
  const records: { page: string; body: string }[] = [];
  let blankCount = 0;

  if (ext === '.pdf') {
    const pdfjs = await getPdfJs();
    const doc = await pdfjs.getDocument({
      data: new Uint8Array(buffer),
      verbosity: 0,
      useWorkerFetch: false,
    }).promise;
    try {
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i);
        const content = await page.getTextContent();
        const text = content.items
          .map((item) => ('str' in item ? item.str : ''))
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim();
        if (!text) {
          blankCount++;
          continue;
        }
        records.push({ page: String(i), body: text });
      }
    } finally {
      await doc.cleanup();
    }
    return { records, blankCount };
  }

  if (ext === '.json') {
    const raw = buffer.toString('utf8').replace(/^\uFEFF/, '');
    const parsed = JSON.parse(raw) as unknown;
    if (
      parsed &&
      typeof parsed === 'object' &&
      !Array.isArray(parsed) &&
      Array.isArray((parsed as { pages?: unknown }).pages)
    ) {
      const pagesArr = (parsed as { pages: unknown[] }).pages;
      pagesArr.forEach((entry, idx) => {
        if (entry && typeof entry === 'object') {
          const rec = entry as {
            page_number?: unknown;
            pdf_page?: unknown;
            text?: unknown;
            content?: unknown;
          };
          const pageNo = String(rec.page_number ?? rec.pdf_page ?? idx + 1);
          const body = String(rec.text ?? rec.content ?? '').trim();
          if (!body) blankCount++;
          else records.push({ page: pageNo, body });
        } else {
          const body = String(entry ?? '').trim();
          if (!body) blankCount++;
          else records.push({ page: String(idx + 1), body });
        }
      });
    } else {
      const serialized = JSON.stringify(parsed);
      if (!serialized.trim()) blankCount++;
      else records.push({ page: '1', body: serialized });
    }
    return { records, blankCount, statusOverride: 'partial' };
  }

  if (ext === '.zip') {
    const lowerName = filename.toLowerCase();
    if (!lowerName.startsWith('xy_raw') && !lowerName.startsWith('microprobe_data')) {
      throw new Error(
        'Non-reference ZIP excluded; extract scientific documents into a dedicated folder manually'
      );
    }
    const zip = await JSZip.loadAsync(buffer);
    const names = Object.keys(zip.files).slice(0, 500);
    let idx = 0;
    for (const memberName of names) {
      const entry = zip.files[memberName];
      if (!entry || entry.dir) continue;
      idx++;
      const label = memberName.split('__');
      let body = `Archive member: ${memberName}\nMineral: ${label[0] ?? ''}\nSample: ${label[1] ?? ''}\n`;
      if (lowerName.startsWith('xy_raw') && memberName.toLowerCase().endsWith('.txt')) {
        const text = await entry.async('string');
        const headerLines = text
          .split(/\r?\n/)
          .slice(0, 30)
          .filter((line) => line.startsWith('##'));
        if (headerLines.length > 0) {
          body += headerLines.join('\n').slice(0, 12000);
        }
      }
      records.push({ page: String(idx), body });
    }
    return {
      records,
      blankCount,
      statusOverride: 'partial',
      detailNote: 'ZIP indexes archive members and XRD headers only',
    };
  }

  if (ext === '.txt' || ext === '.csv' || ext === '.md') {
    const text = buffer.toString('utf8').replace(/^\uFEFF/, '').trim();
    if (!text) {
      blankCount++;
    } else {
      // Split large plain-text documents into 12,000-char readable segments
      const chunkSize = 12000;
      if (text.length <= chunkSize) {
        records.push({ page: '1', body: text });
      } else {
        for (let offset = 0, p = 1; offset < text.length; offset += chunkSize, p++) {
          records.push({ page: String(p), body: text.slice(offset, offset + chunkSize) });
        }
      }
    }
    return { records, blankCount };
  }

  throw new Error('unsupported');
}

function writeSourceAndRecords(params: {
  key: string;
  relPath: string;
  title: string;
  mtime: number;
  size: number;
  records: { page: string; body: string }[];
  blankCount: number;
  statusOverride?: 'partial' | 'excluded';
  errorMessage?: string;
}): { status: string; detail: string; pageCount: number } {
  const db = getDb();
  const delPages = db.prepare('DELETE FROM pages WHERE book_id = ?');
  const insPage = db.prepare('INSERT INTO pages(book_id, title, page, body) VALUES (?, ?, ?, ?)');
  const upsertSource = db.prepare(
    'INSERT OR REPLACE INTO sources(id, path, mtime, size, status, detail) VALUES (?, ?, ?, ?, ?, ?)'
  );

  db.exec('BEGIN IMMEDIATE');
  try {
    delPages.run(params.key);
    if (params.errorMessage) {
      const detail = params.errorMessage.slice(0, 500);
      upsertSource.run(params.key, params.relPath, params.mtime, params.size, 'excluded', detail);
      db.exec('COMMIT');
      return { status: 'excluded', detail, pageCount: 0 };
    }

    let inserted = 0;
    for (const rec of params.records) {
      const normBody = normalizeScientificText(rec.body).trim();
      if (!normBody) continue;
      insPage.run(params.key, params.title, rec.page, normBody);
      inserted++;
    }

    const status =
      params.statusOverride === 'partial' || params.blankCount > 0 || inserted === 0
        ? 'partial'
        : 'indexed';
    const detail = `${inserted} searchable records; ${params.blankCount} blank; ZIP indexes archive members and XRD headers only; JSON OCR requires review`;
    upsertSource.run(params.key, params.relPath, params.mtime, params.size, status, detail);
    db.exec('COMMIT');
    return { status, detail, pageCount: inserted };
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

let isIndexingBuiltIn = false;

export async function indexBuiltInLibrary(force = false): Promise<void> {
  if (isIndexingBuiltIn) return;
  isIndexingBuiltIn = true;
  try {
    const db = getDb();
    const checkPrev = db.prepare('SELECT mtime, size, status FROM sources WHERE id = ?');

    for (const item of BUILTIN_PAPERS) {
      const resolved = path.resolve(BUILTIN_ASSETS_DIR, item.filename);
      if (!resolved.startsWith(BUILTIN_ASSETS_DIR + path.sep) || !fs.existsSync(resolved)) {
        continue;
      }
      const stat = fs.statSync(resolved);
      if (!stat.isFile()) continue;

      const key = computeSourceKey(item.relPath);
      const mtimeInt = Math.trunc(stat.mtimeMs);
      const prev = checkPrev.get(key) as
        | { mtime: number; size: number; status: string }
        | undefined;
      if (
        !force &&
        prev &&
        prev.mtime === mtimeInt &&
        prev.size === stat.size &&
        (prev.status === 'indexed' || prev.status === 'partial' || prev.status === 'excluded')
      ) {
        continue;
      }

      try {
        const buffer = fs.readFileSync(resolved);
        const extracted = await extractRecordsFromBuffer(item.filename, '.pdf', buffer);
        writeSourceAndRecords({
          key,
          relPath: item.relPath,
          title: item.title,
          mtime: mtimeInt,
          size: stat.size,
          records: extracted.records,
          blankCount: extracted.blankCount,
          statusOverride: extracted.statusOverride,
        });
      } catch (err) {
        writeSourceAndRecords({
          key,
          relPath: item.relPath,
          title: item.title,
          mtime: mtimeInt,
          size: stat.size,
          records: [],
          blankCount: 0,
          errorMessage: err instanceof Error ? err.message : 'Failed to index built-in PDF',
        });
      }
    }
  } finally {
    isIndexingBuiltIn = false;
  }
}

export function sanitizeUploadedRelPath(rawPath: string): string | null {
  const normalized = rawPath.replace(/\\/g, '/').replace(/^\/+/, '').trim();
  if (!normalized || normalized.length > 260) return null;
  const segments = normalized.split('/').filter(Boolean);
  if (segments.length === 0) return null;
  if (segments.some((seg) => seg === '.' || seg === '..' || seg.includes('\0'))) return null;
  return segments.join('/');
}

export async function indexUploadedFileBuffer(params: {
  rawPath: string;
  buffer: Buffer;
  lastModifiedMs?: number;
}): Promise<{
  book_id: string;
  path: string;
  status: string;
  detail: string;
  pageCount: number;
}> {
  const cleanRel = sanitizeUploadedRelPath(params.rawPath);
  if (!cleanRel) {
    throw new Error('Invalid relative file path.');
  }

  const filename = path.posix.basename(cleanRel);
  const ext = path.posix.extname(filename).toLowerCase();

  if (ext === '.sqlite' || ext === '.sqlite3' || ext === '.db') {
    return importExternalSqliteDatabase(params.buffer);
  }

  if (!SUPPORTED_DOC_EXTENSIONS.has(ext)) {
    throw new Error(`Unsupported file extension: ${ext || '(none)'}`);
  }

  const relPath = cleanRel.startsWith('built-in/') ? `library/${cleanRel}` : cleanRel;
  const key = computeSourceKey(relPath);
  const mtime = Number.isFinite(params.lastModifiedMs)
    ? Math.trunc(params.lastModifiedMs as number)
    : Date.now();
  const size = params.buffer.length;

  try {
    const extracted = await extractRecordsFromBuffer(filename, ext, params.buffer);
    const res = writeSourceAndRecords({
      key,
      relPath,
      title: filename,
      mtime,
      size,
      records: extracted.records,
      blankCount: extracted.blankCount,
      statusOverride: extracted.statusOverride,
    });
    return {
      book_id: key,
      path: relPath,
      status: res.status,
      detail: res.detail,
      pageCount: res.pageCount,
    };
  } catch (err) {
    const res = writeSourceAndRecords({
      key,
      relPath,
      title: filename,
      mtime,
      size,
      records: [],
      blankCount: 0,
      errorMessage: err instanceof Error ? err.message : 'Indexing failed',
    });
    return {
      book_id: key,
      path: relPath,
      status: res.status,
      detail: res.detail,
      pageCount: 0,
    };
  }
}

function importExternalSqliteDatabase(buffer: Buffer): {
  book_id: string;
  path: string;
  status: string;
  detail: string;
  pageCount: number;
} {
  if (buffer.length < 100 || !buffer.subarray(0, 16).equals(SQLITE_MAGIC)) {
    throw new Error('Invalid SQLite database header.');
  }

  ensureDataDir();
  const tempPath = path.resolve(DATA_DIR, `import-${crypto.randomUUID()}.sqlite3`);
  if (!tempPath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid temporary database path.');
  }

  fs.writeFileSync(tempPath, buffer);
  let externalDb: DatabaseSync | null = null;
  try {
    externalDb = new DatabaseSync(tempPath, { readOnly: true, timeout: 10000 });
    const tables = externalDb
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('sources', 'pages')")
      .all() as { name: string }[];
    const tableSet = new Set(tables.map((t) => t.name));
    if (!tableSet.has('sources') || !tableSet.has('pages')) {
      throw new Error('SQLite database must contain MAIMI sources and pages tables.');
    }

    const extSources = externalDb
      .prepare('SELECT id, path, mtime, size, status, detail FROM sources')
      .all() as {
      id: string;
      path: string;
      mtime: number;
      size: number;
      status: string;
      detail: string;
    }[];
    const extPages = externalDb
      .prepare('SELECT book_id, title, page, body FROM pages')
      .all() as {
      book_id: string;
      title: string;
      page: string;
      body: string;
    }[];

    const db = getDb();
    const upsertSource = db.prepare(
      'INSERT OR REPLACE INTO sources(id, path, mtime, size, status, detail) VALUES (?, ?, ?, ?, ?, ?)'
    );
    const delPages = db.prepare('DELETE FROM pages WHERE book_id = ?');
    const insPage = db.prepare('INSERT INTO pages(book_id, title, page, body) VALUES (?, ?, ?, ?)');

    db.exec('BEGIN IMMEDIATE');
    try {
      for (const src of extSources) {
        upsertSource.run(src.id, src.path, src.mtime, src.size, src.status, src.detail);
        delPages.run(src.id);
      }
      let importedPages = 0;
      for (const pg of extPages) {
        insPage.run(pg.book_id, pg.title, String(pg.page), normalizeScientificText(pg.body));
        importedPages++;
      }
      db.exec('COMMIT');
      return {
        book_id: 'sqlite-import',
        path: 'index.sqlite3',
        status: 'indexed',
        detail: `Imported ${extSources.length} sources and ${importedPages} pages`,
        pageCount: importedPages,
      };
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  } finally {
    try {
      externalDb?.close();
    } catch {
      // Ignore close error
    }
    try {
      if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
    } catch {
      // Ignore cleanup error
    }
  }
}

export function getLibraryStatus(): LibraryStatusResponse {
  const db = getDb();
  const summary = db
    .prepare('SELECT status, count(*) AS count FROM sources GROUP BY status')
    .all() as unknown as LibraryStatusSummaryRow[];

  const sources = db
    .prepare(
      `SELECT
         s.id AS book_id,
         s.path AS path,
         s.status AS status,
         s.detail AS detail,
         (SELECT count(*) FROM pages p WHERE p.book_id = s.id) AS page_count
       FROM sources s
       ORDER BY s.path
       LIMIT 250`
    )
    .all() as unknown as LibrarySourceRow[];

  const totalRow = db.prepare('SELECT count(*) AS total FROM pages').get() as
    | { total: number }
    | undefined;

  return {
    summary,
    sources,
    list_limit: 250,
    total_pages: Number(totalRow?.total ?? 0),
    is_indexing: isIndexingBuiltIn,
  };
}

export function searchLibraryBooks(query: string, limit = 10): LibrarySearchHit[] {
  const normalized = normalizeScientificText(query);
  const terms = (normalized.match(/[\p{L}\p{N}]+/gu) ?? []).slice(0, 20);
  if (terms.length === 0) return [];

  const ftsQuery = terms.map((term) => `"${term.replace(/"/g, '')}"`).join(' OR ');
  const safeLimit = Math.max(1, Math.min(30, Math.trunc(limit) || 10));

  const db = getDb();
  try {
    return db
      .prepare(
        `SELECT
           book_id,
           title,
           page,
           snippet(pages, 3, '[', ']', ' … ', 40) AS excerpt
         FROM pages
         WHERE pages MATCH ?
         ORDER BY bm25(pages)
         LIMIT ?`
      )
      .all(ftsQuery, safeLimit) as unknown as LibrarySearchHit[];
  } catch {
    return [];
  }
}

export function readLibraryPage(bookId: string, page: string | number): LibraryPageResponse | null {
  const db = getDb();
  const row = db
    .prepare('SELECT book_id, title, page, body FROM pages WHERE book_id = ? AND page = ? LIMIT 1')
    .get(bookId, String(page)) as
    | { book_id: string; title: string; page: string; body: string }
    | undefined;

  if (!row) return null;

  const pageRows = db
    .prepare('SELECT page FROM pages WHERE book_id = ? ORDER BY CAST(page AS INTEGER), page LIMIT 400')
    .all(bookId) as { page: string }[];

  const fullBody = String(row.body ?? '');
  return {
    book_id: row.book_id,
    title: row.title,
    page: row.page,
    body: fullBody.slice(0, 16000),
    truncated: fullBody.length > 16000,
    total_pages: pageRows.length,
    available_pages: pageRows.map((p) => p.page),
  };
}

export function deleteLibrarySource(bookId: string): boolean {
  const db = getDb();
  const delPages = db.prepare('DELETE FROM pages WHERE book_id = ?');
  const delSource = db.prepare('DELETE FROM sources WHERE id = ?');

  db.exec('BEGIN IMMEDIATE');
  try {
    delPages.run(bookId);
    const info = delSource.run(bookId);
    db.exec('COMMIT');
    return Number(info.changes ?? 0) > 0;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function exportLibraryDbBuffer(): Buffer | null {
  const db = getDb();
  try {
    db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
  } catch {
    // Ignore checkpoint error and attempt read
  }
  if (!fs.existsSync(DB_PATH)) return null;
  return fs.readFileSync(DB_PATH);
}

