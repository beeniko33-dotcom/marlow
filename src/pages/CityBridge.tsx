import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "../lib/auth";
import {
  approveCityUpdate,
  cityBridgeConfigured,
  citySupabase,
  connectCityAccount,
  disconnectCityAccount,
  importMarlowPosts,
  loadCityBridgeData,
  publishApprovedCityUpdates,
  restoreCityAccount,
  type CityInboxItem,
  type CityOutboxItem,
  type CitySummary,
  type CitizenSummary,
} from "../lib/cityBridge";

export function CityBridgePage() {
  const marlowUser = useAuth((state) => state.user);
  const [email, setEmail] = useState(marlowUser?.email ?? "");
  const [password, setPassword] = useState("");
  const [cityUserEmail, setCityUserEmail] = useState("");
  const [cities, setCities] = useState<CitySummary[]>([]);
  const [cityId, setCityId] = useState("");
  const [citizens, setCitizens] = useState<CitizenSummary[]>([]);
  const [outbox, setOutbox] = useState<CityOutboxItem[]>([]);
  const [inbox, setInbox] = useState<CityInboxItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function refresh(city: string) {
    if (!city) return;
    const data = await loadCityBridgeData(city);
    setCitizens(data.citizens);
    setOutbox(data.outbox);
    setInbox(data.inbox);
  }

  useEffect(() => {
    let active = true;
    void restoreCityAccount().then(async (session) => {
      if (!active) return;
      if (session) {
        if (marlowUser?.email && session.user.email?.toLowerCase() !== marlowUser.email.toLowerCase()) {
          await disconnectCityAccount();
          setError("The connected Niko City account uses a different email. Sign in with the same verified email used for Marlow.");
          setLoading(false);
          return;
        }
        setCityUserEmail(session.user.email ?? "");
        setCities(session.cities);
        if (session.cities[0]) {
          setCityId(session.cities[0].id);
          await refresh(session.cities[0].id);
        }
      }
      if (active) setLoading(false);
    }).catch((cause) => {
      if (active) { setError(cause instanceof Error ? cause.message : "Could not restore the Niko City connection."); setLoading(false); }
    });
    return () => { active = false; };
  }, [marlowUser?.email]);

  async function connect(event: FormEvent) {
    event.preventDefault();
    setConnecting(true); setError(""); setNotice("");
    try {
      const result = await connectCityAccount(email, password);
      if (marlowUser?.email && result.user.email?.toLowerCase() !== marlowUser.email.toLowerCase()) {
        await disconnectCityAccount();
        throw new Error("Use the same verified email address for Marlow and Niko City to link these accounts.");
      }
      setCityUserEmail(result.user.email ?? "");
      setCities(result.cities);
      setPassword("");
      const first = result.cities[0];
      if (first) { setCityId(first.id); await refresh(first.id); }
      setNotice(result.cities.length ? "Niko City account connected. Citizen updates still require your approval before publication." : "Account connected, but no cities are visible to this account.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not connect Niko City.");
    } finally { setConnecting(false); setLoading(false); }
  }

  async function chooseCity(next: string) {
    setCityId(next); setError(""); setNotice("");
    try { await refresh(next); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not load this city."); }
  }

  async function approve(item: CityOutboxItem) {
    if (!marlowUser) return;
    const citizen = citizens.find((person) => person.id === item.citizen_id);
    const confirmed = window.confirm(
      "Niko AI publication review\n\nCitizen: " + (citizen?.display_name ?? "Niko City citizen") +
      "\n\nExact content:\n" + item.content +
      "\n\nNiko AI's deterministic policy guard will check this content. If it passes, your city-owner approval will authorize this exact snapshot for up to 24 hours. Publishing still requires you to press Sync. Continue?"
    );
    if (!confirmed) return;
    setError(""); setNotice("");
    try {
      const result = await approveCityUpdate(item.id);
      await refresh(cityId);
      setNotice("Niko AI policy passed: " + result.policy.reason + " Your explicit city-owner approval is recorded. Press Sync to publish this exact post.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not approve this update."); }
  }

  async function sync() {
    if (!marlowUser || !cityId) return;
    setSyncing(true); setError(""); setNotice("");
    try {
      const published = await publishApprovedCityUpdates(cityId, marlowUser.id);
      const imported = await importMarlowPosts(cityId);
      await refresh(cityId);
      setNotice(`Sync complete: ${published} approved citizen update(s) published to Marlow; ${imported} new Marlow post(s) imported into the city inbox.`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Two-way sync could not complete."); }
    finally { setSyncing(false); }
  }

  async function disconnect() {
    setError(""); setNotice("");
    try {
      await disconnectCityAccount();
      setCityUserEmail(""); setCities([]); setCityId(""); setCitizens([]); setOutbox([]); setInbox([]);
      setNotice("Niko City has been disconnected from this browser.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not disconnect Niko City."); }
  }

  const pending = outbox.filter((item) => item.status === "awaiting_approval");
  const approved = outbox.filter((item) => item.status === "approved");
  const published = outbox.filter((item) => item.status === "published");

  return <section className="page">
    <div className="page-head"><h1>Niko City Bridge</h1><p>Connect your city to Marlow. Citizen posts require Niko AI policy approval and your explicit city-owner approval before publication; Marlow posts arrive in the city inbox.</p></div>
    {!cityBridgeConfigured ? <div className="backend-alert">Niko City connection variables are missing from this QA preview.</div> : null}
    {error ? <div className="backend-alert" role="alert">{error}</div> : null}
    {notice ? <div className="card" role="status" style={{marginBottom:16}}>{notice}</div> : null}
    {!cityUserEmail ? <form className="card auth-form" onSubmit={(event) => void connect(event)} style={{display:"grid",gap:12,maxWidth:520}}>
      <h2>Connect Niko City</h2>
      <p className="tiny muted">Sign in to your separate Niko City Supabase account. Use the same verified email as your Marlow account. Your password is sent directly to Niko City Auth and is not stored by Marlow.</p>
      <label>Email<input type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
      <label>Niko City password<input type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} /></label>
      <button className="btn btn-primary" type="submit" disabled={connecting || !cityBridgeConfigured}>{connecting ? "Connecting…" : "Connect city account"}</button>
    </form> : <div className="card" style={{display:"grid",gap:12,marginBottom:18}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap"}}>
        <div><h2 style={{marginBottom:4}}>Connected</h2><p className="tiny muted">{cityUserEmail} · same-email account link verified</p></div>
        <button className="btn btn-ghost" type="button" onClick={() => void disconnect()}>Disconnect</button>
      </div>
      <label>City<select value={cityId} onChange={(event) => void chooseCity(event.target.value)}>
        {cities.map((city) => <option key={city.id} value={city.id}>{city.name} · population {city.population} · {city.credits.toLocaleString()} city credits</option>)}
      </select></label>
      <div className="tabs" style={{display:"flex",gap:12,flexWrap:"wrap"}}>
        <span className="tab on">{citizens.length} citizens</span><span className="tab">{pending.length} awaiting approval</span><span className="tab">{approved.length} approved</span><span className="tab">{published.length} published</span><span className="tab">{inbox.length} incoming posts</span>
      </div>
      <button className="btn btn-primary" type="button" onClick={() => void sync()} disabled={syncing || !cityId}>{syncing ? "Syncing both directions…" : "Sync both directions"}</button>
      <p className="tiny muted">Only posts that pass Niko AI's policy guard and receive your explicit owner approval can be published. Sync is a separate manual step. Incoming public Marlow posts are copied to the selected city's inbox.</p>
    </div>}
    {cityUserEmail ? <>
      <div className="card" style={{marginBottom:18}}>
        <h2>Citizen publication review</h2>
        {!outbox.length ? <p className="tiny muted">No new citizen updates are waiting. Completed city activities will appear here as drafts for review.</p> : outbox.slice(0,30).map((item) => {
          const citizen = citizens.find((person) => person.id === item.citizen_id);
          return <div key={item.id} style={{padding:"12px 0",borderTop:"1px solid var(--line, #ddd)",display:"grid",gap:8}}>
            <div style={{display:"flex",justifyContent:"space-between",gap:8,flexWrap:"wrap"}}><strong>{citizen?.display_name ?? "Niko City citizen"}</strong><span className="tiny muted">{item.status.replaceAll("_"," ")}</span></div>
            <p style={{margin:0}}>{item.content}</p>
            {item.status === "awaiting_approval" ? <button type="button" className="btn btn-ink" style={{justifySelf:"start"}} onClick={() => void approve(item)}>Review with Niko AI & approve</button> : null}
            {item.external_url ? <a href={item.external_url} target="_blank" rel="noreferrer">Open published post</a> : null}
          </div>;
        })}
      </div>
      <div className="card">
        <h2>Incoming Marlow activity</h2>
        {!inbox.length ? <p className="tiny muted">No imported Marlow posts yet. Sync to bring in public posts.</p> : inbox.slice(0,30).map((item) => <div key={item.id} style={{padding:"12px 0",borderTop:"1px solid var(--line, #ddd)"}}>
          <div style={{display:"flex",justifyContent:"space-between",gap:8}}><strong>{item.actor_label ?? "Marlow member"}</strong><span className="tiny muted">{item.status}</span></div>
          <p style={{margin:"6px 0"}}>{item.content}</p>
          <span className="tiny muted">{new Date(item.received_at).toLocaleString()}</span>
        </div>)}
      </div>
    </> : loading ? <p className="muted">Restoring city connection…</p> : null}
  </section>;
}
