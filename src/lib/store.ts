import { create } from "zustand";
import { supabase } from "./supabase";

export type Tone = "ink" | "copper" | "paper";
export type Person = { id:string; name:string; handle:string; bio:string; role:string; city:string; monogram:string; tone:Tone; followerIds:string[]; followingIds:string[]; pendingFollowingIds:string[]; pendingFollowerIds:string[]; visibility:"public"|"private" };
export type Plate = { kicker:string; line:string; place:string; tone:Tone };
export type Comment = { id:string; authorId:string; text:string; createdAt:number };
export type Note = { id:string; authorId:string; text:string; createdAt:number; image?:string; plate?:Plate; sourceLabel?:string; likedBy:string[]; repostedBy:string[]; savedBy:string[]; comments:Comment[] };
export type AlertKind = "like"|"reply"|"comment"|"follow"|"follow_request"|"repost"|"message";
export type RoomAlert = { id:string; actorId:string; kind:AlertKind; noteId?:string; createdAt:number; read:boolean };
export type DirectMessage = { id:string; fromId:string; text:string; createdAt:number };
export type Thread = { id:string; withId:string; unread:number; messages:DirectMessage[] };
type ProfilePatch = { name:string; handle:string; bio:string; city:string; role:string };
type SocialState = {
  userId:string|null; ready:boolean; loading:boolean; error:string; people:Person[]; notes:Note[]; alerts:RoomAlert[]; threads:Thread[];
  load:(userId:string)=>Promise<void>; publish:(text:string,image?:string)=>Promise<void>;
  toggleLike:(id:string)=>Promise<void>; toggleRepost:(id:string)=>Promise<void>; toggleSave:(id:string)=>Promise<void>;
  addComment:(id:string,text:string)=>Promise<void>; removeNote:(id:string)=>Promise<void>; toggleFollow:(id:string)=>Promise<void>;
  updateMe:(patch:ProfilePatch)=>Promise<{ok:boolean;handle:string}>; markAlertsRead:()=>Promise<void>; respondToFollowRequest:(actorId:string,accept:boolean)=>Promise<void>;
  sendDirect:(withId:string,text:string)=>Promise<void>; markThreadRead:(id:string)=>Promise<void>; clear:()=>void;
};
export function initials(name:string){return name.trim().split(/\s+/).slice(0,2).map(p=>p[0]?.toUpperCase()??"").join("")||"M"}
export function cleanHandle(value:string){return value.toLowerCase().replace(/[^a-z0-9_]/g,"").slice(0,20)}
export function shortTime(ts:number,now=Date.now()){const m=Math.floor(Math.max(0,now-ts)/60000);if(m<1)return"now";if(m<60)return `${m}m`;const h=Math.floor(m/60);if(h<24)return `${h}h`;const d=Math.floor(h/24);if(d<7)return `${d}d`;return new Date(ts).toLocaleDateString(undefined,{month:"short",day:"numeric"})}
export function alertSentence(kind:AlertKind,name:string){switch(kind){case"like":return `${name} liked your note`;case"reply":case"comment":return `${name} replied to your note`;case"follow":return `${name} followed you`;case"follow_request":return `${name} requested to follow you`;case"repost":return `${name} reposted your note`;case"message":return `${name} sent you a message`}}
export function personById(people:Person[],id:string){return people.find(p=>p.id===id)}
const throwIf=(error:{message:string}|null)=>{if(error){useSocial.setState({error:error.message});throw new Error(error.message)}};
function mapPerson(row:any,edges:any[]):Person{const name=row.display_name||"Marlow member";const tone=["ink","copper","paper"][String(row.user_id).charCodeAt(0)%3] as Tone;return{id:row.user_id,name,handle:row.handle,bio:row.bio??"",role:"",city:row.location??"",monogram:initials(name),tone,visibility:row.visibility==="private"?"private":"public",followerIds:edges.filter(e=>e.following_id===row.user_id&&e.status==="accepted").map(e=>e.follower_id),followingIds:edges.filter(e=>e.follower_id===row.user_id&&e.status==="accepted").map(e=>e.following_id),pendingFollowingIds:edges.filter(e=>e.follower_id===row.user_id&&e.status==="pending").map(e=>e.following_id),pendingFollowerIds:edges.filter(e=>e.following_id===row.user_id&&e.status==="pending").map(e=>e.follower_id)}}
function mapNote(row:any,likes:any[],comments:any[],saves:any[],reposts:any[],image?:string):Note{return{id:row.id,authorId:row.author_id,text:row.body??"",createdAt:Date.parse(row.created_at),image,sourceLabel:row.source_kind==="nikocity_citizen"?`Niko City citizen · ${row.source_citizen_name??"Resident"}`:undefined,likedBy:likes.filter(x=>x.post_id===row.id).map(x=>x.user_id),repostedBy:reposts.filter(x=>x.post_id===row.id).map(x=>x.user_id),savedBy:saves.filter(x=>x.post_id===row.id).map(x=>x.user_id),comments:comments.filter(x=>x.post_id===row.id).map(x=>({id:x.id,authorId:x.author_id,text:x.body,createdAt:Date.parse(x.created_at)}))}}
async function signedMedia(path:string|null){if(!path)return undefined;const {data,error}=await supabase.storage.from("marlow-media").createSignedUrl(path,3600);return error?undefined:data.signedUrl}
async function fetchSocial(userId:string){
 const [p,f,n,l,c,s,r,a,m]=await Promise.all([
  supabase.from("profiles").select("user_id,handle,display_name,bio,location,visibility"),
  supabase.from("follows").select("follower_id,following_id,status").or(`follower_id.eq.${userId},following_id.eq.${userId}`),
  supabase.from("posts").select("id,author_id,body,media_path,visibility,created_at,source_kind,source_citizen_name").order("created_at",{ascending:false}).limit(100),
  supabase.from("post_likes").select("post_id,user_id"),
  supabase.from("comments").select("id,post_id,author_id,body,created_at").order("created_at"),
  supabase.from("saved_posts").select("post_id,user_id").eq("user_id",userId),
  supabase.from("reposts").select("post_id,user_id"),
  supabase.from("notifications").select("id,actor_id,kind,post_id,created_at,read_at").order("created_at",{ascending:false}).limit(100),
  supabase.from("conversation_members").select("conversation_id,last_read_at").eq("user_id",userId)
 ]);
 for(const x of [p,f,n,l,c,s,r,a,m])throwIf(x.error);
 const profiles=p.data??[], edges=f.data??[], posts=n.data??[], likes=l.data??[], comments=c.data??[], saves=s.data??[], reposts=r.data??[];
 const people=profiles.map(row=>mapPerson(row,edges));
 if(!people.some(person=>person.id===userId))throw new Error("Your Marlow profile is not ready yet. Refresh in a moment.");
 const urls=await Promise.all(posts.map(row=>signedMedia(row.media_path)));
 const notes=posts.map((row,i)=>mapNote(row,likes,comments,saves,reposts,urls[i]));
 const alerts:RoomAlert[]=(a.data??[]).map(row=>({id:row.id,actorId:row.actor_id,kind:row.kind as AlertKind,noteId:row.post_id??undefined,createdAt:Date.parse(row.created_at),read:Boolean(row.read_at)}));
 const memberships=m.data??[], ids=memberships.map(x=>x.conversation_id);let threads:Thread[]=[];
 if(ids.length){const [members,messages]=await Promise.all([supabase.from("conversation_members").select("conversation_id,user_id,last_read_at").in("conversation_id",ids),supabase.from("messages").select("id,conversation_id,sender_id,body,created_at").in("conversation_id",ids).order("created_at")]);throwIf(members.error);throwIf(messages.error);
  threads=ids.flatMap(id=>{const own=memberships.find(x=>x.conversation_id===id),other=(members.data??[]).find(x=>x.conversation_id===id&&x.user_id!==userId);if(!other)return[];const rows=(messages.data??[]).filter(x=>x.conversation_id===id);const read=own?.last_read_at?Date.parse(own.last_read_at):0;return[{id,withId:other.user_id,unread:rows.filter(x=>x.sender_id!==userId&&Date.parse(x.created_at)>read).length,messages:rows.map(x=>({id:x.id,fromId:x.sender_id,text:x.body,createdAt:Date.parse(x.created_at)}))}]})
 }
 return{people,notes,alerts,threads}
}
export const useSocial=create<SocialState>((set,get)=>({
 userId:null,ready:false,loading:false,error:"",people:[],notes:[],alerts:[],threads:[],
 load:async userId=>{set({loading:true,error:""});try{set({...await fetchSocial(userId),userId,ready:true,loading:false,error:""})}catch(e){set({loading:false,error:e instanceof Error?e.message:"Unable to load Marlow."})}},
 publish:async(text,image)=>{const uid=get().userId;if(!uid)return;const body=text.trim().slice(0,480);let media_path:string|null=null;if(image?.startsWith("data:image/")){const blob=await(await fetch(image)).blob();media_path=`${uid}/${crypto.randomUUID()}.jpg`;const {error}=await supabase.storage.from("marlow-media").upload(media_path,blob,{contentType:"image/jpeg",upsert:false});throwIf(error)}if(!body&&!media_path)return;const {error}=await supabase.from("posts").insert({author_id:uid,body,media_path,visibility:"public"});throwIf(error);await get().load(uid)},
 toggleLike:async id=>{const uid=get().userId;if(!uid)return;const on=get().notes.find(n=>n.id===id)?.likedBy.includes(uid)??false;const q=on?await supabase.from("post_likes").delete().eq("post_id",id).eq("user_id",uid):await supabase.from("post_likes").insert({post_id:id,user_id:uid});throwIf(q.error);await get().load(uid)},
 toggleRepost:async id=>{const uid=get().userId;if(!uid)return;const on=get().notes.find(n=>n.id===id)?.repostedBy.includes(uid)??false;const q=on?await supabase.from("reposts").delete().eq("post_id",id).eq("user_id",uid):await supabase.from("reposts").insert({post_id:id,user_id:uid});throwIf(q.error);await get().load(uid)},
 toggleSave:async id=>{const uid=get().userId;if(!uid)return;const on=get().notes.find(n=>n.id===id)?.savedBy.includes(uid)??false;const q=on?await supabase.from("saved_posts").delete().eq("post_id",id).eq("user_id",uid):await supabase.from("saved_posts").insert({post_id:id,user_id:uid});throwIf(q.error);await get().load(uid)},
 addComment:async(id,text)=>{const uid=get().userId,body=text.trim().slice(0,240);if(!uid||!body)return;const {error}=await supabase.from("comments").insert({post_id:id,author_id:uid,body});throwIf(error);await get().load(uid)},
 removeNote:async id=>{const uid=get().userId;if(!uid)return;const {error}=await supabase.from("posts").delete().eq("id",id).eq("author_id",uid);throwIf(error);await get().load(uid)},
 toggleFollow:async id=>{const uid=get().userId;if(!uid||id===uid)return;const person=get().people.find(p=>p.id===id);if(!person)return;const {data,error:readError}=await supabase.from("follows").select("status").eq("follower_id",uid).eq("following_id",id).maybeSingle();throwIf(readError);if(data){const {error}=await supabase.from("follows").delete().eq("follower_id",uid).eq("following_id",id);throwIf(error)}else{const {error}=await supabase.from("follows").insert({follower_id:uid,following_id:id,status:person.visibility==="public"?"accepted":"pending"});throwIf(error)}await get().load(uid)},
 updateMe:async patch=>{const uid=get().userId,handle=cleanHandle(patch.handle);if(!uid||!handle)return{ok:false,handle:""};const {error}=await supabase.from("profiles").update({handle,display_name:patch.name.trim().slice(0,60),bio:patch.bio.trim().slice(0,160),location:patch.city.trim().slice(0,80)}).eq("user_id",uid);if(error){set({error:error.message});return{ok:false,handle:get().people.find(p=>p.id===uid)?.handle??""}}await get().load(uid);return{ok:true,handle}},
 markAlertsRead:async()=>{const uid=get().userId;if(!uid)return;const {error}=await supabase.from("notifications").update({read_at:new Date().toISOString()}).eq("recipient_id",uid).is("read_at",null);throwIf(error);await get().load(uid)},
 respondToFollowRequest:async(actorId,accept)=>{const uid=get().userId;if(!uid)return;const {error}=await supabase.from("follows").update({status:accept?"accepted":"rejected"}).eq("follower_id",actorId).eq("following_id",uid).eq("status","pending");throwIf(error);await get().load(uid)},
 sendDirect:async(withId,text)=>{const uid=get().userId,body=text.trim().slice(0,2000);if(!uid||!body||withId===uid)return;let conversationId=get().threads.find(t=>t.withId===withId)?.id;if(!conversationId){const {data,error}=await supabase.from("conversations").insert({created_by:uid,kind:"direct"}).select("id").single();throwIf(error);if(!data)throw new Error("Conversation could not be created.");conversationId=data.id;const {error:memberError}=await supabase.from("conversation_members").insert([{conversation_id:conversationId,user_id:uid},{conversation_id:conversationId,user_id:withId}]);throwIf(memberError)}const {error}=await supabase.from("messages").insert({conversation_id:conversationId,sender_id:uid,body});throwIf(error);await get().load(uid)},
 markThreadRead:async id=>{const uid=get().userId;if(!uid)return;const {error}=await supabase.from("conversation_members").update({last_read_at:new Date().toISOString()}).eq("conversation_id",id).eq("user_id",uid);throwIf(error);await get().load(uid)},
 clear:()=>set({userId:null,ready:false,loading:false,error:"",people:[],notes:[],alerts:[],threads:[]})
}));
export function useMe(){const uid=useSocial(s=>s.userId);return useSocial(s=>s.people.find(p=>p.id===uid))}
