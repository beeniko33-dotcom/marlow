import { create } from "zustand";
import type { Session, User } from "@supabase/supabase-js";
import { supabase, supabaseConfigured } from "./supabase";

type AuthState = {
  user: User | null;
  session: Session | null;
  loading: boolean;
  recovery: boolean;
  error: string;
  setSession: (session: Session | null) => void;
  setRecovery: (value: boolean) => void;
  setError: (value: string) => void;
};

export const useAuth = create<AuthState>((set) => ({
  user: null,
  session: null,
  loading: true,
  recovery: false,
  error: "",
  setSession: (session) => set({ session, user: session?.user ?? null, loading: false, error: "" }),
  setRecovery: (recovery) => set({ recovery }),
  setError: (error) => set({ error }),
}));

let authSubscription: { unsubscribe: () => void } | null = null;

export async function initializeAuth() {
  if (!supabaseConfigured) {
    useAuth.setState({ loading: false, error: "Marlow is not configured yet. Add the Supabase project URL and publishable key to the app environment." });
    return () => undefined;
  }

  try {
    const { data, error } = await supabase.auth.getSession();
    if (error) useAuth.setState({ loading: false, error: error.message });
    else useAuth.getState().setSession(data.session);

    authSubscription?.unsubscribe();
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      useAuth.getState().setSession(session);
      if (event === "PASSWORD_RECOVERY") useAuth.getState().setRecovery(true);
      if (event === "SIGNED_OUT") useAuth.getState().setRecovery(false);
    });
    authSubscription = listener.subscription;
    return () => {
      listener.subscription.unsubscribe();
      if (authSubscription === listener.subscription) authSubscription = null;
    };
  } catch (cause) {
    useAuth.setState({ loading: false, error: cause instanceof Error ? cause.message : "Unable to restore your Marlow session." });
    return () => undefined;
  }
}

export async function signUp(email: string, password: string, displayName: string) {
  const { data, error } = await supabase.auth.signUp({
    email: email.trim().toLowerCase(),
    password,
    options: {
      data: { display_name: displayName.trim().slice(0, 60) },
      emailRedirectTo: window.location.origin,
    },
  });
  if (error) throw error;
  return { needsEmailConfirmation: !data.session, user: data.user };
}

export async function signIn(email: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
  if (error) throw error;
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function requestPasswordRecovery(email: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
    redirectTo: window.location.origin,
  });
  if (error) throw error;
}

export async function updateRecoveredPassword(password: string) {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw error;
  useAuth.getState().setRecovery(false);
  window.history.replaceState({}, document.title, window.location.pathname);
}
