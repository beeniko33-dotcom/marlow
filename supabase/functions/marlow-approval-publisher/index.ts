import { createClient } from "npm:@supabase/supabase-js@2";
const NIKO_URL = "https://lqeyeusdwxkpndbvsiyt.supabase.co";
const NIKO_KEY = "sb_publishable_OI1mcGmvcWhBtR-a__WdfA_xXQEbKoy";
const allow = new Set(["https://marlow-qa-git-feat-marlow-supabase-feed-qa-niko-fx.vercel.app","http://localhost:5173"]);
const cors = (o:string|null) => ({ "Access-Control-Allow-Origin": o && allow.has(o) ? o : "null", "Access-Control-Allow-Headers":"authorization,apikey,content-type", "Access-Control-Allow-Methods":"POST,OPTIONS", "Vary":"Origin", "Content-Type":"application/json" });
const reply = (s:number,b:Record<string,unknown>,o:string|null) => new Response(JSON.stringify(b),{status:s,headers:cors(o)});
const hash = async (s:string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s)))].map(x=>x.toString(16).padStart(2,"0")).join("");
Deno.serve(async req => {
 const o=req.headers.get("Origin"); if(req.method==="OPTIONS") return new Response("ok",{headers:cors(o)});
 if(req.method!=="POST") return reply(405,{error:"method_not_allowed"},o);
 if(o&&!allow.has(o)) return reply(403,{error:"origin_not_allowed"},o);
 const auth=req.headers.get("Authorization")??""; if(!auth.startsWith("Bearer ")) return reply(401,{error:"niko_city_session_required"},o);
 let b:any; try{b=await req.json()}catch{return reply(400,{error:"invalid_json"},o)}
 const id=String(b.outbox_id??""), aid=String(b.approval_id??"");
 const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
 if(!uuid.test(id)||!uuid.test(aid)) return reply(400,{error:"valid_ids_required"},o);
 const niko=createClient(NIKO_URL,NIKO_KEY,{global:{headers:{Authorization:auth}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data:u,error:ue}=await niko.auth.getUser(); if(ue||!u.user) return reply(401,{error:"invalid_niko_city_session"},o);
 const {data:x}=await niko.from("marlow_social_outbox").select("id,city_id,citizen_id,content,status,approval_id,approved_by").eq("id",id).eq("approval_id",aid).maybeSingle();
 if(!x) return reply(404,{error:"outbox_not_found_or_not_owned"},o);
 const {data:a}=await niko.from("city_approvals").select("id,city_id,action,payload,status,expires_at,resolved_by,resolved_at,policy_engine,policy_decision").eq("id",aid).eq("city_id",x.city_id).maybeSingle();
 if(!a) return reply(404,{error:"approval_not_found_or_not_owned"},o);
 const p=a.payload??{}, expiry=Date.parse(a.expires_at);
 const ok=a.status==="approved"&&a.action==="marlow_publish"&&expiry>Date.now()&&!!a.resolved_by&&!!a.resolved_at&&a.policy_engine==="niko_ai_policy_guard"&&a.policy_decision==="approved"&&x.approved_by===a.resolved_by&&p.outbox_id===x.id&&p.content===x.content&&String(p.citizen_id??"")===String(x.citizen_id??"")&&p.integration==="marlow"&&x.status==="approved";
 if(!ok) return reply(409,{error:"human_approval_not_valid",published:false,approval_status:a.status,outbox_status:x.status},o);
 if(!x.citizen_id) return reply(422,{error:"citizen_identity_required"},o);
 const {data:c}=await niko.from("citizens").select("id,display_name").eq("id",x.citizen_id).eq("city_id",x.city_id).maybeSingle();
 if(!c) return reply(404,{error:"citizen_not_found_or_not_owned"},o);
 const admin=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:r}=await admin.from("nikocity_publish_receipts").select("marlow_post_id").eq("source_outbox_id",id).maybeSingle();
 if(r) return reply(200,{status:"already_published",published:true,post_id:r.marlow_post_id},o);
 let {data:m}=await admin.from("nikocity_citizen_identity_map").select("marlow_author_id").eq("city_id",x.city_id).eq("citizen_id",c.id).maybeSingle();
 if(!m){
  const email="nikocity+"+c.id+"@marlow.invalid";
  const created=await admin.auth.admin.createUser({email,password:crypto.randomUUID()+crypto.randomUUID(),email_confirm:true,app_metadata:{identity_type:"nikocity_simulated_citizen",city_id:x.city_id,citizen_id:c.id},user_metadata:{display_name:c.display_name,simulated_identity:true}});
  let user=created.data.user;
  if(!user){const list=await admin.auth.admin.listUsers({page:1,perPage:1000});user=list.data.users.find(v=>v.email===email)??null;}
  if(!user) return reply(500,{error:"citizen_identity_provisioning_failed"},o);
  const author=user.id, handle="niko_"+c.id.replaceAll("-","").slice(0,12);
  const prof=await admin.from("profiles").upsert({user_id:author,handle,display_name:"Niko City · "+c.display_name,bio:"AI-simulated citizen identity. Not a human account.",visibility:"public"},{onConflict:"user_id"});
  if(prof.error) return reply(500,{error:"citizen_profile_failed"},o);
  await admin.from("nikocity_citizen_identity_map").upsert({city_id:x.city_id,citizen_id:c.id,marlow_author_id:author},{onConflict:"city_id,citizen_id",ignoreDuplicates:true});
  const mapped=await admin.from("nikocity_citizen_identity_map").select("marlow_author_id").eq("city_id",x.city_id).eq("citizen_id",c.id).single();
  if(mapped.error) return reply(500,{error:"identity_mapping_failed"},o); m=mapped.data;
 }
 let {data:post,error:pe}=await admin.from("posts").insert({author_id:m.marlow_author_id,body:x.content.slice(0,480),visibility:"public",source_kind:"nikocity_citizen",source_city_id:x.city_id,source_citizen_id:c.id,source_citizen_name:c.display_name,source_event_id:x.id}).select("id").single();
 if(pe){const prior=await admin.from("posts").select("id").eq("source_kind","nikocity_citizen").eq("source_event_id",x.id).maybeSingle();post=prior.data;if(!post)return reply(500,{error:"marlow_post_insert_failed"},o);}
 const saved=await admin.from("nikocity_publish_receipts").insert({source_outbox_id:x.id,source_approval_id:a.id,source_city_id:x.city_id,source_citizen_id:c.id,marlow_post_id:post.id,content_sha256:await hash(x.content),approved_by:a.resolved_by,approved_at:a.resolved_at});
 if(saved.error){const check=await admin.from("nikocity_publish_receipts").select("id").eq("source_outbox_id",x.id).maybeSingle();if(!check.data)return reply(202,{status:"receipt_reconciliation_required",published:true,post_id:post.id},o);}
 const xo=await niko.from("marlow_social_outbox").update({status:"published",external_post_id:post.id,published_at:new Date().toISOString()}).eq("id",x.id).eq("status","approved");
 // The source DB's AFTER UPDATE trigger marks the linked approval executed
 // in the same transaction after its publication receipt guard succeeds.
 return reply(201,{status:"published_to_marlow_qa",published:true,simulated_citizen:true,post_id:post.id,source_state_reconciled:!xo.error,source_update_error:xo.error?.message??null},o);
});