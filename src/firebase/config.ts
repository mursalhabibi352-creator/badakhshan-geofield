import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  disableNetwork,
  doc,
  enableNetwork,
  getDocFromServer,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  setLogLevel,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

// Suppress internal SDK console noise on transient offline/WebChannel drops in this offline-first
// field app; real permission and write failures still surface via handleFirestoreError().
setLogLevel('silent');

// CRITICAL: Pass firebaseConfig.firestoreDatabaseId explicitly for Enterprise Firestore edition.
// Use persistent multi-tab IndexedDB cache for offline-first syncing and adaptive long-polling
// detection so both standard streaming and restrictive proxy environments work reliably.
const firestoreDatabaseId =
  (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId ||
  'ai-studio-542488bf-17f3-4566-8dd5-1db789afb4f1';

export const db = initializeFirestore(
  app,
  {
    localCache: persistentLocalCache({
      tabManager: persistentMultipleTabManager(),
    }),
    experimentalAutoDetectLongPolling: true,
  },
  firestoreDatabaseId
);

export const WORKSPACE_SCOPES = ['https://www.googleapis.com/auth/drive.file'] as const;

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
for (const scope of WORKSPACE_SCOPES) {
  googleProvider.addScope(scope);
}

// Strict in-memory cache for Google Workspace OAuth access token (never stored in Web Storage)
let cachedDriveAccessToken: string | null = null;

export function setDriveAccessToken(token: string | null): void {
  cachedDriveAccessToken = token;
}

export function getDriveAccessToken(): string | null {
  return cachedDriveAccessToken;
}

auth.onAuthStateChanged((user) => {
  if (!user) {
    cachedDriveAccessToken = null;
  }
});

export async function setFirestoreNetworkEnabled(enabled: boolean): Promise<void> {
  try {
    if (enabled) {
      await enableNetwork(db);
    } else {
      await disableNetwork(db);
    }
  } catch {
    // Ignore transient network toggle errors while staying in offline-first cache mode
  }
}

let connectionChecked = false;
export async function testConnection(): Promise<boolean> {
  if (connectionChecked) return true;
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return false;
  }
  connectionChecked = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    const code =
      error && typeof error === 'object' && 'code' in error
        ? String((error as { code?: unknown }).code)
        : '';
    const message = error instanceof Error ? error.message : String(error);

    if (code === 'permission-denied') {
      // Permission denied on default-deny test/connection confirms backend reachability
      return true;
    }
    if (code === 'unavailable' || message.includes('the client is offline')) {
      // Transient connectivity issue; allow retry on next reconnect rather than caching failure forever
      connectionChecked = false;
      return false;
    }
    return true;
  }
}
