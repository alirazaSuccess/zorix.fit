"use client";
import {useEffect,useState} from "react";
import GitHubAssetPicker from "@/components/admin/github-asset-picker";

type Section={id:string;section_type:string;title:string;subtitle:string;body:string;settings_json:string;is_visible:number;sort_order:number};
type PickerTarget="section"|"logo"|null;

function readSectionSettings(section:Section|null):Record<string,any>{
 if(!section)return {};
 try{return JSON.parse(section.settings_json||"{}");}catch{return {};}
}

export default function ThemeCustomizer(){
 const [sections,setSections]=useState<Section[]>([]);
 const [selected,setSelected]=useState<Section|null>(null);
 const [settings,setSettings]=useState<Record<string,string>>({});
 const [links,setLinks]=useState("[]");
 const [tab,setTab]=useState<"sections"|"header">("sections");
 const [device,setDevice]=useState<"desktop"|"mobile">("desktop");
 const [version,setVersion]=useState(0);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 const [pickerTarget,setPickerTarget]=useState<PickerTarget>(null);

 async function load(){
  setError("");
  try{
   const [c,s]=await Promise.all([
    fetch("/api/admin/content",{cache:"no-store"}).then(r=>r.json()),
    fetch("/api/admin/settings",{cache:"no-store"}).then(r=>r.json())
   ]);
   setSections(c.sections||[]);
   setSettings(s.data||{});
   setLinks(s.data?.header_links_json||"[]");
  }catch{setError("Unable to load theme settings.");}
 }
 useEffect(()=>{void load();},[]);

 function editSection(key:string,value:any){
  if(!selected)return;
  const updated={...selected,[key]:value};
  setSelected(updated);
  setSections(items=>items.map(x=>x.id===selected.id?updated:x));
 }

 function updateSectionImage(path:string){
  if(!selected)return;
  const parsed=readSectionSettings(selected);
  const updated={...selected,settings_json:JSON.stringify({...parsed,image_url:path},null,2)};
  setSelected(updated);
  setSections(items=>items.map(x=>x.id===selected.id?updated:x));
 }

 function applyPickedImages(paths:string[]){
  const path=paths[0];
  if(!path)return;
  if(pickerTarget==="section")updateSectionImage(path);
  if(pickerTarget==="logo")setSettings(old=>({...old,header_logo_url:path}));
  setPickerTarget(null);
 }

 async function save(){
  setBusy(true);setError("");setNotice("");
  try{
   if(tab==="header"){
    JSON.parse(links);
    const r=await fetch("/api/admin/settings",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({...settings,header_links_json:links})});
    if(!r.ok)throw new Error((await r.json()).error||"Header save failed.");
   }else if(selected){
    let parsed={};
    try{parsed=JSON.parse(selected.settings_json||"{}");}catch{throw new Error("Section settings JSON is invalid.");}
    const r=await fetch("/api/admin/content/sections",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:selected.id,title:selected.title,subtitle:selected.subtitle,body:selected.body,settingsJson:parsed,isVisible:!!selected.is_visible,sortOrder:Number(selected.sort_order)})});
    if(!r.ok)throw new Error((await r.json()).error||"Section save failed.");
   }
   setNotice("Saved. Preview refreshed with the published storefront.");
   setVersion(v=>v+1);
  }catch(e){setError(e instanceof Error?e.message:"Could not save changes.");}
  finally{setBusy(false);}
 }

 const sectionSettings=readSectionSettings(selected);
 const sectionImage=typeof sectionSettings.image_url==="string"?sectionSettings.image_url:"";

 return <div className="space-y-5">
  <div className="flex flex-wrap items-end justify-between gap-3">
   <div><p className="text-xs uppercase tracking-[.2em] text-[#ad6963]">Storefront theme</p><h1 className="text-3xl font-semibold">Customize website</h1><p className="mt-2 text-sm text-[#887a75]">Edit homepage sections and navigation alongside a storefront preview.</p></div>
   <button className="admin-button" disabled={busy} onClick={save}>{busy?"Saving…":"Save changes"}</button>
  </div>
  {error&&<p className="text-sm text-red-700">{error}</p>}
  {notice&&<p className="text-sm text-green-700">{notice}</p>}
  <div className="grid min-h-[760px] gap-4 xl:grid-cols-[280px_minmax(360px,1fr)_340px]">
   <aside className="admin-card space-y-4">
    <div className="flex gap-2">
     <button className={tab==="sections"?"admin-button":"admin-button-secondary"} onClick={()=>{setTab("sections");setSelected(null);}}>Sections</button>
     <button className={tab==="header"?"admin-button":"admin-button-secondary"} onClick={()=>setTab("header")}>Header</button>
    </div>
    {tab==="sections"?<div className="space-y-2">
     <p className="text-xs font-semibold uppercase tracking-wider text-[#887a75]">Homepage sections</p>
     {sections.slice().sort((a,b)=>a.sort_order-b.sort_order).map(x=><button key={x.id} onClick={()=>setSelected(x)} className={"w-full rounded-lg border p-3 text-left text-sm "+(selected?.id===x.id?"border-[#a66b63] bg-[#f7eeea]":"border-[#eee5df]")}><span className="block font-medium">{x.title||x.section_type}</span><span className="text-xs text-[#887a75]">{x.section_type} · {x.is_visible?"Visible":"Hidden"}</span></button>)}
    </div>:<div className="space-y-3">
     <p className="text-xs font-semibold uppercase tracking-wider text-[#887a75]">Navigation & header</p>
     {[["header_announcement","Announcement"],["header_logo","Logo text"]].map(([key,label])=><label key={key} className="block text-xs font-medium">{label}<input className="admin-input mt-1" value={settings[key]||""} onChange={e=>setSettings(v=>({...v,[key]:e.target.value}))}/></label>)}
     <div className="space-y-2 rounded-lg border border-[#eee5df] p-3">
      <label className="block text-xs font-medium">Logo image</label>
      {settings.header_logo_url&&<img src={settings.header_logo_url} alt="Header logo preview" className="max-h-16 max-w-full object-contain"/>}
      <button type="button" className="admin-button-secondary w-full" onClick={()=>setPickerTarget("logo")}>Choose from GitHub assets</button>
      <input className="admin-input" aria-label="Logo image URL" placeholder="Or paste image URL" value={settings.header_logo_url||""} onChange={e=>setSettings(v=>({...v,header_logo_url:e.target.value}))}/>
     </div>
     {[["header_home_label","Home label"],["header_home_link","Home URL"],["header_shop_label","Shop label"],["header_collections_label","Collections heading"],["header_pages_label","Pages label"]].map(([key,label])=><label key={key} className="block text-xs font-medium">{label}<input className="admin-input mt-1" value={settings[key]||""} onChange={e=>setSettings(v=>({...v,[key]:e.target.value}))}/></label>)}
     <label className="block text-xs font-medium">Custom links JSON<textarea className="admin-input mt-1 min-h-32 font-mono text-xs" value={links} onChange={e=>setLinks(e.target.value)}/></label>
     <p className="text-[11px] text-[#887a75]">Use a JSON array of label and URL objects. Collections and published pages are listed automatically in their menus.</p>
    </div>}
   </aside>

   <section className="admin-card flex min-w-0 flex-col gap-3">
    <div className="flex items-center justify-between"><strong className="text-sm">Live storefront preview</strong><div className="flex gap-2"><button className="admin-button-secondary" onClick={()=>setDevice("desktop")}>Desktop</button><button className="admin-button-secondary" onClick={()=>setDevice("mobile")}>Mobile</button><button className="admin-button-secondary" onClick={()=>setVersion(v=>v+1)}>Refresh</button></div></div>
    <div className="flex flex-1 justify-center overflow-hidden rounded-lg border bg-[#eee9e5] p-2"><iframe key={version} title="ZORIX storefront preview" src="/?theme-preview=1" className="h-[680px] bg-white" style={{width:device==="desktop"?"100%":"390px",maxWidth:"100%"}}/></div>
    <p className="text-[11px] text-[#887a75]">Preview shows the saved storefront. Save changes to publish and refresh this preview.</p>
   </section>

   <aside className="admin-card space-y-3">
    {tab==="sections"&&selected?<>
     <div><p className="text-xs uppercase tracking-wider text-[#ad6963]">Selected section</p><h2 className="text-lg font-semibold">{selected.section_type}</h2></div>
     {[["title","Heading"],["subtitle","Subheading"],["body","Text"]].map(([key,label])=><label key={key} className="block text-xs font-medium">{label}<textarea className="admin-input mt-1" rows={key==="body"?4:2} value={(selected as any)[key]||""} onChange={e=>editSection(key,e.target.value)}/></label>)}
     {(selected.section_type==="hero"||selected.section_type==="banner"||selected.section_type==="editorial")&&<div className="space-y-2 rounded-lg border border-[#eee5df] p-3">
      <div className="flex items-center justify-between gap-2"><label className="text-xs font-semibold">Section image / banner</label><span className="text-[10px] text-[#887a75]">GitHub assets</span></div>
      {sectionImage?<img src={sectionImage} alt="Selected section image" className="h-28 w-full rounded-md bg-[#f2ece7] object-cover"/>:<div className="flex h-24 items-center justify-center rounded-md bg-[#f6f1ed] text-xs text-[#887a75]">No image selected</div>}
      <button type="button" className="admin-button-secondary w-full" onClick={()=>setPickerTarget("section")}>Choose image from GitHub</button>
      <input className="admin-input" aria-label="Section image URL" placeholder="Or paste image URL" value={sectionImage} onChange={e=>updateSectionImage(e.target.value)}/>
      {sectionImage&&<button type="button" className="text-xs text-red-700 underline" onClick={()=>updateSectionImage("")}>Remove image</button>}
     </div>}
     <label className="block text-xs font-medium">Section order<input type="number" className="admin-input mt-1" value={selected.sort_order} onChange={e=>editSection("sort_order",Number(e.target.value))}/></label>
     <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!selected.is_visible} onChange={e=>editSection("is_visible",e.target.checked?1:0)}/> Show section</label>
     <label className="block text-xs font-medium">Advanced section settings (JSON)<textarea className="admin-input mt-1 min-h-40 font-mono text-xs" value={selected.settings_json||"{}"} onChange={e=>editSection("settings_json",e.target.value)}/></label>
    </>:tab==="sections"?<p className="text-sm text-[#887a75]">Select a section on the left to edit its content, visibility, order, image, buttons and settings.</p>:<div className="space-y-3 text-sm"><p className="font-semibold">Header controls</p><p>For menu dropdowns, edit the custom links JSON on the left. Use a custom URL or collection/page URL. Existing automatic collection and published-page menus remain available.</p><p className="text-xs text-[#887a75]">Advanced Dawn-style drag-and-drop blocks, unsaved draft rendering and full typography/layout controls still require further development.</p></div>}
   </aside>
  </div>
  {pickerTarget&&<GitHubAssetPicker multiple={false} initial={pickerTarget==="section"&&sectionImage?[sectionImage]:pickerTarget==="logo"&&settings.header_logo_url?[settings.header_logo_url]:[]} onClose={()=>setPickerTarget(null)} onApply={applyPickedImages}/>}
 </div>;
}
