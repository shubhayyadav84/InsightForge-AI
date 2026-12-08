"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  deleteUser,
  signOut,
} from "firebase/auth";
import { auth, googleProvider } from "@/lib/firebase";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  profileVersion: number;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (
    fullName: string,
    email: string,
    password: string
  ) => Promise<void>;
  logout: () => Promise<void>;
  deleteAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileVersion, setProfileVersion] = useState(0);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const signInWithGoogle = async () => {
    await signInWithPopup(auth, googleProvider);
  };

  const signInWithEmail = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email, password);
  };

  const signUpWithEmail = async (
    fullName: string,
    email: string,
    password: string
  ) => {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    const trimmed = fullName.trim();
    if (trimmed) {
      await updateProfile(cred.user, { displayName: trimmed });
      await cred.user.reload();
      setUser(auth.currentUser ?? cred.user);
      setProfileVersion((v) => v + 1);
    }
  };

  const logout = async () => {
    const uid = auth.currentUser?.uid;
    try {
      if (uid) {
        localStorage.removeItem(`insightforge_workspace_state_v2_${uid}`);
        localStorage.removeItem(`insightforge_req_drafts_v2_${uid}`);
      }
      localStorage.removeItem("insightforge_workspace_state_v1");
      localStorage.removeItem("insightforge_req_drafts_v1");
    } catch {
      // ignore
    }
    await signOut(auth);
  };

  const deleteAccount = async () => {
    const current = auth.currentUser;
    if (!current) {
      throw new Error("No signed-in user found.");
    }
    const uid = current.uid;
    await deleteUser(current);
    try {
      localStorage.removeItem(`insightforge_settings_v2_${uid}`);
      localStorage.removeItem(`insightforge_workspace_state_v2_${uid}`);
      localStorage.removeItem(`insightforge_req_drafts_v2_${uid}`);
      localStorage.removeItem("insightforge_workspace_state_v1");
      localStorage.removeItem("insightforge_req_drafts_v1");
      localStorage.removeItem("insightforge_settings_v1");
    } catch {
      // ignore
    }
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        profileVersion,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        logout,
        deleteAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
