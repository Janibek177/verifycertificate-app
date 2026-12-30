import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  confirmPasswordReset,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import { ensureUserProfile, getUserProfile } from '../lib/firestoreService';
import type { UserProfile } from '../types/verifyme';

const BOOTSTRAP_ADMIN_EMAIL = 'janibekuakas000@gmail.com';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  isAdmin: boolean;
  emailVerified: boolean;
  signInWithGoogle: () => Promise<UserProfile>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (params: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
  }) => Promise<void>;
  sendVerification: () => Promise<void>;
  refreshAuthState: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  confirmReset: (oobCode: string, newPassword: string) => Promise<void>;
  logout: () => Promise<void>;
  reloadProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function formatAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';
  switch (code) {
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Contact support.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Incorrect email or password. Please try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists.';
    case 'auth/weak-password':
      return 'Please choose a stronger password (at least 8 characters).';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a few minutes and try again.';
    case 'auth/popup-closed-by-user':
      return 'Sign-in window was closed before finishing.';
    case 'auth/popup-blocked':
      return 'Sign-in popup was blocked by the browser. Allow popups for this site or sign in with email.';
    case 'auth/unauthorized-domain': {
      const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
      return `Domain "${host}" is not authorized in Firebase Console (verifyme-64a30). Add it in Authentication > Settings > Authorized domains, or register with Email/Password.`;
    }
    case 'auth/network-request-failed':
      return 'Network error while connecting to Firebase Authentication. Please check your connection and try again.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not yet enabled in Firebase Console. Please use Google Sign-In or enable Email/Password under Authentication > Sign-in method.';
    case 'auth/expired-action-code':
    case 'auth/invalid-action-code':
      return 'This password reset link is invalid or has expired. Please request a new one.';
    default:
      return error instanceof Error ? error.message : 'Authentication error. Please try again.';
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [, setAuthTick] = useState(0);

  const hydrateProfile = useCallback(async (firebaseUser: User) => {
    const parts = (firebaseUser.displayName || '').trim().split(/\s+/);
    const firstName = parts[0] || firebaseUser.email?.split('@')[0] || 'User';
    const lastName = parts.slice(1).join(' ');
    try {
      const p = await ensureUserProfile(firebaseUser.uid, {
        firstName,
        lastName,
        email: firebaseUser.email || '',
        photoURL: firebaseUser.photoURL || '',
      });
      setProfile(p);
    } catch {
      // Keep user signed in even if profile fetch encounters transient error
      setProfile(null);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        await hydrateProfile(firebaseUser);
      } else {
        setProfile(null);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [hydrateProfile]);

  const signInWithGoogle = useCallback(async () => {
    const cred = await signInWithPopup(auth, googleProvider);
    const parts = (cred.user.displayName || '').trim().split(/\s+/);
    const p = await ensureUserProfile(cred.user.uid, {
      firstName: parts[0] || 'User',
      lastName: parts.slice(1).join(' '),
      email: cred.user.email || '',
      photoURL: cred.user.photoURL || '',
    });
    setProfile(p);
    return p;
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    await hydrateProfile(cred.user);
  }, [hydrateProfile]);

  const registerWithEmail = useCallback(
    async ({
      firstName,
      lastName,
      email,
      password,
    }: {
      firstName: string;
      lastName: string;
      email: string;
      password: string;
    }) => {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      const displayName = `${firstName.trim()} ${lastName.trim()}`.trim();
      await updateProfile(cred.user, { displayName });
      try {
        await sendEmailVerification(cred.user);
      } catch {
        // Verification email best-effort
      }
      const p = await ensureUserProfile(cred.user.uid, {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
      });
      setProfile(p);
    },
    []
  );

  const sendVerification = useCallback(async () => {
    if (!auth.currentUser) throw new Error('Please sign in first.');
    await sendEmailVerification(auth.currentUser);
  }, []);

  const refreshAuthState = useCallback(async () => {
    if (!auth.currentUser) return;
    await reload(auth.currentUser);
    setUser(auth.currentUser);
    setAuthTick((t) => t + 1);
    await hydrateProfile(auth.currentUser);
  }, [hydrateProfile]);

  const requestPasswordReset = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const confirmReset = useCallback(async (oobCode: string, newPassword: string) => {
    await confirmPasswordReset(auth, oobCode.trim(), newPassword);
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
    setProfile(null);
  }, []);

  const reloadProfile = useCallback(async () => {
    if (!auth.currentUser) return;
    const p = await getUserProfile(auth.currentUser.uid);
    if (p) setProfile(p);
  }, []);

  const emailVerified = Boolean(user?.emailVerified);
  const isAdmin = Boolean(
    user &&
      ((user.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL && user.emailVerified) ||
        profile?.role === 'admin')
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        authReady,
        isAdmin,
        emailVerified,
        signInWithGoogle,
        signInWithEmail,
        registerWithEmail,
        sendVerification,
        refreshAuthState,
        requestPasswordReset,
        confirmReset,
        logout,
        reloadProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
