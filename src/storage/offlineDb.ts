import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type {
  CachedPackRecord,
  DiagnosisSession,
  ExpeditionTrack,
  PoiNote,
  SyncQueueItem,
} from '../types/geo';
import { SEED_POI_NOTES } from '../data/badakhshanGeo';

interface GeoFieldDB extends DBSchema {
  pois: {
    key: string;
    value: PoiNote;
  };
  tracks: {
    key: string;
    value: ExpeditionTrack;
  };
  syncQueue: {
    key: string;
    value: SyncQueueItem;
  };
  tileCache: {
    key: string; // `${layer}:${z}:${x}:${y}`
    value: {
      key: string;
      layer: string;
      blob: Blob;
      bytes: number;
      savedAtMs: number;
    };
  };
  packs: {
    key: string; // `${sectorId}:${layer}`
    value: CachedPackRecord;
  };
  photos: {
    key: string; // poiId
    value: {
      poiId: string;
      dataUrl: string;
      savedAtMs: number;
    };
  };
  diagnoses: {
    key: string;
    value: DiagnosisSession;
  };
  diagnosisPhotos: {
    key: string; // photoId
    value: {
      photoId: string;
      sessionId: string;
      dataUrl: string;
      savedAtMs: number;
    };
  };
  meta: {
    key: string;
    value: {
      key: string;
      value: string | boolean | number;
    };
  };
}

let dbPromise: Promise<IDBPDatabase<GeoFieldDB>> | null = null;

function isClosingDbError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const name = 'name' in err ? String((err as { name?: unknown }).name) : '';
  const message = 'message' in err ? String((err as { message?: unknown }).message) : '';
  return (
    name === 'InvalidStateError' ||
    /connection is closing|not open|closing/i.test(message)
  );
}

function getDb(): Promise<IDBPDatabase<GeoFieldDB>> {
  if (!dbPromise) {
    const opened = openDB<GeoFieldDB>('badakhshan-geofield-db', 2, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('pois')) {
          db.createObjectStore('pois', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('tracks')) {
          db.createObjectStore('tracks', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('syncQueue')) {
          db.createObjectStore('syncQueue', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('tileCache')) {
          db.createObjectStore('tileCache', { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains('packs')) {
          db.createObjectStore('packs', { keyPath: 'sectorId' });
        }
        if (!db.objectStoreNames.contains('photos')) {
          db.createObjectStore('photos', { keyPath: 'poiId' });
        }
        if (!db.objectStoreNames.contains('diagnoses')) {
          db.createObjectStore('diagnoses', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('diagnosisPhotos')) {
          db.createObjectStore('diagnosisPhotos', { keyPath: 'photoId' });
        }
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta', { keyPath: 'key' });
        }
      },
      blocked() {
        if (dbPromise === opened) dbPromise = null;
      },
      blocking(_currentVersion, _blockedVersion, event) {
        if (dbPromise === opened) dbPromise = null;
        try {
          (event?.target as IDBDatabase | null)?.close();
        } catch {
          // Ignore close errors
        }
      },
      terminated() {
        if (dbPromise === opened) dbPromise = null;
      },
    })
      .then((db) => {
        db.addEventListener('close', () => {
          if (dbPromise === opened) dbPromise = null;
        });
        return db;
      })
      .catch((err) => {
        if (dbPromise === opened) dbPromise = null;
        throw err;
      });
    dbPromise = opened;
  }
  return dbPromise;
}

async function runWithDb<T>(operation: (db: IDBPDatabase<GeoFieldDB>) => Promise<T>): Promise<T> {
  let attemptPromise = getDb();
  let db = await attemptPromise;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return await operation(db);
    } catch (err) {
      if (!isClosingDbError(err) || attempt === 1) {
        throw err;
      }
      if (dbPromise === attemptPromise) {
        dbPromise = null;
      }
      attemptPromise = getDb();
      db = await attemptPromise;
    }
  }
  throw new Error('IndexedDB operation failed after retry.');
}

