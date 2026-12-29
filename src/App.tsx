import { useEffect } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth, initializeAuth } from "./lib/auth";
import { useSocial } from "./lib/store";
import { supabase } from "./lib/supabase";
import { AuthPage } from "./pages/Auth";
import { Shell } from "./components/Shell";
import { HomePage } from "./pages/Home";
import { ExplorePage } from "./pages/Explore";
import { AlertsPage } from "./pages/Alerts";
import { SavedPage } from "./pages/Saved";
import { MessagesPage } from "./pages/Messages";
import { ThreadPage } from "./pages/Thread";
import { ProfilePage } from "./pages/Profile";

function SessionApp() {
  const user = useAuth((s) => s.user);
  const loading = useAuth((s) => s.loading);
  const recovery = useAuth((s) => s.recovery);
  const authError = useAuth((s) => s.error);
  const load = useSocial((s) => s.load);
  const clear = useSocial((s) => s.clear);
  const socialLoading = useSocial((s) => s.loading);
  const socialError = useSocial((s) => s.error);

  useEffect(() => {
    let cleanup: (() => void) | undefined;
    void initializeAuth().then((dispose) => { cleanup = dispose; });
    return () => cleanup?.();
  }, []);

  useEffect(() => {
    if (!user || recovery) { clear(); return; }
    void load(user.id);
    const channel = supabase.channel(`marlow-user-${user.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "messages" }, () => { void load(user.id); })
      .on("postgres_changes", { event: "*", schema: "public", table: "notifications", filter: `recipient_id=eq.${user.id}` }, () => { void load(user.id); })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [user?.id, recovery, clear, load]);

  if (loading) return <main className="auth-screen"><p className="muted">Opening your room…</p></main>;
  if (!user || recovery) return <AuthPage />;

  return (
    <Shell>
      {authError || socialError ? <div className="backend-alert" role="alert">{authError || socialError}</div> : null}
      {socialLoading && !useSocial.getState().ready ? <div className="empty"><p>Loading your room…</p></div> : (
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/explore" element={<ExplorePage />} />
          <Route path="/alerts" element={<AlertsPage />} />
          <Route path="/saved" element={<SavedPage />} />
          <Route path="/messages" element={<MessagesPage />} />
          <Route path="/messages/:handle" element={<ThreadPage />} />
          <Route path="/u/:handle" element={<ProfilePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      )}
    </Shell>
  );
}

export default function App() { return <SessionApp />; }
