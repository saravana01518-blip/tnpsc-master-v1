import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const BOOTSTRAPPED_ADMIN_EMAIL = 'saravana01518@gmail.com';

export function waitForAuthReady(): Promise<FirebaseUser | null> {
  return new Promise((resolve) => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      unsubscribe();
      resolve(user);
    });
  });
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export function formatGoogleAuthError(err: unknown): { message: string; popupBlocked: boolean } {
  const code =
    err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code ?? '') : '';

  if (code === 'auth/popup-blocked' || code === 'auth/cancelled-popup-request') {
    return {
      message:
        'Google sign-in popup was blocked by your browser or embedded preview. Allow popups or open the web app in a new tab.',
      popupBlocked: true
    };
  }
  if (code === 'auth/popup-closed-by-user') {
    return {
      message: 'Google sign-in was closed before finishing. Click again to sign in.',
      popupBlocked: false
    };
  }
  if (code === 'auth/unauthorized-domain') {
    return {
      message: 'This web domain is not yet authorized in Firebase Authentication settings.',
      popupBlocked: false
    };
  }
  return {
    message: err instanceof Error ? err.message : String(err),
    popupBlocked: false
  };
}