export async function initializeSeedPoisIfEmpty(): Promise<PoiNote[]> {
  return runWithDb(async (db) => {
    const existing = await db.getAll('pois');
    const seededFlag = await db.get('meta', 'seeded-v1');
    if (existing.length === 0 && !seededFlag) {
      const tx = db.transaction(['pois', 'meta'], 'readwrite');
      for (const note of SEED_POI_NOTES) {
        await tx.objectStore('pois').put(note);
      }
      await tx.objectStore('meta').put({ key: 'seeded-v1', value: true });
      await tx.done;
      return SEED_POI_NOTES;
    }
    // Hydrate photo dataUrls onto notes that have local photos
    const photos = await db.getAll('photos');
    const photoMap = new Map(photos.map((p) => [p.poiId, p.dataUrl]));
    return existing
      .map((n) => ({
        ...n,
        photoDataUrl: photoMap.get(n.id) ?? n.photoDataUrl ?? null,
      }))
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  });
}

export async function getAllPoisLocal(): Promise<PoiNote[]> {
  return runWithDb(async (db) => {
    const notes = await db.getAll('pois');
    const photos = await db.getAll('photos');
    const photoMap = new Map(photos.map((p) => [p.poiId, p.dataUrl]));
    return notes
      .map((n) => ({
        ...n,
        photoDataUrl: photoMap.get(n.id) ?? null,
      }))
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  });
}

export async function putPoiLocal(note: PoiNote): Promise<void> {
  return runWithDb(async (db) => {
    const { photoDataUrl, ...record } = note;
    const tx = db.transaction(['pois', 'photos'], 'readwrite');
    await tx.objectStore('pois').put({
      ...record,
      hasLocalPhoto: Boolean(photoDataUrl),
    });
    if (photoDataUrl) {
      await tx.objectStore('photos').put({
        poiId: note.id,
        dataUrl: photoDataUrl,
        savedAtMs: Date.now(),
      });
    } else if (note.hasLocalPhoto === false) {
      await tx.objectStore('photos').delete(note.id);
    }
    await tx.done;
  });
}

export async function deletePoiLocal(id: string): Promise<void> {
  return runWithDb(async (db) => {
    const tx = db.transaction(['pois', 'photos'], 'readwrite');
    await tx.objectStore('pois').delete(id);
    await tx.objectStore('photos').delete(id);
    await tx.done;
  });
}

export async function getAllTracksLocal(): Promise<ExpeditionTrack[]> {
  return runWithDb(async (db) => {
    const tracks = await db.getAll('tracks');
    return tracks.sort((a, b) => b.createdAtMs - a.createdAtMs);
  });
}

export async function putTrackLocal(track: ExpeditionTrack): Promise<void> {
  return runWithDb(async (db) => {
    await db.put('tracks', track);
  });
}

export async function deleteTrackLocal(id: string): Promise<void> {
  return runWithDb(async (db) => {
    await db.delete('tracks', id);
  });
}

export async function getSyncQueue(): Promise<SyncQueueItem[]> {
  return runWithDb(async (db) => {
    const items = await db.getAll('syncQueue');
    return items.sort((a, b) => a.queuedAtMs - b.queuedAtMs);
  });
}

export async function enqueueSyncItem(item: SyncQueueItem): Promise<void> {
  return runWithDb(async (db) => {
    await db.put('syncQueue', item);
  });
}

export async function removeSyncQueueItem(id: string): Promise<void> {
  return runWithDb(async (db) => {
    await db.delete('syncQueue', id);
  });
}

// Tile Cache operations
export function makeTileKey(layer: string, z: number, x: number, y: number): string {
  return `${layer}:${z}:${x}:${y}`;
}

export async function getCachedTileBlob(
  layer: string,
  z: number,
  x: number,
  y: number
): Promise<Blob | null> {
  try {
    return await runWithDb(async (db) => {
      const record = await db.get('tileCache', makeTileKey(layer, z, x, y));
      return record?.blob ?? null;
    });
  } catch {
    return null;
  }
}

