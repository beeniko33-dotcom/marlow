import { Bell, Bookmark, Building2, CircleUser, Compass, Feather, Home, LogOut, Mail } from "lucide-react";
import { ReactNode, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { signOut } from "../lib/auth";
import { useMe, useSocial } from "../lib/store";
import { Avatar, FollowButton } from "./ui";

function Rail() {
  const people = useSocial((s) => s.people);
  const me = useMe();
  if (!me) return null;
  const suggestions = people.filter((p) => p.id !== me.id && !me.followingIds.includes(p.id)).slice(0, 4);
  return <aside className="rail"><div className="card"><h2>Bring in</h2>
    {suggestions.map((person) => <div className="person-row" key={person.id}>
      <Link to={`/u/${person.handle}`}><Avatar person={person} /></Link>
      <div className="info"><Link to={`/u/${person.handle}`}><strong>{person.name}</strong></Link><span className="tiny muted">{person.city || "Marlow member"}</span></div>
      <FollowButton id={person.id} />
    </div>)}
    <Link to="/explore" className="tiny" style={{ color: "var(--primary)" }}>Explore</Link>
  </div></aside>;
}
export function Shell({ children }: { children: ReactNode }) {
  const location = useLocation();
  const me = useMe();
  const [signingOut, setSigningOut] = useState(false);
  const unreadAlerts = useSocial((s) => s.alerts.filter((a) => !a.read).length);
  const unreadMail = useSocial((s) => s.threads.filter((t) => t.unread > 0).length);
  if (!me) return null;
  const path = location.pathname;
  const home = path === "/", explore = path.startsWith("/explore"), messages = path.startsWith("/messages"), alerts = path.startsWith("/alerts"), saved = path.startsWith("/saved"), city = path.startsWith("/city"), you = path.startsWith(`/u/${me.handle}`);
  const item = (on: boolean) => `nav-item ${on ? "on" : ""}`;
  async function logout() { setSigningOut(true); try { await signOut(); } finally { setSigningOut(false); } }
  return <div className="app-shell">
    <aside className="side">
      <Link to="/" className="brand">Marlow</Link>
      <nav aria-label="Primary">
        <Link to="/" className={item(home)}><Home size={20}/> Home</Link>
        <Link to="/explore" className={item(explore)}><Compass size={20}/> Explore</Link>
        <Link to="/messages" className={item(messages)}><Mail size={20}/> Messages{unreadMail>0?<span className="badge">{unreadMail}</span>:null}</Link>
        <Link to="/alerts" className={item(alerts)}><Bell size={20}/> Alerts{unreadAlerts>0?<span className="badge">{unreadAlerts}</span>:null}</Link>
        <Link to="/saved" className={item(saved)}><Bookmark size={20}/> Saved</Link>
        <Link to="/city" className={item(city)}><Building2 size={20}/> Niko City</Link>
      </nav>
      <Link to="/" className="btn btn-primary" style={{marginTop:12}}><Feather size={16}/> Write a note</Link>
      <Link to={`/u/${me.handle}`} className={item(you)} style={{marginTop:"auto"}}>
        <Avatar person={me} size="sm"/><span style={{minWidth:0}}><strong style={{display:"block",overflow:"hidden",textOverflow:"ellipsis"}}>{me.name}</strong><span className="tiny muted">@{me.handle}</span></span>
      </Link>
      <button type="button" className="nav-item logout-button" onClick={() => void logout()} disabled={signingOut}><LogOut size={18}/>{signingOut?"Signing out…":"Sign out"}</button>
    </aside>
    <div className="main">
      <header className="mobile-top"><Link to="/" className="brand" style={{padding:0,fontSize:"1.6rem"}}>Marlow</Link><button type="button" aria-label="Sign out" onClick={() => void logout()} disabled={signingOut}><LogOut size={19}/></button></header>
      {children}
    </div>
    <Rail/>
    <nav className="dock" aria-label="Primary">
      <Link to="/" className={home?"on":""}><Home size={20}/>Home</Link><Link to="/explore" className={explore?"on":""}><Compass size={20}/>Explore</Link>
      <Link to="/messages" className={messages?"on":""}><Mail size={20}/>{unreadMail>0?<span className="dot"/>:null}Messages</Link>
      <Link to="/saved" className={saved?"on":""}><Bookmark size={20}/>Saved</Link><Link to="/city" className={city?"on":""}><Building2 size={20}/>City</Link><Link to={`/u/${me.handle}`} className={you?"on":""}><CircleUser size={20}/>You</Link>
    </nav>
  </div>;
}
