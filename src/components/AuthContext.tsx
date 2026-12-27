import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from "firebase/auth";
import { auth, googleProvider, isAdminUser } from "../lib/firebase";
import { fetchUserProfile, saveUserProfile, UserProfile } from "../lib/orders";

interface AuthContextValue {
  authReady: boolean;
  user: User | null;
  profile: UserProfile | null;
  isAdmin: boolean;
  signInWithGoogle: () => Promise<User>;
  signInWithEmail: (email: string, password: string) => Promise<User>;
  signUpWithEmail: (name: string, email: string, password: string) => Promise<User>;
  resendVerification: () => Promise<void>;
  refreshUser: () => Promise<void>;
  updateProfileDetails: (updates: {
    displayName?: string;
    phone?: string;
    savedAddress?: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function formatAuthError(err: unknown): string {
  const code = (err as { code?: string } | null)?.code ?? "";
  switch (code) {
    case "auth/popup-closed-by-user":
      return "Sign-in window was closed before completing.";
    case "auth/popup-blocked":
      return "Browser blocked the Google sign-in popup. Please allow popups for this site.";
    case "auth/cancelled-popup-request":
      return "Sign-in cancelled. Please try again.";
    case "auth/operation-not-allowed":
      return "Email/Password sign-in is not enabled in Firebase Console yet. Please use Google Sign-In, or enable Email/Password under Authentication > Sign-in method.";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Incorrect email or password.";
    case "auth/email-already-in-use":
      return "An account with this email already exists. Please log in instead.";
    case "auth/weak-password":
      return "Password should be at least 6 characters long.";
    case "auth/invalid-email":
      return "Please enter a valid email address.";
    case "auth/too-many-requests":
      return "Too many attempts. Please wait a moment and try again.";
    default:
      return err instanceof Error ? err.message : "Authentication failed. Please try again.";
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  const loadProfileForUser = useCallback(async (u: User | null) => {
    if (!u) {
      setProfile(null);
      return;
    }
    try {
      const existing = await fetchUserProfile(u.uid);
      if (existing) {
        setProfile(existing);
      } else if (u.emailVerified) {
        const created = await saveUserProfile(u, {});
        setProfile(created);
      } else {
        setProfile(null);
      }
    } catch {
      // Errors are logged by handleFirestoreError; leave profile null gracefully
      setProfile(null);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      void loadProfileForUser(currentUser);
    });
    return unsubscribe;
  }, [loadProfileForUser]);

  const signInWithGoogle = useCallback(async () => {
    const cred = await signInWithPopup(auth, googleProvider);
    await loadProfileForUser(cred.user);
    return cred.user;
  }, [loadProfileForUser]);

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      await loadProfileForUser(cred.user);
      return cred.user;
    },
    [loadProfileForUser],
  );

  const signUpWithEmail = useCallback(
    async (name: string, email: string, password: string) => {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      const cleanName = name.trim().slice(0, 80);
      if (cleanName) {
        await updateProfile(cred.user, { displayName: cleanName });
      }
      await sendEmailVerification(cred.user);
      return cred.user;
    },
    [],
  );

  const resendVerification = useCallback(async () => {
    if (auth.currentUser) {
      await sendEmailVerification(auth.currentUser);
    }
  }, []);

  const [, setAuthVersion] = useState(0);

  const refreshUser = useCallback(async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    setUser(auth.currentUser);
    setAuthVersion((v) => v + 1);
    await loadProfileForUser(auth.currentUser);
  }, [loadProfileForUser]);

  const updateProfileDetails = useCallback(
    async (updates: {
      displayName?: string;
      phone?: string;
      savedAddress?: string;
    }) => {
      if (!auth.currentUser) return;
      const saved = await saveUserProfile(auth.currentUser, updates);
      if (saved) setProfile(saved);
    },
    [],
  );

  const logout = useCallback(async () => {
    await signOut(auth);
    setProfile(null);
  }, []);

  const isAdmin = isAdminUser(auth.currentUser ?? user);

  return (
    <AuthContext.Provider
      value={{
        authReady,
        user: auth.currentUser ?? user,
        profile,
        isAdmin,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        resendVerification,
        refreshUser,
        updateProfileDetails,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
