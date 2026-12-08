"use client";
import { useEffect, useState, type FormEvent } from "react";
import Image from "next/image";
import { isoToChicagoInput } from "@/lib/promotions/ticker-editor";
import type { AdminHomepageSlide, HomepageSlideInput } from "@/lib/homepage-slides/types";
const field = "mt-2 w-full rounded-xl border border-slate-300 bg-white p-3";
function fresh(): HomepageSlideInput { const today=isoToChicagoInput(new Date().toISOString()).slice(0,10); return {title:"",altText:"",buttonLabel:null,buttonHref:null,startDate:today,endDate:today,sortOrder:100,dwellSeconds:8,enabled:false}; }
function values(row: HomepageSlideInput): HomepageSlideInput { const {title,altText,buttonLabel,buttonHref,startDate,endDate,sortOrder,dwellSeconds,enabled}=row; return {title,altText,buttonLabel,buttonHref,startDate,endDate,sortOrder,dwellSeconds,enabled}; }
export default function HomepageSlidesEditor({onUnauthorized}:{onUnauthorized?:()=>void}) {
  const[items,setItems]=useState<AdminHomepageSlide[]>([]),[editing,setEditing]=useState<HomepageSlideInput&Partial<AdminHomepageSlide>>(fresh),[message,setMessage]=useState(""),[busy,setBusy]=useState(false),[loaded,setLoaded]=useState(false);
  const [view, setView] = useState<"saved" | "archived">("saved");
  const visibleItems = items.filter(item => Boolean(item.archivedAt) === (view === "archived"));
  function chooseView(next: "saved" | "archived") {
    if (next === view) return;
    setView(next);
    setEditing(next === "archived" ? items.find(item => item.archivedAt) ?? fresh() : fresh());
    setMessage("");
  }
  async function api(url:string,init?:RequestInit) { const response=await fetch(url,{...init,cache:"no-store"}); if(response.status===401)onUnauthorized?.(); const body=await response.json().catch(()=>({})); if(!response.ok)throw new Error(body.error??"Request failed."); return body; }
  async function load() { try {const body=await api("/api/admin/homepage-slides");setItems(body.slides??[]);setLoaded(true);}catch(error){setMessage(error instanceof Error?error.message:"Slides could not be loaded.");} }
  useEffect(()=>{void load();},[]);
  function update<K extends keyof HomepageSlideInput>(key:K,value:HomepageSlideInput[K]){setEditing(current=>({...current,[key]:value}));}
  async function save(event:FormEvent) {event.preventDefault();if(editing.archivedAt)return;setBusy(true);setMessage("");try{const body=await api(`/api/admin/homepage-slides${editing.id?`/${editing.id}`:""}`,{method:editing.id?"PATCH":"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(editing.id?{values:values(editing),expectedUpdatedAt:editing.updatedAt}:values(editing))});setEditing(body.slide);setMessage("Slide saved. Only enabled slides with images appear during their scheduled dates.");await load();}catch(error){setMessage(error instanceof Error?error.message:"Slide could not be saved.");}finally{setBusy(false);}}
  async function move(action: "archive" | "restore") {
    if (!editing.id || !editing.updatedAt) return;
    setBusy(true);
    setMessage("");
    try {
      const { slide }: { slide: AdminHomepageSlide } = await api(`/api/admin/homepage-slides/${editing.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, expectedUpdatedAt: editing.updatedAt }),
      });
      setItems(current => current.map(item => item.id === slide.id ? slide : item));
      setEditing(slide);
      setView(action === "archive" ? "archived" : "saved");
      setMessage(action === "archive" ? "Slide archived. Its saved artwork and settings are kept."
        : "Restored as a disabled draft. Review the dates, then enable and save when ready.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Slide could not be moved.");
    } finally { setBusy(false); }
  }
  async function removeArchived() {
    if (!editing.id || !editing.updatedAt || !editing.archivedAt) return;
    if (!window.confirm(`Permanently delete “${editing.title}”? You will not be able to restore this slide.`)) return;
    const id = editing.id;
    setBusy(true);
    setMessage("");
    try {
      await api(`/api/admin/homepage-slides/${id}`, {
        method: "DELETE", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expectedUpdatedAt: editing.updatedAt }),
      });
      setItems(current => current.filter(item => item.id !== id));
      setEditing(items.find(item => item.id !== id && item.archivedAt) ?? fresh());
      setMessage("Archived slide permanently deleted.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Archived slide could not be deleted.");
    } finally { setBusy(false); }
  }
  async function upload(file:File) {
    if(!editing.id||!editing.updatedAt||editing.archivedAt)return;
    if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size<1||file.size>10*1024*1024){setMessage("Use a JPEG, PNG, or WebP image, 10 MB or smaller.");return;}
    setBusy(true);setMessage("Uploading image…");
    try {
      const saved=await api(`/api/admin/homepage-slides/${editing.id}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({values:values({...editing,enabled:editing.imageUrl?editing.enabled:false}),expectedUpdatedAt:editing.updatedAt})});setEditing(saved.slide);
      const url=`/api/admin/homepage-slides/${editing.id}/upload`;
      const prepared=await api(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({type:file.type,size:file.size})});
      const sent=await fetch(prepared.signedUrl,{method:"PUT",headers:{"Content-Type":file.type},body:file});if(!sent.ok)throw new Error("Image upload failed. Your previous image is unchanged.");
      const result=await api(url,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({path:prepared.path,expectedUpdatedAt:saved.slide.updatedAt})});setEditing(result.slide);setMessage("Image attached. Enable and save the slide when ready.");await load();
    }catch(error){setMessage(error instanceof Error?error.message:"Image upload failed.");}finally{setBusy(false);}
  }
  return <section aria-labelledby="homepage-slides-heading" className="mt-8 rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm sm:p-9"><h2 id="homepage-slides-heading" className="text-3xl font-black">Homepage Slideshow</h2><p className="mt-3 text-slate-600">Upload your designed images. Each enabled slide starts at 12:01 a.m. on its start date and stops at 11:59 p.m. on its stop date, America/Chicago (Central Time). Slides rotate in display order.</p><div className="mt-6 grid gap-7 lg:grid-cols-[.65fr_1.35fr]"><aside className="space-y-3"><div role="group" aria-label="Slide lists" className="flex flex-wrap gap-2">{(["saved", "archived"] as const).map(list => <button type="button" key={list} aria-pressed={view===list} disabled={busy} onClick={()=>chooseView(list)} className="rounded-xl border border-slate-300 px-3 py-2 font-bold aria-pressed:bg-slate-950 aria-pressed:text-white">{list==="saved"?"Saved slides":"Archived"} ({items.filter(item=>Boolean(item.archivedAt)===(list==="archived")).length})</button>)}</div>{view==="saved"&&<button type="button" disabled={busy} onClick={()=>{setEditing(fresh());setMessage("");}} className="w-full rounded-xl bg-slate-950 p-3 font-black text-white">Add slide</button>}{!loaded&&<p>Loading saved slides…</p>}{loaded&&!visibleItems.length&&<p>{view==="saved"?"No saved slides yet.":"No archived slides yet."}</p>}{visibleItems.map(item=><button type="button" disabled={busy} key={item.id} onClick={()=>{setEditing(item);setMessage("");}} aria-pressed={editing.id===item.id} className="w-full rounded-xl border border-slate-200 p-4 text-left"><strong className="block">{item.title}</strong><span className="mt-1 block text-sm">{item.archivedAt?"Archived":!item.enabled?"Disabled":!item.imageUrl?"Needs image":Date.now()<Date.parse(item.startsAt)?"Scheduled":Date.now()>=Date.parse(item.endsAt)?"Ended":"Live"} · Order {item.sortOrder}</span><span className="block text-sm">{item.startDate} to {item.endDate} · {item.dwellSeconds}s</span></button>)}</aside>{view==="archived"&&!editing.id?<p className="text-slate-600">Archived slides stay off the homepage until you restore, schedule and enable them.</p>:<form onSubmit={save} className="space-y-5"><fieldset disabled={busy||Boolean(editing.archivedAt)} className="space-y-5 disabled:opacity-60"><legend className="mb-4 text-xl font-black">{editing.archivedAt?"Archived slide":editing.id?"Edit slide":"Create draft slide"}</legend><label className="block font-bold">Internal slide title<input required maxLength={120} className={field} value={editing.title} onChange={e=>update("title",e.target.value)}/></label><label className="block font-bold">Image description (accessible alternative)<textarea required maxLength={500} rows={3} className={field} value={editing.altText} onChange={e=>update("altText",e.target.value)}/><span className="text-sm font-normal text-slate-600">Summarize important wording and offers in the image for visitors who cannot see it.</span></label><div className="grid gap-4 sm:grid-cols-2"><label className="font-bold">Start date<input required type="date" className={field} value={editing.startDate} onChange={e=>update("startDate",e.target.value)}/></label><label className="font-bold">Stop date<input required type="date" min={editing.startDate} className={field} value={editing.endDate} onChange={e=>update("endDate",e.target.value)}/></label><label className="font-bold">Button label (optional)<input maxLength={80} className={field} value={editing.buttonLabel??""} onChange={e=>update("buttonLabel",e.target.value||null)}/></label><label className="font-bold">Button destination (optional)<input placeholder="/equipment/yarbo" maxLength={1000} className={field} value={editing.buttonHref??""} onChange={e=>update("buttonHref",e.target.value||null)}/><span className="text-sm font-normal">Internal site path only.</span></label><label className="font-bold">Display order<input required type="number" min={0} max={100000} step={1} className={field} value={editing.sortOrder} onChange={e=>update("sortOrder",Number(e.target.value))}/></label><label className="font-bold">Seconds on screen: <output>{editing.dwellSeconds}</output><input type="range" min={4} max={30} step={1} className="mt-5 w-full" value={editing.dwellSeconds} onChange={e=>update("dwellSeconds",Number(e.target.value))}/><span className="text-sm font-normal">4–30 seconds per slide; default 8.</span></label></div>{editing.imageUrl&&<Image src={editing.imageUrl} alt={editing.altText} width={1280} height={720} unoptimized className="max-h-80 w-full rounded-xl bg-slate-100 object-contain"/>}{editing.id&&!editing.archivedAt?<label className="block font-bold">{editing.imageUrl?"Replace image":"Upload image"}<input type="file" accept="image/jpeg,image/png,image/webp" className={field} onChange={e=>{const file=e.target.files?.[0];if(file)void upload(file);e.target.value="";}}/><span className="text-sm font-normal">JPEG, PNG, or WebP, up to 10 MB. For the best fit, use 2:1 artwork (for example, 2400 × 1200 pixels). The whole image stays visible on desktop and mobile.</span></label>:!editing.id?<p className="rounded-xl bg-slate-100 p-3">Save this draft first, then upload your image.</p>:null}<label className="flex items-center gap-3 font-bold"><input type="checkbox" checked={editing.enabled} disabled={!editing.imageUrl} onChange={e=>update("enabled",e.target.checked)}/>Enabled during scheduled dates</label></fieldset>{!editing.archivedAt&&<button type="submit" disabled={busy} className="rounded-xl bg-emerald-700 px-5 py-3 font-black text-white">{busy?"Working…":"Save slide"}</button>}{editing.id&&<div className="rounded-xl bg-slate-100 p-4"><p className="mb-3 text-sm text-slate-700">{editing.archivedAt?"Restoring keeps the original dates and artwork, but leaves the slide disabled.":"Archiving hides the saved slide without deleting it. Save any edits you want to keep before archiving."}</p><button type="button" disabled={busy} className="rounded-xl border border-slate-400 px-4 py-2 font-bold" onClick={()=>void move(editing.archivedAt?"restore":"archive")}>{editing.archivedAt?"Restore as draft":"Archive slide"}</button>{editing.archivedAt&&<button type="button" disabled={busy} className="ml-2 rounded-xl border border-red-300 px-4 py-2 font-bold text-red-800" onClick={()=>void removeArchived()}>Permanently delete</button>}</div>}</form>}</div>{message&&<p role="status" className="mt-4 font-bold">{message}</p>}</section>;
}
