import { getDriveAccessToken } from '../firebase/config';
import type { DiagnosisSession, ExpeditionTrack, LayerVisibility, PoiNote } from '../types/geo';
import {
  FAULT_LINES,
  GEOLOGICAL_UNITS,
  MINERAL_DEPOSITS,
  PEAKS_AND_TOWNS,
  RIVERS,
} from '../data/badakhshanGeo';
import { ATTACHED_PAPERS_DATA } from '../data/attachedPapersData';
import { buildFieldBookMarkdown } from '../utils/bookExport';

const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';

export const APP_DRIVE_ROOT_FOLDER = 'Badakhshan GeoField Archive';

export class DriveAuthError extends Error {
  constructor(message = 'Google Drive session expired or missing. Please sign in again.') {
    super(message);
    this.name = 'DriveAuthError';
  }
}

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
  parents?: string[];
}

export interface DriveBackupItem {
  subfolder: string;
  fileName: string;
  mimeType: string;
  content: Blob | string;
}

function requireToken(explicitToken?: string | null): string {
  const token = explicitToken ?? getDriveAccessToken();
  if (!token) {
    throw new DriveAuthError();
  }
  return token;
}

async function driveFetch(
  url: string,
  init: RequestInit,
  explicitToken?: string | null
): Promise<Response> {
  const token = requireToken(explicitToken);
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);

  const res = await fetch(url, { ...init, headers });
  if (res.status === 401) {
    throw new DriveAuthError();
  }
  if (!res.ok) {
    let msg = `Google Drive API error (${res.status})`;
    try {
      const errJson = (await res.json()) as { error?: { message?: string } };
      if (errJson.error?.message) msg = errJson.error.message;
    } catch {
      // Ignore parse error
    }
    throw new Error(msg);
  }
  return res;
}

export async function findDriveFolder(
  name: string,
  parentId?: string,
  token?: string | null
): Promise<DriveFileItem | null> {
  const escapedName = name.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const parentClause = parentId ? ` and '${parentId}' in parents` : '';
  const q = `name = '${escapedName}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false${parentClause}`;
  const params = new URLSearchParams({
    q,
    fields: 'files(id,name,mimeType,modifiedTime,webViewLink,parents)',
    spaces: 'drive',
    pageSize: '5',
  });
  const res = await driveFetch(`${DRIVE_API}/files?${params.toString()}`, { method: 'GET' }, token);
  const data = (await res.json()) as { files?: DriveFileItem[] };
  return data.files?.[0] ?? null;
}

export async function createDriveFolder(
  name: string,
  parentId?: string,
  token?: string | null
): Promise<DriveFileItem> {
  const body: Record<string, unknown> = {
    name,
    mimeType: 'application/vnd.google-apps.folder',
  };
  if (parentId) {
    body.parents = [parentId];
  }
  const res = await driveFetch(
    `${DRIVE_API}/files?fields=id,name,mimeType,modifiedTime,webViewLink,parents`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    },
    token
  );
  return (await res.json()) as DriveFileItem;
}

export async function findOrCreateDriveFolder(
  name: string,
  parentId?: string,
  token?: string | null
): Promise<DriveFileItem> {
  const existing = await findDriveFolder(name, parentId, token);
  if (existing) return existing;
  return createDriveFolder(name, parentId, token);
}

export async function listDriveFolderFiles(
  folderId: string,
  token?: string | null
): Promise<DriveFileItem[]> {
  const q = `'${folderId}' in parents and trashed = false`;
  const params = new URLSearchParams({
    q,
    fields: 'files(id,name,mimeType,size,modifiedTime,webViewLink,parents)',
    orderBy: 'folder,modifiedTime desc',
    pageSize: '100',
  });
  const res = await driveFetch(`${DRIVE_API}/files?${params.toString()}`, { method: 'GET' }, token);
  const data = (await res.json()) as { files?: DriveFileItem[] };
  return data.files ?? [];
}

export async function findFileInFolder(
  name: string,
  folderId: string,
  token?: string | null
): Promise<DriveFileItem | null> {
  const escapedName = name.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const q = `name = '${escapedName}' and '${folderId}' in parents and mimeType != 'application/vnd.google-apps.folder' and trashed = false`;
  const params = new URLSearchParams({
    q,
    fields: 'files(id,name,mimeType,size,modifiedTime,webViewLink)',
    pageSize: '5',
  });
  const res = await driveFetch(`${DRIVE_API}/files?${params.toString()}`, { method: 'GET' }, token);
  const data = (await res.json()) as { files?: DriveFileItem[] };
  return data.files?.[0] ?? null;
}

