/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import type {
  CachedPackRecord,
  DiagnosisSession,
  ExpeditionTrack,
  FieldConsoleTab,
  GpsPoint,
  LayerVisibility,
  OfflineSector,
  PoiCategory,
  PoiNote,
} from './types/geo';
import { SIMULATION_ROUTES } from './data/badakhshanGeo';
import { auth, setFirestoreNetworkEnabled, testConnection } from './firebase/config';
import {
  flushOfflineSyncQueue,
  signInWithGoogle,
  signOutUser,
  subscribeToCloudDiagnoses,
  subscribeToCloudPois,
  subscribeToCloudTracks,
} from './firebase/syncService';
import {
  clearTileCache,
  deleteDiagnosisLocal,
  deletePoiLocal,
  deleteTrackLocal,
  enqueueSyncItem,
  getAllDiagnosesLocal,
  getAllTracksLocal,
  getCachedPacks,
  getSyncQueue,
  getTileCacheStats,
  initializeSeedPoisIfEmpty,
  putCachedPack,
  putCachedTileBlob,
  putDiagnosisLocal,
  putPoiLocal,
  putTrackLocal,
} from './storage/offlineDb';
import { getRemoteTileUrl } from './map/OfflineTileLayer';
import {
  computeBearingDeg,
  computeTrackStats,
  enumerateTilesForBBox,
  estimateBadakhshanElevation,
  generateSafeId,
} from './utils/geoMath';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { useLanguage } from './i18n/LanguageContext';
import { GEO_DATA_FA, localizeSeedNote } from './i18n/translations';
import { TopBar } from './components/TopBar';
import { NavigationRail } from './components/NavigationRail';
import { FieldSidebar } from './components/FieldSidebar';
import { LayersPanel } from './components/LayersPanel';
import { NotesPanel } from './components/NotesPanel';
import { TracksPanel } from './components/TracksPanel';
import { OfflinePanel } from './components/OfflinePanel';
import { MapViewport } from './components/MapViewport';
import { WifiOff } from 'lucide-react';
import { NoteEditorModal } from './components/NoteEditorModal';
import { FieldBookModal, type BookDeepLinkTarget } from './components/FieldBookModal';
import { StereonetModal } from './components/StereonetModal';
import { PhotoLightbox } from './components/PhotoLightbox';
import { BookChatWidget } from './components/BookChatWidget';
import { Badakhshan3DAtlasModal } from './components/Badakhshan3DAtlasModal';
import { DiagnosisLabModal } from './components/DiagnosisLabModal';
import { ScientificMemoryModal } from './components/ScientificMemoryModal';
import { GoogleDriveModal } from './components/GoogleDriveModal';
import type { BadakhshanOfrRecord } from './data/attachedPapersData';
import { parseUsgsRecordCoords } from './utils/usgsMapLinks';

const INITIAL_LAYERS: LayerVisibility = {
  baseLayer: 'diagram',
  geologyOpacity: 0.16,
  topoOverlayOpacity: 0.45,
  showProvinceBoundary: false,
  showDistricts: false,
  showGeology: true,
  showFaults: true,
  showMinerals: true,
  showUsgsOccurrences: true,
  showRivers: true,
  showPeaks: true,
  showPois: true,
  showTracks: true,
  showContoursOverlay: false,
};

