import { useEffect } from "react";
import { Link } from "react-router-dom";
import { Avatar,RelativeTime } from "../components/ui";
import { alertSentence,personById,useMe,useSocial } from "../lib/store";
export function AlertsPage(){
 const alerts=useSocial(s=>s.alerts),people=useSocial(s=>s.people),me=useMe(),mark=useSocial(s=>s.markAlertsRead),respond=useSocial(s=>s.respondToFollowRequest);
 useEffect(()=>{void mark().catch(()=>undefined)},[mark]);
 const ordered=[...alerts].sort((a,b)=>b.createdAt-a.createdAt);
 return <><div className="page-head"><h1>Alerts</h1><p>Likes, replies, follows, and messages.</p></div>
 {!ordered.length?<div className="empty"><h2>Quiet for now.</h2><p>When the room responds, it will show here.</p></div>:ordered.map(a=>{const actor=personById(people,a.actorId);if(!actor)return null;return <div className="note" key={a.id} style={{display:"flex",gap:12,alignItems:"center"}}>
  <Link to={`/u/${actor.handle}`}><Avatar person={actor}/></Link>
  <div style={{minWidth:0,flex:1}}><p style={{margin:0}}>{alertSentence(a.kind,actor.name)}</p><RelativeTime ts={a.createdAt}/></div>
  {a.kind==="message"?<Link to={`/messages/${actor.handle}`} className="tiny">Open</Link>:a.noteId?<Link to={`/#note-${a.noteId}`} className="tiny">View</Link>:null}
  {a.kind==="follow_request"&&me?.pendingFollowerIds.includes(a.actorId)?<div style={{display:"flex",gap:6}}><button type="button" className="btn btn-primary" onClick={()=>void respond(a.actorId,true).catch(()=>undefined)}>Accept</button><button type="button" className="btn btn-ghost" onClick={()=>void respond(a.actorId,false).catch(()=>undefined)}>Decline</button></div>:null}
  {!a.read?<span className="badge">new</span>:null}
 </div>})}</>;
}