export async function upsertDriveFile(params: {
  name: string;
  mimeType: string;
  content: Blob | string;
  folderId: string;
  existingFileId?: string;
  token?: string | null;
}): Promise<DriveFileItem> {
  const { name, mimeType, content, folderId, existingFileId, token } = params;
  const contentBlob =
    content instanceof Blob ? content : new Blob([content], { type: mimeType });

  const metadata = existingFileId
    ? { name, mimeType }
    : { name, mimeType, parents: [folderId] };

  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json; charset=UTF-8' })
  );
  form.append('file', contentBlob);

  const url = existingFileId
    ? `${DRIVE_UPLOAD_API}/files/${encodeURIComponent(existingFileId)}?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink,parents`
    : `${DRIVE_UPLOAD_API}/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink,parents`;

  const res = await driveFetch(
    url,
    {
      method: existingFileId ? 'PATCH' : 'POST',
      body: form,
    },
    token
  );
  return (await res.json()) as DriveFileItem;
}

export async function deleteDriveFile(fileId: string, token?: string | null): Promise<void> {
  await driveFetch(
    `${DRIVE_API}/files/${encodeURIComponent(fileId)}`,
    { method: 'DELETE' },
    token
  );
}

export async function downloadDriveFileText(fileId: string, token?: string | null): Promise<string> {
  const res = await driveFetch(
    `${DRIVE_API}/files/${encodeURIComponent(fileId)}?alt=media`,
    { method: 'GET' },
    token
  );
  return res.text();
}

