import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { createClient, type Session } from "@supabase/supabase-js";

const SUPABASE_URL = import.meta.env.VITE_NIKOCITY_SUPABASE_URL ?? "";
const SUPABASE_ANON_KEY = import.meta.env.VITE_NIKOCITY_SUPABASE_PUBLISHABLE_KEY ?? "";

type City = { id: string; name: string; motto?: string | null };
type FeedItem = { id: string; content: string; status: string; actor_label?: string | null; citizen_id?: string | null; created_at?: string; received_at?: string };

export function NikoCityPage() {
  const supabase = useMemo(() => SUPABASE_URL && SUPABASE_ANON_KEY
    ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true } })
    : null, []);
  const [session, setSession] = useState<Session | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [cities, setCities] = useState<City[]>([]);
  const [cityId, setCityId] = useState("");
  const [outbox, setOutbox] = useState<FeedItem[]>([]);
  const [inbox, setInbox] = useState<FeedItem[]>([]);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => subscription.unsubscribe();
  }, [supabase]);

  async function gateway(action: string, payload: Record<string, unknown> = {}) {
    if (!supabase || !session) throw new Error("Sign in with your Niko City account first.");
    const response = await fetch(`${SUPABASE_URL}/functions/v1/niko-integration-gateway`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "apikey": SUPABASE_ANON_KEY,
        "Authorization": `Bearer ${session.access_token}`
      },
      body: JSON.stringify({ city_id: cityId, action, payload })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(String(result.error ?? "Niko City API request failed"));
    return result as Record<string, unknown>;
  }

  async function loadCities() {
    if (!supabase || !session) return;
    try {
      const response = await fetch(`${SUPABASE_URL}/functions/v1/niko-integration-gateway`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "apikey": SUPABASE_ANON_KEY, "Authorization": `Bearer ${session.access_token}` },
        body: JSON.stringify({ city_id: "00000000-0000-4000-8000-000000000000", action: "niko.cities", payload: {} })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(String(result.error ?? "Could not load your cities"));
      const items = (result.cities ?? []) as City[];
      setCities(items);
      setCityId(current => current || items[0]?.id || "");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not load cities"); }
  }

  async function loadFeed() {
    if (!cityId || !session) return;
    setBusy(true); setError("");
    try {
      const result = await gateway("marlow.feed");
      setOutbox((result.outbox ?? []) as FeedItem[]);
      setInbox((result.inbox ?? []) as FeedItem[]);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not load the bridge feed"); }
    setBusy(false);
  }

  useEffect(() => { if (session) void loadCities(); else { setCities([]); setCityId(""); setOutbox([]); setInbox([]); } }, [session]);
  useEffect(() => { if (cityId && session) void loadFeed(); }, [cityId, session]);

  async function signIn(e: FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setBusy(true); setError("");
    const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (authError) setError(authError.message);
    setBusy(false);
  }

  async function sendToCity(e: React.FormEvent) {
    e.preventDefault();
    if (!message.trim()) return;
    setBusy(true); setError("");
    try {
      await gateway("marlow.ingest_activity", { content: message.trim(), actor_id: session?.user.id, actor_label: "Marlow member" });
      setMessage("");
      await loadFeed();
    } catch (e) { setError(e instanceof Error ? e.message : "Message could not be sent"); }
    setBusy(false);
  }

  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return <section className="page-head"><h1>Niko City connection</h1><p>Set VITE_NIKOCITY_SUPABASE_URL and VITE_NIKOCITY_SUPABASE_PUBLISHABLE_KEY in Marlow's deployment environment to enable the authenticated bridge.</p></section>;

  return <section style={{ maxWidth: 760, margin: "0 auto", padding: "24px 18px" }}>
    <div className="page-head"><h1>Niko City</h1><p>Connect Marlow to your authenticated digital civilization.</p></div>
    {!session ? <form className="card" onSubmit={signIn} style={{ display: "grid", gap: 12, padding: 20 }}>
      <h2>Sign in with Niko City</h2>
      <label>Email<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email"/></label>
      <label>Password<input type="password" required value={password} onChange={e=>setPassword(e.target.value)} autoComplete="current-password"/></label>
      <button className="btn btn-primary" disabled={busy || !supabase}>{busy ? "Connecting…" : "Connect Niko City account"}</button>
    </form> : <>
      <div className="card" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: 16, marginBottom: 16 }}>
        <div><strong>Connected</strong><div className="tiny muted">{session.user.email}</div></div>
        <button className="btn" type="button" onClick={()=>void supabase?.auth.signOut()}>Sign out</button>
      </div>
      <div className="card" style={{ padding: 16, marginBottom: 16 }}>
        <label>City<select value={cityId} onChange={e=>setCityId(e.target.value)}><option value="">Select a city</option>{cities.map(city=><option key={city.id} value={city.id}>{city.name}</option>)}</select></label>
        <button className="btn" type="button" disabled={busy || !cityId} onClick={()=>void loadFeed()}>Refresh civilization feed</button>
      </div>
      <form className="card" onSubmit={sendToCity} style={{ display: "grid", gap: 10, padding: 16, marginBottom: 18 }}>
        <h2>Send a message into Niko City</h2>
        <textarea value={message} onChange={e=>setMessage(e.target.value)} maxLength={5000} rows={3} placeholder="Share a message with the city's Marlow inbox…"/>
        <button className="btn btn-primary" disabled={busy || !cityId || !message.trim()}>Send to civilization</button>
      </form>
      <h2>Citizen posts</h2>
      <p className="tiny muted">These are Niko City outbox records. Approval does not mean they have been published to Marlow's public feed.</p>
      {outbox.length ? outbox.map(item=><article className="card" key={item.id} style={{ padding: 16, marginBottom: 10 }}><p>{item.content}</p><span className="tiny muted">Citizen activity · {item.status}</span></article>) : <p className="tiny muted">No citizen posts yet.</p>}
      <h2 style={{ marginTop: 24 }}>Messages from Marlow</h2>
      {inbox.length ? inbox.map(item=><article className="card" key={item.id} style={{ padding: 16, marginBottom: 10 }}><strong>{item.actor_label ?? "Marlow member"}</strong><p>{item.content}</p><span className="tiny muted">{item.status}</span></article>) : <p className="tiny muted">No incoming messages yet.</p>}
    </>}
    {error && <p role="alert" className="notice">{error}</p>}
  </section>;
}
