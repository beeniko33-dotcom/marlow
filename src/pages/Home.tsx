import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Composer } from "../components/Composer";
import { Avatar, NoteList } from "../components/ui";
import { useMe, useSocial } from "../lib/store";
function RoomStrip(){const me=useMe(),people=useSocial(s=>s.people);if(!me)return null;const room=people.filter(p=>p.id!==me.id&&me.followingIds.includes(p.id));if(!room.length)return null;return <div className="room-strip" aria-label="In the room">{room.map(p=><Link key={p.id} to={`/u/${p.handle}`} className="room-chip"><Avatar person={p}/><span>{p.name.split(" ")[0]}</span></Link>)}</div>}
export function HomePage(){const me=useMe(),notes=useSocial(s=>s.notes);const[tab,setTab]=useState<"for-you"|"following">("for-you");const following=useMemo(()=>!me?[]:notes.filter(n=>me.followingIds.includes(n.authorId)||n.authorId===me.id),[me,notes]);return <><div className="page-head"><h1>Notes, not noise.</h1><p>A quiet room for short things worth keeping.</p></div><div className="tabs"><button type="button" className={`tab ${tab==="for-you"?"on":""}`} onClick={()=>setTab("for-you")}>For you</button><button type="button" className={`tab ${tab==="following"?"on":""}`} onClick={()=>setTab("following")}>Following</button></div><RoomStrip/><Composer/><NoteList notes={tab==="for-you"?notes:following}/></>}