export default function App() {
  const { locale, t } = useLanguage();
  const browserOnline = useOnlineStatus();
  const [simulateOffline, setSimulateOffline] = useState(false);
  const effectiveOnline = browserOnline && !simulateOffline;

  const [activeTab, setActiveTab] = useState<FieldConsoleTab>('layers');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [layers, setLayers] = useState<LayerVisibility>(INITIAL_LAYERS);

  const [pois, setPois] = useState<PoiNote[]>([]);
  const [savedTracks, setSavedTracks] = useState<ExpeditionTrack[]>([]);
  const [diagnoses, setDiagnoses] = useState<DiagnosisSession[]>([]);
  const [pendingQueueCount, setPendingQueueCount] = useState(0);

  // Auth & cloud sync state
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncMessage, setLastSyncMessage] = useState<string | null>(null);

  // Note modal & map pick state
  const [dropMode, setDropMode] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [bookOpen, setBookOpen] = useState(false);
  const [atlasOpen, setAtlasOpen] = useState(false);
  const [diagnosisOpen, setDiagnosisOpen] = useState(false);
  const [memoryOpen, setMemoryOpen] = useState(false);
  const [driveOpen, setDriveOpen] = useState(false);
  const [bookTarget, setBookTarget] = useState<BookDeepLinkTarget | null>(null);
  const [stereonetOpen, setStereonetOpen] = useState(false);
  const [lightboxPhoto, setLightboxPhoto] = useState<{ src: string; title: string } | null>(null);
  const [editingNote, setEditingNote] = useState<PoiNote | null>(null);
  const [draftCoords, setDraftCoords] = useState<{ lat: number; lon: number } | null>(null);

  // Map fly-to trigger
  const [flyToTarget, setFlyToTarget] = useState<{
    center: [number, number];
    zoom: number;
    nonce: number;
  } | null>(null);

  // GPS tracking & simulation state
  const [isTracking, setIsTracking] = useState(false);
  const [isSimulating, setIsSimulating] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [currentGps, setCurrentGps] = useState<GpsPoint | null>(null);
  const [activeTrackPoints, setActiveTrackPoints] = useState<GpsPoint[]>([]);
  const watchIdRef = useRef<number | null>(null);
  const simTimerRef = useRef<number | null>(null);

  // Offline tile packs & cache stats
  const [cacheStats, setCacheStats] = useState({ tileCount: 0, totalBytes: 0 });
  const [cachedPacks, setCachedPacks] = useState<CachedPackRecord[]>([]);
  const [activeDownload, setActiveDownload] = useState<{
    sectorId: string;
    done: number;
    total: number;
  } | null>(null);

  const [toast, setToast] = useState<string | null>(null);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const refreshCacheStats = useCallback(async () => {
    const [stats, packs] = await Promise.all([getTileCacheStats(), getCachedPacks()]);
    setCacheStats(stats);
    setCachedPacks(packs);
  }, []);

  const refreshPendingCount = useCallback(async () => {
    const q = await getSyncQueue();
    setPendingQueueCount(q.length);
  }, []);

  // Load offline IndexedDB records on boot
  useEffect(() => {
    let mounted = true;
    (async () => {
      const [localPois, localTracks, localDiagnoses] = await Promise.all([
        initializeSeedPoisIfEmpty(),
        getAllTracksLocal(),
        getAllDiagnosesLocal(),
      ]);
      if (!mounted) return;
      setPois(localPois);
      setSavedTracks(localTracks);
      setDiagnoses(localDiagnoses);
      await refreshPendingCount();
      await refreshCacheStats();
    })().catch(() => {});
    return () => {
      mounted = false;
    };
  }, [refreshCacheStats, refreshPendingCount]);

  const prevEffectiveOnlineRef = useRef<boolean | null>(null);

  // Keep Firestore network state aligned with actual connectivity / simulated offline mode
  useEffect(() => {
    const prev = prevEffectiveOnlineRef.current;
    prevEffectiveOnlineRef.current = effectiveOnline;

    if (prev === null) {
      // Initial mount: Firestore starts online by default; only disable if starting offline
      if (!effectiveOnline) {
        void setFirestoreNetworkEnabled(false);
      } else {
        void testConnection().catch(() => false);
      }
      return;
    }

    if (prev !== effectiveOnline) {
      void setFirestoreNetworkEnabled(effectiveOnline).then(() => {
        if (effectiveOnline) {
          return testConnection().catch(() => false);
        }
        return false;
      });
    }
  }, [effectiveOnline]);

  // Firebase Auth readiness gate
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Run automatic queue sync when online & signed in
  const runSync = useCallback(
    async (silent = false) => {
      if (!user) {
        setLastSyncMessage(t.toasts.savedLocallySignIn);
        if (!silent) showToast(t.toasts.signInPrompt);
        return;
      }
      if (!effectiveOnline) {
        setLastSyncMessage(t.toasts.offlineQueued);
        return;
      }
      setIsSyncing(true);
      try {
        const res = await flushOfflineSyncQueue(user.uid);
        const [freshPois, freshTracks, freshDiagnoses] = await Promise.all([
          initializeSeedPoisIfEmpty(),
          getAllTracksLocal(),
          getAllDiagnosesLocal(),
        ]);
        setPois(freshPois);
        setSavedTracks(freshTracks);
        setDiagnoses(freshDiagnoses);
        await refreshPendingCount();

        if (res.failedCount > 0) {
          setLastSyncMessage(t.toasts.syncPartial(res.syncedCount, res.failedCount));
        } else if (res.syncedCount > 0) {
          const msg = t.toasts.syncDone(res.syncedCount);
          setLastSyncMessage(msg);
          showToast(msg);
        } else {
          setLastSyncMessage(t.toasts.allUpToDate(new Date().toLocaleTimeString()));
        }
      } catch (err) {
        setLastSyncMessage(
          err instanceof Error ? t.toasts.syncError(err.message) : t.toasts.cloudSyncFailed
        );
      } finally {
        setIsSyncing(false);
      }
    },
    [user, effectiveOnline, refreshPendingCount, showToast, t.toasts]
  );

  // Trigger auto-sync whenever connection comes back online with pending items
  useEffect(() => {
    if (authReady && user && effectiveOnline && pendingQueueCount > 0 && !isSyncing) {
      runSync(true);
    }
  }, [authReady, user, effectiveOnline, pendingQueueCount, isSyncing, runSync]);

  // Live Firestore subscriptions gated on auth readiness, user, and connectivity
  useEffect(() => {
    if (!authReady || !user || !effectiveOnline) return;
    const uid = user.uid;

    const unsubPois = subscribeToCloudPois(
      uid,
      async (cloudPois) => {
        if (cloudPois.length === 0) return;
        // Merge cloud records without clobbering locally pending offline edits
        setPois((prev) => {
          const byId = new Map(prev.map((p) => [p.id, p]));
          for (const cp of cloudPois) {
            const local = byId.get(cp.id);
            if (!local || (local.syncStatus !== 'pending' && cp.updatedAtMs >= local.updatedAtMs)) {
              byId.set(cp.id, {
                ...cp,
                photoDataUrl: local?.photoDataUrl ?? null,
                hasLocalPhoto: local?.hasLocalPhoto ?? cp.hasLocalPhoto,
              });
              putPoiLocal({
                ...cp,
                photoDataUrl: local?.photoDataUrl ?? null,
                hasLocalPhoto: local?.hasLocalPhoto ?? cp.hasLocalPhoto,
              }).catch(() => {});
            }
          }
          return Array.from(byId.values()).sort((a, b) => b.updatedAtMs - a.updatedAtMs);
        });
      },
      (err) => {
        setLastSyncMessage(t.toasts.cloudListenerIssue(err.message));
      }
    );

    const unsubTracks = subscribeToCloudTracks(
      uid,
      (cloudTracks) => {
        if (cloudTracks.length === 0) return;
        setSavedTracks((prev) => {
          const byId = new Map(prev.map((t) => [t.id, t]));
          for (const ct of cloudTracks) {
            const local = byId.get(ct.id);
            if (!local || (local.syncStatus !== 'pending' && ct.updatedAtMs >= local.updatedAtMs)) {
              byId.set(ct.id, ct);
              putTrackLocal(ct).catch(() => {});
            }
          }
          return Array.from(byId.values()).sort((a, b) => b.createdAtMs - a.createdAtMs);
        });
      },
      () => {}
    );

    const unsubDiagnoses = subscribeToCloudDiagnoses(
      uid,
      (cloudSessions) => {
        if (cloudSessions.length === 0) return;
        setDiagnoses((prev) => {
          const byId = new Map(prev.map((d) => [d.id, d]));
          for (const cs of cloudSessions) {
            const local = byId.get(cs.id);
            if (!local || (local.syncStatus !== 'pending' && cs.updatedAtMs >= local.updatedAtMs)) {
              // Keep local cached photoIds/photoDataUrls when merging cloud text history
              const mergedMsgs = cs.messages.map((cm) => {
                const lm = local?.messages.find((x) => x.id === cm.id);
                return lm ? { ...cm, photoIds: lm.photoIds, photoDataUrls: lm.photoDataUrls } : cm;
              });
              const merged: DiagnosisSession = { ...cs, messages: mergedMsgs };
              byId.set(cs.id, merged);
              putDiagnosisLocal(merged).catch(() => {});
            }
          }
          return Array.from(byId.values()).sort((a, b) => b.updatedAtMs - a.updatedAtMs);
        });
      },
      () => {}
    );

    return () => {
      unsubPois();
      unsubTracks();
      unsubDiagnoses();
    };
  }, [authReady, user, effectiveOnline, t.toasts]);

  // Clean up GPS watcher and simulation timers on unmount
  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
      if (simTimerRef.current !== null) {
        window.clearInterval(simTimerRef.current);
      }
    };
  }, []);

  const flyTo = useCallback((center: [number, number], zoom: number) => {
    setFlyToTarget({ center, zoom, nonce: Date.now() });
  }, []);

  const handleOpenUsgsInBook = useCallback((recordName: string, category: string) => {
    setBookTarget({
      chapterId: 'book-ch-10',
      usgsCategory: category as BadakhshanOfrRecord['category'],
      usgsRecordName: recordName,
      nonce: Date.now(),
    });
    setBookOpen(true);
  }, []);

  const handleOpenChapterFromChat = useCallback((chapterId: string) => {
    const anchor =
      chapterId === 'glossary'
        ? 'book-glossary'
        : chapterId === 'references'
          ? 'book-references'
          : /^ch([1-9]|10)$/.test(chapterId)
            ? `book-ch-${chapterId.slice(2)}`
            : 'book-ch-1';
    setBookTarget({
      chapterId: anchor,
      nonce: Date.now(),
    });
    setBookOpen(true);
  }, []);

  const handleShowUsgsOnMap = useCallback(
    (rec: BadakhshanOfrRecord) => {
      const coords = parseUsgsRecordCoords(rec);
      if (!coords) return;
      setLayers((prev) => ({ ...prev, showUsgsOccurrences: true }));
      setBookOpen(false);
      flyTo([coords.lat, coords.lon], 11);
      showToast(locale === 'fa' ? `نمایش روی نقشه: ${rec.name}` : `Showing on map: ${rec.name}`);
    },
    [flyTo, locale, showToast]
  );

  const handleUpsertDiagnosis = useCallback(
    async (session: DiagnosisSession) => {
      const record: DiagnosisSession = {
        ...session,
        ownerId: user?.uid ?? session.ownerId ?? 'local-field-kit',
        syncStatus: 'pending',
      };
      await putDiagnosisLocal(record);
      await enqueueSyncItem({
        id: `diagnosis:${record.id}`,
        entityType: 'diagnosis',
        entityId: record.id,
        action: 'upsert',
        queuedAtMs: Date.now(),
        attempts: 0,
      });
      setDiagnoses((prev) => {
        const others = prev.filter((d) => d.id !== record.id);
        return [record, ...others].sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      });
      await refreshPendingCount();
      if (effectiveOnline && user) {
        void runSync(true);
      }
    },
    [effectiveOnline, refreshPendingCount, runSync, user]
  );

  const handleDeleteDiagnosis = useCallback(
    async (sessionId: string) => {
      const target = diagnoses.find((d) => d.id === sessionId);
      await deleteDiagnosisLocal(sessionId);
      setDiagnoses((prev) => prev.filter((d) => d.id !== sessionId));
      if (user && target?.syncStatus === 'synced') {
        await enqueueSyncItem({
          id: `diagnosis:${sessionId}`,
          entityType: 'diagnosis',
          entityId: sessionId,
          action: 'delete',
          queuedAtMs: Date.now(),
          attempts: 0,
        });
        await refreshPendingCount();
        if (effectiveOnline) {
          void runSync(true);
        }
      }
    },
    [diagnoses, effectiveOnline, refreshPendingCount, runSync, user]
  );

  const handleCreateFieldNoteFromDiagnosis = useCallback(
    (draft: {
      title: string;
      category: PoiCategory;
      rockType: string;
      notes: string;
      latitude: number | null;
      longitude: number | null;
      elevationM: number | null;
      district: string;
      photoDataUrl: string | null;
    }) => {
      const lat = draft.latitude ?? currentGps?.lat ?? 37.1166;
      const lon = draft.longitude ?? currentGps?.lon ?? 70.58;
      const now = Date.now();
      setEditingNote({
        id: generateSafeId('poi'),
        ownerId: user?.uid ?? 'local-field-kit',
        title: draft.title.slice(0, 120),
        category: draft.category,
        latitude: lat,
        longitude: lon,
        elevationM: draft.elevationM ?? currentGps?.elev ?? estimateBadakhshanElevation(lat, lon),
        rockType: draft.rockType.slice(0, 80),
        strikeDeg: null,
        dipDeg: null,
        notes: draft.notes.slice(0, 2000),
        district: draft.district.slice(0, 80),
        hasLocalPhoto: Boolean(draft.photoDataUrl),
        photoDataUrl: draft.photoDataUrl,
        syncStatus: 'pending',
        createdAtMs: now,
        updatedAtMs: now,
      });
      setDraftCoords({ lat, lon });
      setDiagnosisOpen(false);
      setEditorOpen(true);
    },
    [currentGps, user?.uid]
  );

  const handleSaveNote = async (note: PoiNote) => {
    const owner = user?.uid ?? note.ownerId ?? 'local-field-kit';
    const record: PoiNote = {
      ...note,
      ownerId: owner,
      syncStatus: 'pending',
    };

    await putPoiLocal(record);
    await enqueueSyncItem({
      id: `poi:${record.id}`,
      entityType: 'poi',
      entityId: record.id,
      action: 'upsert',
      queuedAtMs: Date.now(),
      attempts: 0,
    });

    setPois((prev) => {
      const others = prev.filter((p) => p.id !== record.id);
      return [record, ...others].sort((a, b) => b.updatedAtMs - a.updatedAtMs);
    });
    await refreshPendingCount();
    flyTo([record.latitude, record.longitude], Math.max(11, 10));

    if (effectiveOnline && user) {
      showToast(t.toasts.savedSyncing);
      await runSync(true);
    } else {
      showToast(!effectiveOnline ? t.toasts.savedOfflineQueued : t.toasts.savedLocalSignInTab);
    }
  };

  const handleDeleteNote = async (note: PoiNote) => {
    await deletePoiLocal(note.id);
    setPois((prev) => prev.filter((p) => p.id !== note.id));

    if (user && note.syncStatus === 'synced') {
      await enqueueSyncItem({
        id: `poi:${note.id}`,
        entityType: 'poi',
        entityId: note.id,
        action: 'delete',
        queuedAtMs: Date.now(),
        attempts: 0,
      });
      await refreshPendingCount();
      if (effectiveOnline) {
        await runSync(true);
      }
    } else {
      const displayTitle = localizeSeedNote(note, locale).title;
      showToast(t.toasts.deletedNote(displayTitle));
    }
  };

  const stopTimers = () => {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (simTimerRef.current !== null) {
      window.clearInterval(simTimerRef.current);
      simTimerRef.current = null;
    }
  };

  const handleStartLiveGps = () => {
    setGpsError(null);
    if (!navigator.geolocation) {
      setGpsError(t.toasts.geoUnavailable);
      return;
    }
    stopTimers();
    setIsSimulating(false);
    setIsTracking(true);
    setActiveTrackPoints([]);

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        const elev =
          pos.coords.altitude !== null
            ? pos.coords.altitude
            : estimateBadakhshanElevation(lat, lon);
        const pt: GpsPoint = {
          lat,
          lon,
          elev,
          acc: pos.coords.accuracy || 10,
          speed: pos.coords.speed,
          heading: pos.coords.heading,
          ts: pos.timestamp || Date.now(),
        };
        setCurrentGps(pt);
        setActiveTrackPoints((prev) => {
          const next = [...prev, pt];
          if (next.length === 1) flyTo([lat, lon], 12);
          return next;
        });
      },
      (err) => {
        setGpsError(t.toasts.gpsSignalError(err.message));
      },
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 15000 }
    );
  };

  const handleStartSimulation = (routeId: string) => {
    const route = SIMULATION_ROUTES.find((r) => r.id === routeId) ?? SIMULATION_ROUTES[0];
    stopTimers();
    setGpsError(null);
    setIsTracking(true);
    setIsSimulating(true);
    setActiveTrackPoints([]);

    // Interpolate smooth high-resolution points along the Badakhshan trek
    const dense: { lat: number; lon: number; elev: number }[] = [];
    for (let i = 0; i < route.waypoints.length - 1; i++) {
      const a = route.waypoints[i];
      const b = route.waypoints[i + 1];
      const steps = 6;
      for (let s = 0; s < steps; s++) {
        const t = s / steps;
        dense.push({
          lat: a.lat + (b.lat - a.lat) * t,
          lon: a.lon + (b.lon - a.lon) * t,
          elev: a.elev + (b.elev - a.elev) * t,
        });
      }
    }
    dense.push(route.waypoints[route.waypoints.length - 1]);

    let idx = 0;
    const emitNext = () => {
      if (idx >= dense.length) {
        if (simTimerRef.current !== null) {
          window.clearInterval(simTimerRef.current);
          simTimerRef.current = null;
        }
        return;
      }
      const p = dense[idx];
      const prev = idx > 0 ? dense[idx - 1] : p;
      const heading = idx > 0 ? computeBearingDeg(prev.lat, prev.lon, p.lat, p.lon) : 180;
      const gpsPt: GpsPoint = {
        lat: p.lat,
        lon: p.lon,
        elev: Math.round(p.elev),
        acc: 6,
        speed: 1.4,
        heading,
        ts: Date.now(),
      };
      setCurrentGps(gpsPt);
      setActiveTrackPoints((list) => [...list, gpsPt]);
      if (idx === 0) flyTo([p.lat, p.lon], 10);
      idx++;
    };

    emitNext();
    simTimerRef.current = window.setInterval(emitNext, 650);
  };

  const handleStopAndSaveTrack = async (name: string) => {
    stopTimers();
    setIsTracking(false);
    setIsSimulating(false);

    if (activeTrackPoints.length < 2) {
      showToast(t.toasts.recordTwoFixesToast);
      setActiveTrackPoints([]);
      return;
    }

    const stats = computeTrackStats(activeTrackPoints);
    const now = Date.now();
    const track: ExpeditionTrack = {
      id: generateSafeId('trk'),
      ownerId: user?.uid ?? 'local-field-kit',
      name: name.slice(0, 120),
      points: activeTrackPoints,
      ...stats,
      visible: true,
      syncStatus: 'pending',
      createdAtMs: activeTrackPoints[0].ts,
      updatedAtMs: now,
    };

    await putTrackLocal(track);
    await enqueueSyncItem({
      id: `track:${track.id}`,
      entityType: 'track',
      entityId: track.id,
      action: 'upsert',
      queuedAtMs: now,
      attempts: 0,
    });

    setSavedTracks((prev) => [track, ...prev]);
    setActiveTrackPoints([]);
    await refreshPendingCount();

    if (effectiveOnline && user) {
      await runSync(true);
    } else {
      showToast(t.toasts.savedTrackOffline(track.name));
    }
  };

  const handleCancelTracking = () => {
    stopTimers();
    setIsTracking(false);
    setIsSimulating(false);
    setActiveTrackPoints([]);
    setCurrentGps(null);
  };

  const handleToggleTrackVisibility = async (id: string) => {
    setSavedTracks((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        const updated = { ...t, visible: !t.visible };
        putTrackLocal(updated).catch(() => {});
        return updated;
      })
    );
  };

  const handleDeleteTrack = async (id: string) => {
    const target = savedTracks.find((t) => t.id === id);
    await deleteTrackLocal(id);
    setSavedTracks((prev) => prev.filter((t) => t.id !== id));
    if (user && target?.syncStatus === 'synced') {
      await enqueueSyncItem({
        id: `track:${id}`,
        entityType: 'track',
        entityId: id,
        action: 'delete',
        queuedAtMs: Date.now(),
        attempts: 0,
      });
      await refreshPendingCount();
      if (effectiveOnline) await runSync(true);
    }
  };

  const handleLocateGps = () => {
    if (currentGps) {
      flyTo([currentGps.lat, currentGps.lon], 12);
      return;
    }
    if (!navigator.geolocation) {
      showToast(t.toasts.gpsUnavailableSim);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const pt: GpsPoint = {
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          elev:
            pos.coords.altitude ??
            estimateBadakhshanElevation(pos.coords.latitude, pos.coords.longitude),
          acc: pos.coords.accuracy || 10,
          speed: pos.coords.speed,
          heading: pos.coords.heading,
          ts: pos.timestamp || Date.now(),
        };
        setCurrentGps(pt);
        flyTo([pt.lat, pt.lon], 12);
      },
      () => {
        showToast(t.toasts.gpsLockFailed);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleDownloadSector = async (sector: OfflineSector) => {
    if (!effectiveOnline) {
      showToast(t.toasts.reconnectForPacks);
      return;
    }
    const tiles = enumerateTilesForBBox(sector.bounds, sector.minZoom, sector.maxZoom, 120);
    setActiveDownload({ sectorId: sector.id, done: 0, total: tiles.length });
    let savedBytes = 0;
    let savedCount = 0;

    // Fetch in small parallel batches to stay responsive
    const batchSize = 6;
    for (let i = 0; i < tiles.length; i += batchSize) {
      const batch = tiles.slice(i, i + batchSize);
      await Promise.all(
        batch.map(async (t) => {
          const controller = new AbortController();
          const timer = window.setTimeout(() => controller.abort(), 5000);
          try {
            const url = getRemoteTileUrl(sector.recommendedLayer, t.z, t.x, t.y);
            const res = await fetch(url, { signal: controller.signal, mode: 'cors' });
            window.clearTimeout(timer);
            if (res.ok) {
              const blob = await res.blob();
              if (blob.size > 200) {
                await putCachedTileBlob(sector.recommendedLayer, t.z, t.x, t.y, blob);
                savedBytes += blob.size;
                savedCount++;
              }
            }
          } catch {
            window.clearTimeout(timer);
          }
        })
      );
      setActiveDownload({
        sectorId: sector.id,
        done: Math.min(tiles.length, i + batchSize),
        total: tiles.length,
      });
    }

    await putCachedPack({
      sectorId: sector.id,
      layer: sector.recommendedLayer,
      tileCount: savedCount,
      bytes: savedBytes,
      cachedAtMs: Date.now(),
    });
    setActiveDownload(null);
    await refreshCacheStats();
    const sectorName =
      locale === 'fa' ? GEO_DATA_FA.offlineSectors[sector.id]?.name ?? sector.name : sector.name;
    showToast(
      savedCount > 0
        ? t.toasts.cachedTiles(savedCount, sectorName)
        : t.toasts.sectorRegisteredOffline(sectorName)
    );
  };

  const handleClearCache = async () => {
    await clearTileCache();
    await refreshCacheStats();
    showToast(t.toasts.cacheCleared);
  };

  const handleSignIn = async () => {
    try {
      const cred = await signInWithGoogle();
      showToast(t.toasts.signedInAs(cred.user.displayName || cred.user.email || ''));
    } catch (err) {
      const msg = err instanceof Error ? err.message : t.toasts.signInCancelled;
      setLastSyncMessage(msg);
      showToast(t.toasts.signInCancelled);
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    setLastSyncMessage(t.toasts.signedOut);
  };

  return (
    <div className="flex h-[100dvh] w-screen overflow-hidden bg-[#F6F7F6] text-[#142F2E] lg:bg-[#133432] lg:p-2">
      <NavigationRail
        activeTab={activeTab}
        sidebarCollapsed={sidebarCollapsed}
        onSelectTab={(tab) => {
          if (activeTab === tab && !sidebarCollapsed) {
            setSidebarCollapsed(true);
          } else {
            setActiveTab(tab);
            setSidebarCollapsed(false);
          }
        }}
        onOpenBook={() => setBookOpen(true)}
        onOpen3DAtlas={() => setAtlasOpen(true)}
        onOpenDiagnosisLab={() => setDiagnosisOpen(true)}
        onOpenStereonet={() => setStereonetOpen(true)}
        onOpenMemory={() => setMemoryOpen(true)}
        onOpenDrive={() => setDriveOpen(true)}
        pendingCount={pendingQueueCount}
        notesCount={pois.length}
        tracksCount={savedTracks.length}
        user={user}
        effectiveOnline={effectiveOnline}
        isSyncing={isSyncing}
        onSyncOrSignIn={() => {
          if (user) {
            void runSync(false);
          } else {
            void handleSignIn();
          }
        }}
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-[#F6F7F6] lg:rounded-2xl lg:shadow-2xl">
        <TopBar
          activeTab={activeTab}
          onSelectTab={(tab) => {
            setActiveTab(tab);
            setSidebarCollapsed(false);
            if (window.innerWidth < 1024) {
              setMobileDrawerOpen(true);
            }
          }}
          onToggleMobileDrawer={() => setMobileDrawerOpen((v) => !v)}
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebarCollapse={() => setSidebarCollapsed((v) => !v)}
          onNewNote={() => {
            setEditingNote(null);
            setDraftCoords(currentGps ? { lat: currentGps.lat, lon: currentGps.lon } : null);
            setEditorOpen(true);
          }}
          onOpenBook={() => setBookOpen(true)}
          onOpen3DAtlas={() => setAtlasOpen(true)}
          onOpenDiagnosisLab={() => setDiagnosisOpen(true)}
          onOpenMemory={() => setMemoryOpen(true)}
          onOpenDrive={() => setDriveOpen(true)}
          effectiveOnline={effectiveOnline}
          pendingCount={pendingQueueCount}
          isSyncing={isSyncing}
          isSignedIn={Boolean(user)}
        />

        <main className={`relative flex min-h-0 flex-1 overflow-hidden lg:gap-3 lg:p-3 ${bookOpen ? 'print:hidden' : ''}`}>
          <FieldSidebar
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            mobileOpen={mobileDrawerOpen}
            onCloseMobile={() => setMobileDrawerOpen(false)}
            desktopCollapsed={sidebarCollapsed}
            onToggleDesktopCollapse={() => setSidebarCollapsed((v) => !v)}
            pendingCount={pendingQueueCount}
          >
            {activeTab === 'layers' ? (
              <LayersPanel
                layers={layers}
                pois={pois}
                onChangeLayers={(patch) => setLayers((prev) => ({ ...prev, ...patch }))}
                onJumpToZone={(center, zoom) => {
                  flyTo(center, zoom);
                  setMobileDrawerOpen(false);
                }}
              />
            ) : null}

            {activeTab === 'notes' ? (
              <NotesPanel
                notes={pois}
                onSelectNote={(note) => {
                  setEditingNote(note);
                  setDraftCoords(null);
                  setEditorOpen(true);
                }}
                onFocusNote={(note) => {
                  flyTo([note.latitude, note.longitude], 12);
                  setMobileDrawerOpen(false);
                }}
                onDeleteNote={handleDeleteNote}
                onStartDropMode={() => {
                  setDropMode(true);
                  setMobileDrawerOpen(false);
                }}
                onOpenNewNote={() => {
                  setEditingNote(null);
                  setDraftCoords(null);
                  setEditorOpen(true);
                }}
                onOpenStereonet={() => setStereonetOpen(true)}
                onViewPhoto={(src, title) => setLightboxPhoto({ src, title })}
              />
            ) : null}

            {activeTab === 'tracks' ? (
              <TracksPanel
                isTracking={isTracking}
                isSimulating={isSimulating}
                gpsError={gpsError}
                currentGps={currentGps}
                activePoints={activeTrackPoints}
                savedTracks={savedTracks}
                onStartLiveGps={handleStartLiveGps}
                onStartSimulation={handleStartSimulation}
                onStopAndSaveTrack={handleStopAndSaveTrack}
                onCancelTracking={handleCancelTracking}
                onToggleTrackVisibility={handleToggleTrackVisibility}
                onDeleteTrack={handleDeleteTrack}
                onDropNoteAtGps={() => {
                  if (currentGps) {
                    setEditingNote(null);
                    setDraftCoords({ lat: currentGps.lat, lon: currentGps.lon });
                    setEditorOpen(true);
                  }
                }}
              />
            ) : null}

            {activeTab === 'offline' ? (
              <OfflinePanel
                browserOnline={browserOnline}
                simulateOffline={simulateOffline}
                onToggleSimulateOffline={(val) => {
                  setSimulateOffline(val);
                  showToast(val ? t.toasts.offlineModeOn : t.toasts.offlineModeOff);
                }}
                user={user}
                authReady={authReady}
                onSignIn={handleSignIn}
                onSignOut={handleSignOut}
                pendingCount={pendingQueueCount}
                isSyncing={isSyncing}
                lastSyncMessage={lastSyncMessage}
                onSyncNow={() => runSync(false)}
                cacheStats={cacheStats}
                cachedPacks={cachedPacks}
                activeDownload={activeDownload}
                onDownloadSector={handleDownloadSector}
                onClearTileCache={handleClearCache}
              />
            ) : null}
          </FieldSidebar>

          <div className="relative flex min-w-0 flex-1 overflow-hidden lg:rounded-xl lg:border lg:border-[#E5E9E8] lg:shadow-[0_1px_3px_rgba(19,52,50,0.05),0_6px_18px_rgba(19,52,50,0.03)]">
            <MapViewport
              layers={layers}
              onChangeLayers={(patch) => setLayers((prev) => ({ ...prev, ...patch }))}
              pois={pois}
              savedTracks={savedTracks}
              activeTrackPoints={activeTrackPoints}
              currentGps={currentGps}
              dropMode={dropMode}
              onToggleDropMode={() => setDropMode((v) => !v)}
              onMapClickForNote={(lat, lon) => {
                setDropMode(false);
                setEditingNote(null);
                setDraftCoords({ lat, lon });
                setEditorOpen(true);
              }}
              onSelectNote={(note) => {
                setEditingNote(note);
                setDraftCoords(null);
                setEditorOpen(true);
              }}
              onOpenUsgsInBook={handleOpenUsgsInBook}
              onOpen3DAtlas={() => setAtlasOpen(true)}
              onFocusNotesTab={() => {
                setActiveTab('notes');
                setSidebarCollapsed(false);
              }}
              onViewPhoto={(src, title) => setLightboxPhoto({ src, title })}
              onLocateGps={handleLocateGps}
              flyToTarget={flyToTarget}
              simulateOffline={simulateOffline}
              onCacheUpdated={refreshCacheStats}
            />
          </div>
        </main>
      </div>

      <NoteEditorModal
        open={editorOpen}
        initialNote={editingNote}
        initialCoords={draftCoords}
        currentGps={currentGps}
        ownerId={user?.uid ?? 'local-field-kit'}
        effectiveOnline={effectiveOnline}
        onOpenChapter={handleOpenChapterFromChat}
        onClose={() => setEditorOpen(false)}
        onSave={handleSaveNote}
      />

      <FieldBookModal
        open={bookOpen}
        pois={pois}
        tracks={savedTracks}
        initialTarget={bookTarget}
        onShowUsgsOnMap={handleShowUsgsOnMap}
        onClose={() => setBookOpen(false)}
      />

      <StereonetModal
        open={stereonetOpen}
        notes={pois}
        onClose={() => setStereonetOpen(false)}
        onFocusNote={(note) => {
          setStereonetOpen(false);
          flyTo([note.latitude, note.longitude], 12);
        }}
        onEditNote={(note) => {
          setStereonetOpen(false);
          setEditingNote(note);
          setDraftCoords(null);
          setEditorOpen(true);
        }}
      />

      <PhotoLightbox
        src={lightboxPhoto?.src ?? null}
        alt={lightboxPhoto?.title ?? ''}
        onClose={() => setLightboxPhoto(null)}
      />

      <Badakhshan3DAtlasModal
        open={atlasOpen}
        onClose={() => setAtlasOpen(false)}
      />

      <DiagnosisLabModal
        open={diagnosisOpen}
        sessions={diagnoses}
        effectiveOnline={effectiveOnline}
        ownerId={user?.uid ?? 'local-field-kit'}
        currentGps={currentGps}
        onClose={() => setDiagnosisOpen(false)}
        onUpsertSession={handleUpsertDiagnosis}
        onDeleteSession={handleDeleteDiagnosis}
        onOpenChapter={handleOpenChapterFromChat}
        onViewPhoto={(src, title) => setLightboxPhoto({ src, title })}
        onCreateFieldNote={handleCreateFieldNoteFromDiagnosis}
      />

      <ScientificMemoryModal
        open={memoryOpen}
        onClose={() => setMemoryOpen(false)}
      />

      <GoogleDriveModal
        open={driveOpen}
        onClose={() => setDriveOpen(false)}
        user={user}
        effectiveOnline={effectiveOnline}
        pois={pois}
        tracks={savedTracks}
        diagnoses={diagnoses}
        layers={layers}
      />

      <BookChatWidget
        effectiveOnline={effectiveOnline}
        poiCount={pois.length}
        trackCount={savedTracks.length}
        bookOpen={bookOpen}
        onOpenChapter={handleOpenChapterFromChat}
      />

      {!effectiveOnline ? (
        <div
          role="status"
          data-testid="offline-indicator"
          className="no-print pointer-events-none fixed bottom-16 start-4 z-[1050] flex items-center gap-1.5 rounded-lg border border-[#C89B3C]/45 bg-[#FFFDF7]/95 px-2.5 py-1.5 text-[11px] font-medium text-[#7A5912] shadow-sm"
        >
          <WifiOff className="h-3.5 w-3.5 shrink-0 text-[#A67C21]" />
          <span>
            {locale === 'fa'
              ? 'حالت آفلاین فعال است — تغییرات در حافظه دستگاه ذخیره می‌شوند'
              : 'Offline mode — cached tiles & local notes active'}
          </span>
        </div>
      ) : null}

      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-4 left-1/2 z-[1100] -translate-x-1/2 rounded-lg border border-white/10 bg-[#133432] px-4 py-2 text-xs font-medium text-white shadow-lg"
        >
          {toast}
        </div>
      ) : null}
    </div>
  );
}
