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
import { CityBridgePage } from "./pages/CityBridge";
function SessionApp(){
 const user=useAuth(s=>s.user),loading=useAuth(s=>s.loading),recovery=useAuth(s=>s.recovery),authError=useAuth(s=>s.error);
 const load=useSocial(s=>s.load),clear=useSocial(s=>s.clear),socialLoading=useSocial(s=>s.loading),socialError=useSocial(s=>s.error),ready=useSocial(s=>s.ready);
 useEffect(()=>{let dispose:(()=>void)|undefined;void initializeAuth().then(fn=>{dispose=fn});return()=>dispose?.()},[]);
 useEffect(()=>{if(!user||recovery){clear();return}void load(user.id);const channel=supabase.channel(`marlow-user-${user.id}`).on("postgres_changes",{event:"*",schema:"public",table:"messages"},()=>{void load(user.id)}).on("postgres_changes",{event:"*",schema:"public",table:"notifications",filter:`recipient_id=eq.${user.id}`},()=>{void load(user.id)}).subscribe();return()=>{void supabase.removeChannel(channel)}},[user?.id,recovery,clear,load]);
 if(loading)return <main className="auth-screen"><p className="muted">Opening your room…</p></main>;
 if(!user||recovery)return <AuthPage/>;
 if(socialLoading&&!ready)return <main className="auth-screen"><p className="muted">Loading your room…</p></main>;
 if(socialError&&!ready)return <main className="auth-screen"><section className="auth-card"><div className="brand auth-brand">Marlow</div><h1 className="serif">Your room couldn't load.</h1><p className="auth-error" role="alert">{socialError}</p><button className="btn btn-primary" type="button" onClick={()=>void load(user.id)}>Try again</button></section></main>;
 if(!ready)return <main className="auth-screen"><p className="muted">{authError||"Preparing your account…"}</p></main>;
 return <Shell>{socialError?<div className="backend-alert" role="alert">{socialError}</div>:null}<Routes><Route path="/" element={<HomePage/>}/><Route path="/explore" element={<ExplorePage/>}/><Route path="/alerts" element={<AlertsPage/>}/><Route path="/saved" element={<SavedPage/>}/><Route path="/messages" element={<MessagesPage/>}/><Route path="/messages/:handle" element={<ThreadPage/>}/><Route path="/u/:handle" element={<ProfilePage/>}/><Route path="/city" element={<CityBridgePage/>}/><Route path="*" element={<Navigate to="/" replace/>}/></Routes></Shell>;
}
export default function App(){return <SessionApp/>}
