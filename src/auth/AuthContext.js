import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { supabase, supabaseConfigurationError } from "../lib/supabase";

const AuthContext = createContext(null);

export function isAdminUser(user) {
  const appMetadata = user && user.app_metadata;
  if (!appMetadata) return false;
  return appMetadata.role === "admin" ||
    (Array.isArray(appMetadata.roles) && appMetadata.roles.includes("admin"));
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessionError, setSessionError] = useState("");

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return undefined;
    }

    let active = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      setSession(nextSession);
      setSessionError("");
      setLoading(false);
    });

    supabase.auth.getSession()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) setSessionError(error.message);
        setSession(data.session);
        setLoading(false);
      })
      .catch((error) => {
        if (!active) return;
        setSessionError(error.message || "La session n'a pas pu être vérifiée.");
        setLoading(false);
      });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const signIn = useCallback(async (email, password) => {
    if (!supabase) throw new Error(supabaseConfigurationError);
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    setSession(data.session);
    setSessionError("");
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) throw new Error(supabaseConfigurationError);
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    setSession(null);
    setSessionError("");
  }, []);

  const value = useMemo(() => ({
    session,
    loading,
    sessionError,
    signIn,
    signOut,
  }), [session, loading, sessionError, signIn, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth doit être utilisé dans AuthProvider.");
  return context;
}
