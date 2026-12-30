import { ImagePlus } from "lucide-react";
import { useState } from "react";
import { useMe, useSocial } from "../lib/store";
import { Avatar } from "./ui";
function fitPhoto(file:File){return new Promise<string>((resolve,reject)=>{const url=URL.createObjectURL(file),img=new Image();img.onload=()=>{const max=1200,scale=Math.min(1,max/Math.max(img.width,img.height)),canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));const ctx=canvas.getContext("2d");if(!ctx){URL.revokeObjectURL(url);reject(new Error("canvas"));return}ctx.drawImage(img,0,0,canvas.width,canvas.height);URL.revokeObjectURL(url);resolve(canvas.toDataURL("image/jpeg",.72))};img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error("image"))};img.src=url})}
export function Composer(){
 const me=useMe(),publish=useSocial(s=>s.publish);const[text,setText]=useState(""),[photo,setPhoto]=useState<string|null>(null),[photoError,setPhotoError]=useState(""),[busy,setBusy]=useState(false);
 const ready=text.trim().length>0||Boolean(photo);
 async function submit(){if(!ready||busy)return;setBusy(true);setPhotoError("");try{await publish(text,photo??undefined);setText("");setPhoto(null)}catch(e){setPhotoError(e instanceof Error?e.message:"Could not publish this note.")}finally{setBusy(false)}}
 if(!me)return null;
 return <form className="composer" onSubmit={e=>{e.preventDefault();void submit()}}>
  <Avatar person={me}/><div style={{flex:1,minWidth:0}}>
   <textarea id="composer" value={text} onChange={e=>setText(e.target.value.slice(0,480))} onKeyDown={e=>{if((e.metaKey||e.ctrlKey)&&e.key==="Enter"){e.preventDefault();void submit()}}} placeholder="What's worth keeping?" rows={3} aria-label="Write a note"/>
   {photo?<div className="preview-photo"><img src={photo} alt="Selected photo"/><button type="button" onClick={()=>setPhoto(null)}>Remove</button></div>:null}
   <div className="composer-bar"><div style={{display:"flex",alignItems:"center",gap:8,minWidth:0}}>
    <label className="file-btn"><ImagePlus size={16}/> Photo<input type="file" accept="image/*" onChange={e=>{const file=e.target.files?.[0];e.target.value="";if(!file)return;if(!file.type.startsWith("image/")){setPhotoError("Choose a photo.");return}void fitPhoto(file).then(setPhoto).catch(()=>setPhotoError("That photo couldn't be added."))}}/></label>
    <span className="tiny muted">{photoError||"Photos are stored privately."}</span>
   </div><div style={{display:"flex",alignItems:"center",gap:12}}><span className="tiny muted">{text.length}/480</span><button type="submit" className="btn btn-primary" disabled={!ready||busy}>{busy?"Posting…":"Post"}</button></div></div>
  </div>
 </form>
}
