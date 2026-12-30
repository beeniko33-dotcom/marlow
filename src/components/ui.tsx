import { ReactNode, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { personById, shortTime, useMe, useSocial, type Note, type Person, type Plate } from "../lib/store";
import { Heart, MessageCircle, Repeat2, Bookmark } from "lucide-react";

export function Avatar({person,size="md"}:{person:Person;size?:"sm"|"md"|"lg"}) {
 return <span className={`avatar ${size} tone-${person.tone}`} aria-hidden>{person.monogram}</span>;
}
export function RelativeTime({ts}:{ts:number}) {
 const [label,setLabel]=useState(shortTime(ts));
 useEffect(()=>{const id=window.setInterval(()=>setLabel(shortTime(ts)),60000);return()=>window.clearInterval(id)},[ts]);
 return <time className="tiny muted" dateTime={new Date(ts).toISOString()}>{label}</time>;
}
export function FollowButton({id}:{id:string}) {
 const me=useMe(); const toggle=useSocial(s=>s.toggleFollow);
 const on=Boolean(me?.followingIds.includes(id)),requested=Boolean(me?.pendingFollowingIds.includes(id));
 return <button type="button" className={`btn ${on||requested?"btn-ghost":"btn-ink"}`} aria-pressed={on||requested} onClick={()=>void toggle(id).catch(()=>undefined)}>{on?"Following":requested?"Requested":"Follow"}</button>;
}
function PlateCard({plate}:{plate:Plate}) {
 return <figure className={`plate tone-${plate.tone}`}><figcaption className="kicker">{plate.kicker}</figcaption><p className="line">{plate.line}</p><p className="tiny" style={{opacity:.8}}>{plate.place}</p></figure>;
}
function Action({label,count,on,onClick,children}:{label:string;count:number;on:boolean;onClick:()=>void;children:ReactNode}) {
 return <button type="button" className={`action ${on?"on":""}`} aria-label={label} aria-pressed={on} onClick={onClick}>{children}{count>0?<span>{count}</span>:null}</button>;
}
export function PostCard({note}:{note:Note}) {
 const people=useSocial(s=>s.people), me=useMe();
 const toggleLike=useSocial(s=>s.toggleLike), toggleRepost=useSocial(s=>s.toggleRepost), toggleSave=useSocial(s=>s.toggleSave), addComment=useSocial(s=>s.addComment), removeNote=useSocial(s=>s.removeNote);
 const author=personById(people,note.authorId); const [open,setOpen]=useState(false),[draft,setDraft]=useState("");
 if(!author||!me)return null;
 const liked=note.likedBy.includes(me.id), reposted=note.repostedBy.includes(me.id), saved=note.savedBy.includes(me.id);
 const reposter=note.repostedBy[0]?personById(people,note.repostedBy[0]):undefined;
 return <article className="note" id={`note-${note.id}`}>
  {reposter?<p className="tiny muted" style={{display:"flex",alignItems:"center",gap:6,margin:"0 0 .5rem 3.5rem"}}><Repeat2 size={14}/>{reposter.id===me.id?"You reposted":`${reposter.name.split(" ")[0]} reposted`}</p>:null}
  <div className="note-top"><Link to={`/u/${author.handle}`}><Avatar person={author}/></Link>
   <div style={{minWidth:0,flex:1}}><div className="note-meta">
    <Link to={`/u/${author.handle}`} style={{fontWeight:500}}>{author.name}</Link><span className="tiny muted">@{author.handle}</span><span className="tiny muted">·</span><RelativeTime ts={note.createdAt}/>
    {author.id===me.id?<button type="button" className="tiny muted" style={{marginLeft:"auto"}} onClick={()=>void removeNote(note.id).catch(()=>undefined)}>Remove</button>:null}
   </div>
   {note.sourceLabel?<p className="tiny muted" style={{margin:".35rem 0 0"}}>{note.sourceLabel}</p>:null}
   {note.text?<p style={{margin:".35rem 0 0"}}>{note.text}</p>:null}
   {note.image?<img className="photo" src={note.image} alt={note.text?"":"Photo"}/>:note.plate?<PlateCard plate={note.plate}/>:null}
   <div className="note-actions">
    <Action label="Reply" count={note.comments.length} on={open} onClick={()=>setOpen(v=>!v)}><MessageCircle size={16}/></Action>
    <Action label="Repost" count={note.repostedBy.length} on={reposted} onClick={()=>void toggleRepost(note.id).catch(()=>undefined)}><Repeat2 size={16}/></Action>
    <Action label="Like" count={note.likedBy.length} on={liked} onClick={()=>void toggleLike(note.id).catch(()=>undefined)}><Heart size={16}/></Action>
    <Action label="Save" count={0} on={saved} onClick={()=>void toggleSave(note.id).catch(()=>undefined)}><Bookmark size={16}/></Action>
   </div>
   {open?<div>{note.comments.map(c=>{const who=personById(people,c.authorId);if(!who)return null;return <div className="comment" key={c.id}><Avatar person={who} size="sm"/><div><strong>{who.name}</strong> <span className="muted">{c.text}</span></div></div>})}
    <form className="reply-box" onSubmit={e=>{e.preventDefault();void addComment(note.id,draft).then(()=>setDraft("")).catch(()=>undefined)}}><input value={draft} onChange={e=>setDraft(e.target.value.slice(0,240))} placeholder="Write a reply" aria-label="Write a reply"/><button type="submit" className="btn btn-primary" disabled={!draft.trim()}>Reply</button></form>
   </div>:null}
  </div></div>
 </article>;
}
export function NoteList({notes}:{notes:Note[]}) {
 if(!notes.length)return <div className="empty"><h2>Nothing here yet.</h2><p>Write a note or follow someone in the room.</p></div>;
 return <>{notes.map(note=><PostCard key={note.id} note={note}/>)}</>;
}