export async function putCachedTileBlob(
  layer: string,
  z: number,
  x: number,
  y: number,
  blob: Blob
): Promise<void> {
  try {
    await runWithDb(async (db) => {
      const key = makeTileKey(layer, z, x, y);
      await db.put('tileCache', {
        key,
        layer,
        blob,
        bytes: blob.size,
        savedAtMs: Date.now(),
      });
    });
  } catch {
    // Ignore quota errors gracefully
  }
}

export async function getTileCacheStats(): Promise<{ tileCount: number; totalBytes: number }> {
  try {
    return await runWithDb(async (db) => {
      const all = await db.getAll('tileCache');
      let totalBytes = 0;
      for (const entry of all) totalBytes += entry.bytes;
      return { tileCount: all.length, totalBytes };
    });
  } catch {
    return { tileCount: 0, totalBytes: 0 };
  }
}

export async function clearTileCache(): Promise<void> {
  return runWithDb(async (db) => {
    const tx = db.transaction(['tileCache', 'packs'], 'readwrite');
    await tx.objectStore('tileCache').clear();
    await tx.objectStore('packs').clear();
    await tx.done;
  });
}

export async function getCachedPacks(): Promise<CachedPackRecord[]> {
  try {
    return await runWithDb(async (db) => db.getAll('packs'));
  } catch {
    return [];
  }
}

export async function putCachedPack(record: CachedPackRecord): Promise<void> {
  return runWithDb(async (db) => {
    await db.put('packs', record);
  });
}

// Interactive Outcrop / Rock / Vein Diagnosis Session memory
export async function getAllDiagnosesLocal(): Promise<DiagnosisSession[]> {
  return runWithDb(async (db) => {
    const [sessions, photos] = await Promise.all([
      db.getAll('diagnoses'),
      db.getAll('diagnosisPhotos'),
    ]);
    const photoMap = new Map(photos.map((p) => [p.photoId, p.dataUrl]));
    return sessions
      .map((s) => ({
        ...s,
        messages: (s.messages ?? []).map((m) => ({
          ...m,
          photoDataUrls: m.photoIds
            ? m.photoIds.map((pid) => photoMap.get(pid)).filter((u): u is string => Boolean(u))
            : m.photoDataUrls,
        })),
      }))
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  });
}

export async function putDiagnosisLocal(session: DiagnosisSession): Promise<void> {
  return runWithDb(async (db) => {
    const tx = db.transaction(['diagnoses', 'diagnosisPhotos'], 'readwrite');
    const photosStore = tx.objectStore('diagnosisPhotos');
    const sanitizedMessages = [];
    for (const m of session.messages) {
      const { photoDataUrls, ...rest } = m;
      const photoIds = m.photoIds ? [...m.photoIds] : [];
      if (photoDataUrls && photoDataUrls.length > 0) {
        for (let i = 0; i < photoDataUrls.length; i++) {
          const pid = photoIds[i] || `${session.id}:${m.id}:${i}`;
          if (!photoIds[i]) photoIds[i] = pid;
          await photosStore.put({
            photoId: pid,
            sessionId: session.id,
            dataUrl: photoDataUrls[i],
            savedAtMs: Date.now(),
          });
        }
      }
      sanitizedMessages.push({
        ...rest,
        photoIds,
      });
    }
    await tx.objectStore('diagnoses').put({
      ...session,
      messages: sanitizedMessages,
    });
    await tx.done;
  });
}

export async function deleteDiagnosisLocal(sessionId: string): Promise<void> {
  return runWithDb(async (db) => {
    const tx = db.transaction(['diagnoses', 'diagnosisPhotos'], 'readwrite');
    await tx.objectStore('diagnoses').delete(sessionId);
    const allPhotos = await tx.objectStore('diagnosisPhotos').getAll();
    for (const p of allPhotos) {
      if (p.sessionId === sessionId) {
        await tx.objectStore('diagnosisPhotos').delete(p.photoId);
      }
    }
    await tx.done;
  });
}
