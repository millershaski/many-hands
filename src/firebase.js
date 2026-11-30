import { deleteApp, initializeApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, inMemoryPersistence, initializeAuth } from 'firebase/auth';
import {
  initializeFirestore,
  connectFirestoreEmulator,
  getFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import { firebaseConfig } from './firebase.config.js';

const useEmulator = import.meta.env.VITE_USE_EMULATOR === 'true';

export const isConfigured = useEmulator || !firebaseConfig.apiKey.startsWith('YOUR_');

let auth = null;
let db = null;

const appOptions = useEmulator ? { apiKey: 'demo', projectId: 'demo-many-hands', appId: 'demo' } : firebaseConfig;

if (isConfigured) {
  const app = initializeApp(appOptions);
  auth = getAuth(app);
  // Keeps the last-seen data on the device so the app still shows it when offline.
  db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });
  if (useEmulator) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
  }
}

export { auth, db };

// A second, separate connection to the same project, for signing up other accounts (the
// stress test data) without signing the current user out. Its login lives only in memory.
// Call close() when done.
export function separateConnection(name) {
  const app = initializeApp(appOptions, name);
  const separateAuth = initializeAuth(app, { persistence: inMemoryPersistence });
  const separateDb = getFirestore(app);
  if (useEmulator) {
    connectAuthEmulator(separateAuth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(separateDb, '127.0.0.1', 8080);
  }
  return { auth: separateAuth, db: separateDb, close: () => deleteApp(app) };
}
