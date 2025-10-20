// src/store/auth.js
import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
} from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "../lib/firebase";

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [role, setRole] = useState(null);        // "admin" | "seller" | null
  const [vendedorId, setVendedorId] = useState(null);

  const [authLoading, setAuthLoading] = useState(true);
  const [profileLoading, setProfileLoading] = useState(false);
  const [err, setErr] = useState(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setErr(null);
      setUser(u || null);
      setRole(null);
      setVendedorId(null);

      if (!u) {
        setAuthLoading(false);
        return;
      }

      // Carrega perfil do Firestore (SEM criar default)
      setProfileLoading(true);
      try {
        const ref = doc(db, "users", u.uid);
        const snap = await getDoc(ref);

        if (snap.exists()) {
          const data = snap.data() || {};
          setRole(data.role ?? null);
          setVendedorId(data.vendedorId ?? null);
        } else {
          // Sem perfil => sem acesso
          setRole(null);
          setVendedorId(null);
        }
      } catch (e) {
        console.error("Erro ao ler perfil:", e);
        setErr(e);
        // Segurança: não assuma seller por fallback
        setRole(null);
        setVendedorId(null);
      } finally {
        setProfileLoading(false);
        setAuthLoading(false);
      }
    });

    return () => unsub();
  }, []);

  // Ações
  async function signIn(email, senha) {
    setErr(null);
    try {
      const cred = await signInWithEmailAndPassword(auth, email, senha);
      return cred.user;
    } catch (e) {
      setErr(e);
      throw e;
    }
  }

  async function signOut() {
    setErr(null);
    try {
      await fbSignOut(auth);
    } catch (e) {
      setErr(e);
      throw e;
    }
  }

  const value = useMemo(
    () => ({
      user,
      role,
      vendedorId,
      loading: authLoading || profileLoading,
      error: err,
      // actions
      signIn,
      signOut,
    }),
    [user, role, vendedorId, authLoading, profileLoading, err]
  );

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export function useAuth() {
  return useContext(AuthCtx);
}