function dataUrlToBlob(dataUrl: string): Blob | null {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  const mime = match[1];
  const binStr = atob(match[2]);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) {
    bytes[i] = binStr.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

function safeFileName(raw: string, fallback: string): string {
  const cleaned = raw
    .replace(/[^a-zA-Z0-9\u0600-\u06FF _.-]+/g, '_')
    .replace(/\s+/g, '_')
    .slice(0, 60)
    .replace(/^_+|_+$/g, '');
  return cleaned || fallback;
}

export async function buildFullArchiveItems(params: {
  pois: PoiNote[];
  tracks: ExpeditionTrack[];
  diagnoses: DiagnosisSession[];
  layers: LayerVisibility;
}): Promise<DriveBackupItem[]> {
  const { pois, tracks, diagnoses, layers } = params;
  const items: DriveBackupItem[] = [];

  // 1. Complete JSON Snapshot (all app state + geological reference data)
  const snapshot = {
    exportedAtIso: new Date().toISOString(),
    app: 'Badakhshan GeoField',
    counts: {
      pois: pois.length,
      tracks: tracks.length,
      diagnoses: diagnoses.length,
      geologicalUnits: GEOLOGICAL_UNITS.length,
      faultLines: FAULT_LINES.length,
      mineralDeposits: MINERAL_DEPOSITS.length,
      usgsRecords: ATTACHED_PAPERS_DATA.en.ch10.catalogRecords.length,
    },
    layers,
    pois,
    tracks,
    diagnoses,
    geologicalAtlas: {
      units: GEOLOGICAL_UNITS,
      faults: FAULT_LINES,
      deposits: MINERAL_DEPOSITS,
      peaksAndTowns: PEAKS_AND_TOWNS,
      rivers: RIVERS,
      usgsCatalog: ATTACHED_PAPERS_DATA.en.ch10.catalogRecords,
    },
  };
  items.push({
    subfolder: '',
    fileName: 'badakhshan-geofield-complete-backup.json',
    mimeType: 'application/json',
    content: JSON.stringify(snapshot, null, 2),
  });

  // 2. Field Notes (GeoJSON + CSV + Photos)
  const notesGeoJson = {
    type: 'FeatureCollection',
    features: pois.map((n) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [n.longitude, n.latitude, n.elevationM] },
      properties: {
        id: n.id,
        title: n.title,
        category: n.category,
        rockType: n.rockType,
        iugsClass: n.iugsClass ?? null,
        iugsRockName: n.iugsRockName ?? null,
        strikeDeg: n.strikeDeg,
        dipDeg: n.dipDeg,
        district: n.district,
        notes: n.notes,
        updatedAtIso: new Date(n.updatedAtMs).toISOString(),
      },
    })),
  };
  items.push({
    subfolder: '01 Field Notes & Photos',
    fileName: 'field-notes.geojson',
    mimeType: 'application/geo+json',
    content: JSON.stringify(notesGeoJson, null, 2),
  });

  const csvRows = [
    ['id', 'title', 'category', 'lat', 'lon', 'elev_m', 'rock_type', 'iugs_name', 'strike', 'dip', 'district', 'notes'].join(','),
    ...pois.map((n) =>
      [
        n.id,
        n.title,
        n.category,
        n.latitude,
        n.longitude,
        n.elevationM,
        n.rockType,
        n.iugsRockName ?? '',
        n.strikeDeg ?? '',
        n.dipDeg ?? '',
        n.district,
        n.notes,
      ]
        .map((val) => `"${String(val).replace(/"/g, '""')}"`)
        .join(',')
    ),
  ].join('\n');
  items.push({
    subfolder: '01 Field Notes & Photos',
    fileName: 'field-notes.csv',
    mimeType: 'text/csv',
    content: '\uFEFF' + csvRows,
  });

  for (const note of pois) {
    if (note.photoDataUrl) {
      const blob = dataUrlToBlob(note.photoDataUrl);
      if (blob) {
        const ext = blob.type.includes('png') ? 'png' : 'jpg';
        items.push({
          subfolder: '01 Field Notes & Photos',
          fileName: `photo_${safeFileName(note.title, note.id)}.${ext}`,
          mimeType: blob.type,
          content: blob,
        });
      }
    }
  }

  // 3. GPS Expedition Tracks (GeoJSON)
  const tracksGeoJson = {
    type: 'FeatureCollection',
    features: tracks.map((t) => ({
      type: 'Feature',
      geometry: {
        type: 'LineString',
        coordinates: t.points.map((p) => [p.lon, p.lat, p.elev]),
      },
      properties: {
        id: t.id,
        name: t.name,
        distanceKm: t.distanceKm,
        elevationGainM: t.elevationGainM,
        elevationLossM: t.elevationLossM,
        durationSec: t.durationSec,
        createdAtIso: new Date(t.createdAtMs).toISOString(),
        updatedAtIso: new Date(t.updatedAtMs).toISOString(),
      },
    })),
  };
  items.push({
    subfolder: '02 GPS Expedition Tracks',
    fileName: 'expedition-tracks.geojson',
    mimeType: 'application/geo+json',
    content: JSON.stringify(tracksGeoJson, null, 2),
  });

  // 4. Diagnosis Lab Sessions (JSON + Markdown + Specimen Photos)
  const diagMd = diagnoses
    .map((s) => {
      const header = `## ${s.title} (${s.subject})\n- Date: ${new Date(s.updatedAtMs).toISOString()}\n- District: ${s.district || 'Badakhshan'}\n- Diagnosis: ${s.primaryName || s.primaryNameEn || 'Pending'} (${s.confidencePct}%)\n`;
      const transcript = s.messages
        .map((m) => `**${m.role === 'user' ? 'Geologist' : 'Diagnosis Lab'}**: ${m.text}`)
        .join('\n\n');
      return `${header}\n${transcript}`;
    })
    .join('\n\n---\n\n');
  items.push({
    subfolder: '03 Diagnosis Lab Reports',
    fileName: 'diagnosis-lab-reports.md',
    mimeType: 'text/markdown',
    content: diagMd || '# Diagnosis Lab Reports\n\nNo recorded diagnosis sessions yet.\n',
  });
  items.push({
    subfolder: '03 Diagnosis Lab Reports',
    fileName: 'diagnosis-lab-sessions.json',
    mimeType: 'application/json',
    content: JSON.stringify(diagnoses, null, 2),
  });
  for (const s of diagnoses) {
    let photoIdx = 0;
    for (const msg of s.messages) {
      for (const dataUrl of msg.photoDataUrls ?? []) {
        const blob = dataUrlToBlob(dataUrl);
        if (blob) {
          photoIdx++;
          const ext = blob.type.includes('png') ? 'png' : 'jpg';
          items.push({
            subfolder: '03 Diagnosis Lab Reports',
            fileName: `specimen_${safeFileName(s.title, s.id)}_${photoIdx}.${ext}`,
            mimeType: blob.type,
            content: blob,
          });
        }
      }
    }
  }

  // 5. Bilingual Field Textbook & Geological Atlas
  items.push({
    subfolder: '04 Textbook & Geology Atlas',
    fileName: 'badakhshan-geology-textbook-en.md',
    mimeType: 'text/markdown',
    content: buildFieldBookMarkdown({ locale: 'en', pois, tracks }),
  });
  items.push({
    subfolder: '04 Textbook & Geology Atlas',
    fileName: 'badakhshan-geology-textbook-fa.md',
    mimeType: 'text/markdown',
    content: buildFieldBookMarkdown({ locale: 'fa', pois, tracks }),
  });

  // 6. MAIMI Scientific Memory V2 SQLite database & index status (best-effort from server)
  try {
    const statusRes = await fetch('/api/library/status');
    if (statusRes.ok) {
      const statusJson = await statusRes.text();
      items.push({
        subfolder: '05 Scientific Memory Library',
        fileName: 'library-index-status.json',
        mimeType: 'application/json',
        content: statusJson,
      });
    }
  } catch {
    // Ignore if offline
  }

  try {
    const dbRes = await fetch('/api/library/export');
    if (dbRes.ok) {
      const dbBlob = await dbRes.blob();
      if (dbBlob.size > 0) {
        items.push({
          subfolder: '05 Scientific Memory Library',
          fileName: 'index.sqlite3',
          mimeType: 'application/x-sqlite3',
          content: dbBlob,
        });
      }
    }
  } catch {
    // Ignore if offline
  }

  return items;
}
