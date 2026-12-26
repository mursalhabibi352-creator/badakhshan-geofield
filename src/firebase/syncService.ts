import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import { auth, db, googleProvider, setDriveAccessToken } from './config';
import { handleFirestoreError, OperationType } from './errorHandler';
import type { DiagnosisSession, ExpeditionTrack, PoiNote, SyncQueueItem } from '../types/geo';
import {
  deleteDiagnosisLocal,
  deletePoiLocal,
  deleteTrackLocal,
  getAllDiagnosesLocal,
  getAllPoisLocal,
  getAllTracksLocal,
  getSyncQueue,
  putDiagnosisLocal,
  putPoiLocal,
  putTrackLocal,
  removeSyncQueueItem,
} from '../storage/offlineDb';

const POI_COLLECTION = 'poiNotes';
const TRACK_COLLECTION = 'expeditionTracks';
const DIAGNOSIS_COLLECTION = 'diagnosticSessions';

export async function signInWithGoogle() {
  const result = await signInWithPopup(auth, googleProvider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (credential?.accessToken) {
    setDriveAccessToken(credential.accessToken);
  }
  return result;
}

export async function signOutUser() {
  setDriveAccessToken(null);
  return signOut(auth);
}

function downsamplePoints(track: ExpeditionTrack): { lat: number; lon: number; elev: number }[] {
  const maxPts = 120;
  if (track.points.length <= maxPts) {
    return track.points.map((p) => ({
      lat: Math.round(p.lat * 1e6) / 1e6,
      lon: Math.round(p.lon * 1e6) / 1e6,
      elev: Math.round(p.elev),
    }));
  }
  const step = (track.points.length - 1) / (maxPts - 1);
  const out: { lat: number; lon: number; elev: number }[] = [];
  for (let i = 0; i < maxPts; i++) {
    const p = track.points[Math.round(i * step)];
    out.push({
      lat: Math.round(p.lat * 1e6) / 1e6,
      lon: Math.round(p.lon * 1e6) / 1e6,
      elev: Math.round(p.elev),
    });
  }
  return out;
}

export async function pushPoiToCloud(note: PoiNote, uid: string): Promise<void> {
  const docPath = `${POI_COLLECTION}/${note.id}`;
  const ref = doc(db, POI_COLLECTION, note.id);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ownerId: uid,
        title: note.title.slice(0, 120),
        category: note.category,
        latitude: note.latitude,
        longitude: note.longitude,
        elevationM: Math.max(0, Math.min(9000, note.elevationM)),
        rockType: note.rockType.slice(0, 80),
        iugsClass: note.iugsClass ?? null,
        iugsRockName: note.iugsRockName ? note.iugsRockName.slice(0, 80) : null,
        mineralComposition: note.mineralComposition ?? null,
        strikeDeg: note.strikeDeg,
        dipDeg: note.dipDeg,
        notes: note.notes.slice(0, 2000),
        district: note.district.slice(0, 80),
        hasLocalPhoto: Boolean(note.hasLocalPhoto || note.photoDataUrl),
        createdAtMs: note.createdAtMs,
        updatedAtMs: note.updatedAtMs,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        title: note.title.slice(0, 120),
        category: note.category,
        latitude: note.latitude,
        longitude: note.longitude,
        elevationM: Math.max(0, Math.min(9000, note.elevationM)),
        rockType: note.rockType.slice(0, 80),
        iugsClass: note.iugsClass ?? null,
        iugsRockName: note.iugsRockName ? note.iugsRockName.slice(0, 80) : null,
        mineralComposition: note.mineralComposition ?? null,
        strikeDeg: note.strikeDeg,
        dipDeg: note.dipDeg,
        notes: note.notes.slice(0, 2000),
        district: note.district.slice(0, 80),
        hasLocalPhoto: Boolean(note.hasLocalPhoto || note.photoDataUrl),
        updatedAtMs: note.updatedAtMs,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

export async function deletePoiFromCloud(noteId: string): Promise<void> {
  const docPath = `${POI_COLLECTION}/${noteId}`;
  try {
    await deleteDoc(doc(db, POI_COLLECTION, noteId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export async function pushTrackToCloud(track: ExpeditionTrack, uid: string): Promise<void> {
  const docPath = `${TRACK_COLLECTION}/${track.id}`;
  const ref = doc(db, TRACK_COLLECTION, track.id);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ownerId: uid,
        name: track.name.slice(0, 120),
        distanceKm: Math.max(0, Math.min(5000, track.distanceKm)),
        elevationGainM: Math.max(0, Math.min(100000, track.elevationGainM)),
        elevationLossM: Math.max(0, Math.min(100000, track.elevationLossM)),
        maxElevM: Math.max(0, Math.min(9000, track.maxElevM)),
        minElevM: Math.max(0, Math.min(9000, track.minElevM)),
        durationSec: Math.max(0, Math.min(2592000, track.durationSec)),
        pointCount: Math.max(0, Math.min(100000, track.points.length)),
        summaryPoints: downsamplePoints(track),
        createdAtMs: track.createdAtMs,
        updatedAtMs: track.updatedAtMs,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        name: track.name.slice(0, 120),
        updatedAtMs: track.updatedAtMs,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

export async function deleteTrackFromCloud(trackId: string): Promise<void> {
  const docPath = `${TRACK_COLLECTION}/${trackId}`;
  try {
    await deleteDoc(doc(db, TRACK_COLLECTION, trackId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export async function pushDiagnosisToCloud(session: DiagnosisSession, uid: string): Promise<void> {
  const docPath = `${DIAGNOSIS_COLLECTION}/${session.id}`;
  const ref = doc(db, DIAGNOSIS_COLLECTION, session.id);
  const compactMessages = (session.messages ?? []).slice(-40).map((m) => ({
    id: String(m.id).slice(0, 64),
    role: m.role === 'assistant' ? 'assistant' : 'user',
    text: String(m.text ?? '').slice(0, 2600),
    createdAtMs: Number(m.createdAtMs ?? Date.now()),
    status: m.status ?? null,
    primaryName: m.primaryName ? String(m.primaryName).slice(0, 120) : '',
    primaryNameEn: m.primaryNameEn ? String(m.primaryNameEn).slice(0, 120) : '',
    confidencePct: typeof m.confidencePct === 'number' ? Math.max(0, Math.min(100, Math.round(m.confidencePct))) : null,
    keyObservations: Array.isArray(m.keyObservations) ? m.keyObservations.slice(0, 6).map((s) => String(s).slice(0, 220)) : [],
    veinOrStructureDetails: m.veinOrStructureDetails ?? null,
    followUpQuestions: Array.isArray(m.followUpQuestions) ? m.followUpQuestions.slice(0, 3) : [],
    recommendedChapters: Array.isArray(m.recommendedChapters) ? m.recommendedChapters.slice(0, 3) : [],
    suggestedNoteCategory: m.suggestedNoteCategory ?? null,
    hasPhotos: Boolean((m.photoIds && m.photoIds.length > 0) || (m.photoDataUrls && m.photoDataUrls.length > 0)),
  }));
  const payload = {
    ownerId: uid,
    title: (session.title || 'Session').slice(0, 120),
    subject: session.subject,
    status: session.status,
    primaryName: String(session.primaryName ?? '').slice(0, 120),
    primaryNameEn: String(session.primaryNameEn ?? '').slice(0, 120),
    confidencePct: Math.max(0, Math.min(100, Number(session.confidencePct ?? 0))),
    latitude: session.latitude === null ? null : Math.max(-90, Math.min(90, session.latitude)),
    longitude: session.longitude === null ? null : Math.max(-180, Math.min(180, session.longitude)),
    elevationM: session.elevationM === null ? null : Math.max(0, Math.min(9000, session.elevationM)),
    district: String(session.district ?? '').slice(0, 100),
    messages: compactMessages,
    updatedAtMs: session.updatedAtMs,
    updatedAt: serverTimestamp(),
  };
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ...payload,
        createdAtMs: session.createdAtMs,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        title: payload.title,
        subject: payload.subject,
        status: payload.status,
        primaryName: payload.primaryName,
        primaryNameEn: payload.primaryNameEn,
        confidencePct: payload.confidencePct,
        latitude: payload.latitude,
        longitude: payload.longitude,
        elevationM: payload.elevationM,
        district: payload.district,
        messages: payload.messages,
        updatedAtMs: payload.updatedAtMs,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

export async function deleteDiagnosisFromCloud(sessionId: string): Promise<void> {
  const docPath = `${DIAGNOSIS_COLLECTION}/${sessionId}`;
  try {
    await deleteDoc(doc(db, DIAGNOSIS_COLLECTION, sessionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export interface FlushResult {
  syncedCount: number;
  failedCount: number;
  lastError: string | null;
}

/**
 * Flushes all queued offline POI notes, GPS tracks, and diagnostic discussions to Firestore.
 */
export async function flushOfflineSyncQueue(uid: string): Promise<FlushResult> {
  const queue: SyncQueueItem[] = await getSyncQueue();
  const [pois, tracks, diagnoses] = await Promise.all([
    getAllPoisLocal(),
    getAllTracksLocal(),
    getAllDiagnosesLocal(),
  ]);
  const poiMap = new Map(pois.map((p) => [p.id, p]));
  const trackMap = new Map(tracks.map((t) => [t.id, t]));
  const diagMap = new Map(diagnoses.map((d) => [d.id, d]));

  let syncedCount = 0;
  let failedCount = 0;
  let lastError: string | null = null;

  for (const item of queue) {
    try {
      if (item.entityType === 'poi') {
        if (item.action === 'delete') {
          await deletePoiFromCloud(item.entityId);
          await deletePoiLocal(item.entityId);
        } else {
          const note = poiMap.get(item.entityId);
          if (note) {
            await pushPoiToCloud(note, uid);
            await putPoiLocal({ ...note, ownerId: uid, syncStatus: 'synced' });
          }
        }
      } else if (item.entityType === 'track') {
        if (item.action === 'delete') {
          await deleteTrackFromCloud(item.entityId);
          await deleteTrackLocal(item.entityId);
        } else {
          const track = trackMap.get(item.entityId);
          if (track) {
            await pushTrackToCloud(track, uid);
            await putTrackLocal({ ...track, ownerId: uid, syncStatus: 'synced' });
          }
        }
      } else if (item.entityType === 'diagnosis') {
        if (item.action === 'delete') {
          await deleteDiagnosisFromCloud(item.entityId);
          await deleteDiagnosisLocal(item.entityId);
        } else {
          const session = diagMap.get(item.entityId);
          if (session) {
            await pushDiagnosisToCloud(session, uid);
            await putDiagnosisLocal({ ...session, ownerId: uid, syncStatus: 'synced' });
          }
        }
      }
      await removeSyncQueueItem(item.id);
      syncedCount++;
    } catch (error) {
      failedCount++;
      lastError = error instanceof Error ? error.message : String(error);
      if (item.entityType === 'poi') {
        const note = poiMap.get(item.entityId);
        if (note) await putPoiLocal({ ...note, syncStatus: 'error' });
      }
    }
  }

  return { syncedCount, failedCount, lastError };
}

export function subscribeToCloudPois(
  uid: string,
  onUpdate: (notes: PoiNote[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, POI_COLLECTION),
    where('ownerId', '==', uid),
    limit(150)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const notes: PoiNote[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId ?? uid),
          title: String(data.title ?? ''),
          category: data.category,
          latitude: Number(data.latitude ?? 0),
          longitude: Number(data.longitude ?? 0),
          elevationM: Number(data.elevationM ?? 0),
          rockType: String(data.rockType ?? ''),
          iugsClass: data.iugsClass ?? null,
          iugsRockName: data.iugsRockName ? String(data.iugsRockName) : null,
          mineralComposition: data.mineralComposition ?? null,
          strikeDeg: data.strikeDeg === null || data.strikeDeg === undefined ? null : Number(data.strikeDeg),
          dipDeg: data.dipDeg === null || data.dipDeg === undefined ? null : Number(data.dipDeg),
          notes: String(data.notes ?? ''),
          district: String(data.district ?? ''),
          hasLocalPhoto: Boolean(data.hasLocalPhoto),
          syncStatus: 'synced',
          createdAtMs: Number(data.createdAtMs ?? Date.now()),
          updatedAtMs: Number(data.updatedAtMs ?? Date.now()),
        };
      });
      onUpdate(notes);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, POI_COLLECTION);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeToCloudTracks(
  uid: string,
  onUpdate: (tracks: ExpeditionTrack[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, TRACK_COLLECTION),
    where('ownerId', '==', uid),
    limit(50)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const tracks: ExpeditionTrack[] = snapshot.docs.map((d) => {
        const data = d.data();
        const summary = Array.isArray(data.summaryPoints) ? data.summaryPoints : [];
        return {
          id: d.id,
          ownerId: String(data.ownerId ?? uid),
          name: String(data.name ?? 'Expedition Track'),
          points: summary.map((pt: { lat: number; lon: number; elev: number }, idx: number) => ({
            lat: Number(pt.lat ?? 0),
            lon: Number(pt.lon ?? 0),
            elev: Number(pt.elev ?? 0),
            acc: 8,
            speed: null,
            heading: null,
            ts: Number(data.createdAtMs ?? Date.now()) + idx * 1000,
          })),
          distanceKm: Number(data.distanceKm ?? 0),
          elevationGainM: Number(data.elevationGainM ?? 0),
          elevationLossM: Number(data.elevationLossM ?? 0),
          maxElevM: Number(data.maxElevM ?? 0),
          minElevM: Number(data.minElevM ?? 0),
          durationSec: Number(data.durationSec ?? 0),
          visible: true,
          syncStatus: 'synced',
          createdAtMs: Number(data.createdAtMs ?? Date.now()),
          updatedAtMs: Number(data.updatedAtMs ?? Date.now()),
        };
      });
      onUpdate(tracks);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, TRACK_COLLECTION);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeToCloudDiagnoses(
  uid: string,
  onUpdate: (sessions: DiagnosisSession[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, DIAGNOSIS_COLLECTION),
    where('ownerId', '==', uid),
    limit(60)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const sessions: DiagnosisSession[] = snapshot.docs.map((d) => {
        const data = d.data();
        const msgs = Array.isArray(data.messages) ? data.messages : [];
        return {
          id: d.id,
          ownerId: String(data.ownerId ?? uid),
          title: String(data.title ?? 'Session'),
          subject: data.subject === 'rock' || data.subject === 'vein' ? data.subject : 'outcrop',
          status:
            data.status === 'confirmed' || data.status === 'preliminary'
              ? data.status
              : 'needs_info',
          primaryName: String(data.primaryName ?? ''),
          primaryNameEn: String(data.primaryNameEn ?? ''),
          confidencePct: Number(data.confidencePct ?? 0),
          latitude: data.latitude === null || data.latitude === undefined ? null : Number(data.latitude),
          longitude: data.longitude === null || data.longitude === undefined ? null : Number(data.longitude),
          elevationM: data.elevationM === null || data.elevationM === undefined ? null : Number(data.elevationM),
          district: String(data.district ?? ''),
          messages: msgs.map((m: Record<string, unknown>, idx: number) => ({
            id: String(m.id ?? `m_${idx}`),
            role: m.role === 'assistant' ? 'assistant' : 'user',
            text: String(m.text ?? ''),
            createdAtMs: Number(m.createdAtMs ?? Date.now()),
            status: (m.status as DiagnosisSession['status']) ?? undefined,
            primaryName: m.primaryName ? String(m.primaryName) : undefined,
            primaryNameEn: m.primaryNameEn ? String(m.primaryNameEn) : undefined,
            confidencePct: typeof m.confidencePct === 'number' ? m.confidencePct : undefined,
            keyObservations: Array.isArray(m.keyObservations) ? m.keyObservations.map(String) : undefined,
            veinOrStructureDetails: (m.veinOrStructureDetails as DiagnosisSession['messages'][number]['veinOrStructureDetails']) ?? null,
            followUpQuestions: Array.isArray(m.followUpQuestions)
              ? (m.followUpQuestions as DiagnosisSession['messages'][number]['followUpQuestions'])
              : undefined,
            recommendedChapters: Array.isArray(m.recommendedChapters)
              ? (m.recommendedChapters as DiagnosisSession['messages'][number]['recommendedChapters'])
              : undefined,
            suggestedNoteCategory: (m.suggestedNoteCategory as DiagnosisSession['messages'][number]['suggestedNoteCategory']) ?? undefined,
          })),
          syncStatus: 'synced',
          createdAtMs: Number(data.createdAtMs ?? Date.now()),
          updatedAtMs: Number(data.updatedAtMs ?? Date.now()),
        };
      });
      onUpdate(sessions);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, DIAGNOSIS_COLLECTION);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}
