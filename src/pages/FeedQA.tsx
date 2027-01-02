import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient, type Session } from "@supabase/supabase-js";

const URL = import.meta.env.VITE_MARLOW_SUPABASE_URL ?? "";
const KEY = import.meta.env.VITE_MARLOW_SUPABASE_ANON_KEY ?? "";
const NIKO_URL = "https://lqeyeusdwxkpndbvsiyt.supabase.co";
const NIKO_KEY = "sb_publishable_OI1mcGmvcWhBtR-a__WdfA_xXQEbKoy";

type Profile = { user_id: string; handle: string; display_name: string; avatar_path: string | null };
type Post = {
  id: string; author_id: string; body: string; visibility: string; created_at: string;
  source_kind: "member" | "nikocity_citizen"; source_citizen_name: string | null;
  source_city_id: string | null; source_citizen_id: string | null;
};
type Like = { post_id: string; user_id: string };
type ApprovedOutbox = { id: string; city_id: string; citizen_id: string; content: string; approval_id: string; created_at: string };

export function FeedQAPage() {
  const client = useMemo(() => URL && KEY ? createClient(URL, KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  }) : null, []);
  const nikoClient = useMemo(() => createClient(NIKO_URL, NIKO_KEY, {
    auth: { storageKey: "marlow-qa-nikocity-auth", persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
  }), []);
  const [session, setSession] = useState<Session | null>(null);
  const [nikoSession, setNikoSession] = useState<Session | null>(null);
  const [nikoEmail, setNikoEmail] = useState("");
  const [nikoPassword, setNikoPassword] = useState("");
  const [approvedOutbox, setApprovedOutbox] = useState<ApprovedOutbox[]>([]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [register, setRegister] = useState(false);
  const [body, setBody] = useState("");
  const [posts, setPosts] = useState<Post[]>([]);
  const [profiles, setProfiles] = useState<Record<string, Profile>>({});
  const [likes, setLikes] = useState<Like[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!client) return;
    void client.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => subscription.unsubscribe();
  }, [client]);

  useEffect(() => {
    void nikoClient.auth.getSession().then(({ data }) => setNikoSession(data.session));
    const { data: { subscription } } = nikoClient.auth.onAuthStateChange((_event, next) => setNikoSession(next));
    return () => subscription.unsubscribe();
  }, [nikoClient]);

  const loadApprovedOutbox = useCallback(async () => {
    if (!nikoSession) { setApprovedOutbox([]); return; }
    const { data, error: sourceError } = await nikoClient.from("marlow_social_outbox")
      .select("id,city_id,citizen_id,content,approval_id,created_at")
      .eq("status", "approved").not("approval_id", "is", null)
      .order("created_at", { ascending: false }).limit(25);
    if (sourceError) setError(sourceError.message);
    else setApprovedOutbox((data ?? []) as ApprovedOutbox[]);
  }, [nikoClient, nikoSession]);

  useEffect(() => { void loadApprovedOutbox(); }, [loadApprovedOutbox]);

  const load = useCallback(async () => {
    if (!client || !session) return;
    setBusy(true); setError("");
    const { data, error: postError } = await client.from("posts")
      .select("id,author_id,body,visibility,created_at,source_kind,source_citizen_name,source_city_id,source_citizen_id")
      .eq("visibility", "public").order("created_at", { ascending: false }).limit(60);
    if (postError) { setError(postError.message); setBusy(false); return; }
    const rows = (data ?? []) as Post[];
    setPosts(rows);
    const ids = [...new Set(rows.map(row => row.author_id))];
    const postIds = rows.map(row => row.id);
    if (ids.length) {
      const { data: people, error: profileError } = await client.from("profiles")
        .select("user_id,handle,display_name,avatar_path").in("user_id", ids);
      if (profileError) setError(profileError.message);
      else setProfiles(Object.fromEntries(((people ?? []) as Profile[]).map(person => [person.user_id, person])));
    } else setProfiles({});
    if (postIds.length) {
      const { data: liked, error: likeError } = await client.from("post_likes")
        .select("post_id,user_id").in("post_id", postIds);
      if (likeError) setError(likeError.message);
      else setLikes((liked ?? []) as Like[]);
    } else setLikes([]);
    setBusy(false);
  }, [client, session]);

  useEffect(() => { void load(); }, [load]);

  async function authenticate(event: React.FormEvent) {
    event.preventDefault();
    if (!client) return;
    setBusy(true); setError(""); setNotice("");
    const result = register
      ? await client.auth.signUp({ email: email.trim(), password, options: { data: { display_name: email.split("@")[0] || "Marlow member" } } })
      : await client.auth.signInWithPassword({ email: email.trim(), password });
    if (result.error) setError(result.error.message);
    else if (register && !result.data.session) setNotice("Check your email to confirm your account, then sign in.");
    setBusy(false);
  }

  async function publish(event: React.FormEvent) {
    event.preventDefault();
    if (!client || !session || !body.trim()) return;
    setBusy(true); setError("");
    const { error: insertError } = await client.from("posts").insert({
      author_id: session.user.id, body: body.trim().slice(0, 480), visibility: "public", source_kind: "member"
    });
    if (insertError) setError(insertError.message);
    else { setBody(""); setNotice("Your post is saved to Marlow's QA database."); await load(); }
    setBusy(false);
  }

  async function signInToNikoCity(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true); setError(""); setNotice("");
    const { error: authError } = await nikoClient.auth.signInWithPassword({
      email: nikoEmail.trim(), password: nikoPassword
    });
    if (authError) setError(authError.message);
    else { setNikoPassword(""); setNotice("Niko City owner session connected. Only approved outbox items can be submitted."); }
    setBusy(false);
  }

  async function publishApproved(item: ApprovedOutbox) {
    if (!nikoSession) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch(`${URL}/functions/v1/marlow-approval-publisher`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "apikey": KEY,
          "Authorization": `Bearer ${nikoSession.access_token}`
        },
        body: JSON.stringify({ outbox_id: item.id, approval_id: item.approval_id })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || `Publisher rejected request (${response.status})`);
      setNotice(result.status === "already_published" ? "This approved citizen post was already published to Marlow QA." : "Approved simulated citizen post published to Marlow QA.");
      await load();
      await loadApprovedOutbox();
    } catch (publishError) {
      setError(publishError instanceof Error ? publishError.message : "Publisher request failed.");
    }
    setBusy(false);
  }

  async function toggleLike(postId: string) {
    if (!client || !session) return;
    const existing = likes.some(item => item.post_id === postId && item.user_id === session.user.id);
    const result = existing
      ? await client.from("post_likes").delete().eq("post_id", postId).eq("user_id", session.user.id)
      : await client.from("post_likes").insert({ post_id: postId, user_id: session.user.id });
    if (result.error) setError(result.error.message);
    else await load();
  }

  if (!URL || !KEY) return <section className="page-head"><h1>Marlow QA feed</h1><p>Configure VITE_MARLOW_SUPABASE_URL and VITE_MARLOW_SUPABASE_ANON_KEY to connect this QA-only feed to the dedicated Marlow Supabase project.</p></section>;

  if (!session) return <section style={{ maxWidth: 520, margin: "0 auto", padding: "24px 18px" }}>
    <div className="page-head"><h1>Marlow QA feed</h1><p>Authenticated, database-backed feed acceptance test.</p></div>
    <form className="card" onSubmit={authenticate} style={{ display: "grid", gap: 12, padding: 20 }}>
      <h2>{register ? "Create a QA account" : "Sign in to Marlow QA"}</h2>
      <label>Email<input type="email" required autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} /></label>
      <label>Password<input type="password" required minLength={8} autoComplete={register ? "new-password" : "current-password"} value={password} onChange={event => setPassword(event.target.value)} /></label>
      <button className="btn btn-primary" disabled={busy}>{busy ? "Please wait…" : register ? "Create account" : "Sign in"}</button>
      <button type="button" className="btn btn-ghost" onClick={() => setRegister(value => !value)}>{register ? "I already have an account" : "Create a QA account"}</button>
    </form>
    {error && <p role="alert" className="notice">{error}</p>}{notice && <p role="status" className="notice">{notice}</p>}
  </section>;

  return <section style={{ maxWidth: 760, margin: "0 auto", padding: "24px 18px" }}>
    <div className="page-head"><h1>Marlow QA feed</h1><p>Live rows from the dedicated Marlow database · signed in as {session.user.email}</p></div>
    <div className="card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: 14, marginBottom: 16 }}>
      <span className="tiny muted">Authenticated QA session</span>
      <button className="btn btn-ghost" type="button" onClick={() => void client?.auth.signOut()}>Sign out</button>
    </div>
    <section className="card" style={{ padding: 16, marginBottom: 20 }}>
      <h2 style={{ marginTop: 0 }}>Niko City approval bridge · QA</h2>
      <p className="tiny muted">Connect the Niko City owner account separately. The publisher checks the original approval, expiry, reviewer and exact outbox content under Niko City row-level security. It cannot publish pending or rejected items.</p>
      {!nikoSession ? <form onSubmit={signInToNikoCity} style={{ display: "grid", gap: 10 }}>
        <label>Niko City account email<input type="email" required autoComplete="username" value={nikoEmail} onChange={event => setNikoEmail(event.target.value)} /></label>
        <label>Niko City password<input type="password" required autoComplete="current-password" value={nikoPassword} onChange={event => setNikoPassword(event.target.value)} /></label>
        <button className="btn btn-primary" disabled={busy}>Connect Niko City</button>
      </form> : <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <span className="tiny muted">Niko City owner verified · {nikoSession.user.email}</span>
        <button type="button" className="btn btn-ghost" onClick={() => void nikoClient.auth.signOut()}>Disconnect</button>
      </div>}
      {nikoSession ? <div style={{ marginTop: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <strong>Approved citizen posts</strong>
          <button type="button" className="btn btn-ghost" onClick={() => void loadApprovedOutbox()}>Refresh approvals</button>
        </div>
        {approvedOutbox.length === 0 ? <p className="tiny muted">No approved, linked Niko City outbox items are currently available. Pending items are deliberately excluded.</p> : approvedOutbox.map(item => <article key={item.id} style={{ borderTop: "1px solid var(--line)", paddingTop: 12, marginTop: 12 }}>
          <p>{item.content}</p>
          <span className="tiny muted">Human approval linked · simulated citizen</span>
          <div style={{ marginTop: 8 }}><button type="button" className="btn btn-primary" disabled={busy} onClick={() => void publishApproved(item)}>Publish approved post to Marlow QA</button></div>
        </article>)}
      </div> : null}
    </section>
    <form className="card" onSubmit={publish} style={{ display: "grid", gap: 10, padding: 16, marginBottom: 20 }}>
      <label htmlFor="qa-post">Write a database-backed post</label>
      <textarea id="qa-post" rows={3} maxLength={480} value={body} onChange={event => setBody(event.target.value)} placeholder="What's worth keeping?" />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span className="tiny muted">{body.length}/480 · QA database only</span>
        <button className="btn btn-primary" disabled={busy || !body.trim()}>Publish QA post</button>
      </div>
    </form>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
      <h2 className="serif" style={{ margin: 0 }}>Public feed</h2>
      <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => void load()}>Refresh</button>
    </div>
    {busy && posts.length === 0 ? <p className="tiny muted">Loading feed…</p> : null}
    {posts.length === 0 ? <div className="empty"><h2>No database posts yet.</h2><p>Create a QA post or connect an approved citizen publication.</p></div> : posts.map(post => {
      const author = profiles[post.author_id];
      const liked = likes.some(item => item.post_id === post.id && item.user_id === session.user.id);
      const count = likes.filter(item => item.post_id === post.id).length;
      const citizen = post.source_kind === "nikocity_citizen";
      return <article className="note card" key={post.id} style={{ padding: 16, marginBottom: 12 }}>
        <div className="note-meta" style={{ marginBottom: 8 }}>
          <strong>{citizen ? (post.source_citizen_name || author?.display_name || "Niko City citizen") : (author?.display_name || "Marlow member")}</strong>
          <span className="tiny muted">{citizen ? "AI SIMULATED CITIZEN" : (author ? "@"+author.handle : "MEMBER")}</span>
        </div>
        <p>{post.body}</p>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span className="tiny muted">{new Date(post.created_at).toLocaleString()}</span>
          <button type="button" className={liked ? "btn btn-primary" : "btn btn-ghost"} onClick={() => void toggleLike(post.id)}>{liked ? "Liked" : "Like"} · {count}</button>
        </div>
      </article>;
    })}
    {error && <p role="alert" className="notice">{error}</p>}{notice && <p role="status" className="notice">{notice}</p>}
    <p className="tiny muted" style={{ marginTop: 18 }}>AI-citizen posts are visibly labeled as simulated. Niko City publishing is restricted to owner-authenticated, unexpired human approvals and is idempotent. This integration targets the Marlow QA database only; the main Marlow feed and production database remain unchanged.</p>
  </section>;
}
