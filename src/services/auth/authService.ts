import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import {
  Auth,
  createUserWithEmailAndPassword,
  deleteUser,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { Firestore, getFirestore } from 'firebase/firestore';
import { AuthUser } from '../../types/nutrition';

export interface FirebaseEnvConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId: string;
  firestoreDatabaseId?: string;
}

export function getFirebaseConfigFromEnv(): FirebaseEnvConfig | null {
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY?.trim();
  const authDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim();
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim();
  const appId = import.meta.env.VITE_FIREBASE_APP_ID?.trim();

  if (!apiKey || !authDomain || !projectId || !appId) {
    return null;
  }

  return {
    apiKey,
    authDomain,
    projectId,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET?.trim() || undefined,
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() || undefined,
    appId,
    firestoreDatabaseId: import.meta.env.VITE_FIREBASE_DATABASE_ID?.trim() || undefined,
  };
}

export function isFirebaseConfigured(): boolean {
  return getFirebaseConfigFromEnv() !== null;
}

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;

export function getFirebaseServices(): {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
} | null {
  const cfg = getFirebaseConfigFromEnv();
  if (!cfg) return null;

  if (!cachedApp) {
    cachedApp = getApps().length > 0 ? getApps()[0] : initializeApp(cfg);
    cachedAuth = getAuth(cachedApp);
    cachedDb = cfg.firestoreDatabaseId
      ? getFirestore(cachedApp, cfg.firestoreDatabaseId)
      : getFirestore(cachedApp);
  }
  return { app: cachedApp, auth: cachedAuth!, db: cachedDb! };
}

function mapFirebaseUser(user: User): AuthUser {
  const providerId = user.providerData[0]?.providerId;
  return {
    uid: user.uid,
    email: user.email ?? undefined,
    displayName: user.displayName || user.email || 'Account User',
    emailVerified: user.emailVerified,
    provider: providerId === 'google.com' ? 'google' : 'email_password',
    mode: 'firebase_auth',
  };
}

export const LOCAL_DEV_USER: AuthUser = {
  uid: 'local-user',
  displayName: 'Local Profile',
  emailVerified: false,
  provider: 'local',
  mode: 'local_development',
};

export interface IAuthService {
  isCloudAuthAvailable(): boolean;
  subscribe(callback: (user: AuthUser) => void): () => void;
  signInWithEmail(email: string, password: string): Promise<AuthUser>;
  registerWithEmail(email: string, password: string, displayName: string): Promise<AuthUser>;
  signInWithGoogle(): Promise<AuthUser>;
  sendPasswordReset(email: string): Promise<void>;
  sendVerification(): Promise<void>;
  signOutUser(): Promise<void>;
  deleteAccount(): Promise<void>;
}

class SavoraAuthService implements IAuthService {
  isCloudAuthAvailable(): boolean {
    return isFirebaseConfigured();
  }

  subscribe(callback: (user: AuthUser) => void): () => void {
    const services = getFirebaseServices();
    if (!services) {
      callback(LOCAL_DEV_USER);
      return () => {};
    }
    return onAuthStateChanged(services.auth, (fbUser) => {
      if (fbUser) {
        callback(mapFirebaseUser(fbUser));
      } else {
        callback(LOCAL_DEV_USER);
      }
    });
  }

  async signInWithEmail(email: string, password: string): Promise<AuthUser> {
    const services = getFirebaseServices();
    if (!services) {
      throw new Error(
        'Cloud authentication is architected but not configured. Supply VITE_FIREBASE_* credentials in .env.local to sign in with email.'
      );
    }
    const cred = await signInWithEmailAndPassword(services.auth, email.trim(), password);
    return mapFirebaseUser(cred.user);
  }

  async registerWithEmail(email: string, password: string, displayName: string): Promise<AuthUser> {
    const services = getFirebaseServices();
    if (!services) {
      throw new Error(
        'Cloud registration is architected but not configured. You can continue using Savora in Local-First mode without an account.'
      );
    }
    const cred = await createUserWithEmailAndPassword(services.auth, email.trim(), password);
    if (displayName.trim()) {
      await updateProfile(cred.user, { displayName: displayName.trim() });
    }
    await sendEmailVerification(cred.user);
    return mapFirebaseUser(cred.user);
  }

  async signInWithGoogle(): Promise<AuthUser> {
    const services = getFirebaseServices();
    if (!services) {
      throw new Error(
        'Google Sign-In requires Firebase credentials (VITE_FIREBASE_*). Savora is currently operating in Local-First mode.'
      );
    }
    const provider = new GoogleAuthProvider();
    const cred = await signInWithPopup(services.auth, provider);
    return mapFirebaseUser(cred.user);
  }

  async sendPasswordReset(email: string): Promise<void> {
    const services = getFirebaseServices();
    if (!services) {
      throw new Error('Password reset requires a configured Firebase Authentication project.');
    }
    await sendPasswordResetEmail(services.auth, email.trim());
  }

  async sendVerification(): Promise<void> {
    const services = getFirebaseServices();
    if (!services || !services.auth.currentUser) {
      throw new Error('No cloud-authenticated user session is active.');
    }
    await sendEmailVerification(services.auth.currentUser);
  }

  async signOutUser(): Promise<void> {
    const services = getFirebaseServices();
    if (services) {
      await signOut(services.auth);
    }
  }

  async deleteAccount(): Promise<void> {
    const services = getFirebaseServices();
    if (services && services.auth.currentUser) {
      await deleteUser(services.auth.currentUser);
    }
  }
}

export const authService: IAuthService = new SavoraAuthService();
