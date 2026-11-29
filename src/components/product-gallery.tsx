"use client";
import {useState} from "react";
import {ChevronLeft,ChevronRight} from "lucide-react";
type GalleryImage={id:string;delivery_url:string;alt_text?:string};
export function ProductGallery({images,title}:{images:GalleryImage[];title:string}){
 const [active,setActive]=useState(0);
 if(!images.length)return <div className="aspect-[3/4] bg-[#eee5df]"/>;
 const move=(direction:number)=>setActive(current=>(current+direction+images.length)%images.length);
 return <div className="min-w-0">
  <div className="group relative overflow-hidden bg-[#f2eeeb]">
   <div className="flex transition-transform duration-500 ease-[cubic-bezier(.22,.61,.36,1)]" style={{transform:"translateX(-"+(active*100)+"%)"}}>
    {images.map((img,i)=><div key={img.id} className="min-w-full"><img src={img.delivery_url} alt={img.alt_text||title+" image "+(i+1)} className="aspect-[3/4] w-full select-none object-cover" draggable={false}/></div>)}
   </div>
   {images.length>1&&<>
    <button type="button" onClick={()=>move(-1)} aria-label="Previous product image" className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-[#302625] shadow-md transition hover:bg-[#f52b91] hover:text-white"><ChevronLeft size={20}/></button>
    <button type="button" onClick={()=>move(1)} aria-label="Next product image" className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-[#302625] shadow-md transition hover:bg-[#f52b91] hover:text-white"><ChevronRight size={20}/></button>
    <span className="absolute bottom-3 right-3 rounded-full bg-white/90 px-3 py-1.5 text-[10px] font-semibold tracking-wider text-[#302625]">{active+1} / {images.length}</span>
   </>}
  </div>
  {images.length>1&&<div className="mt-3 flex gap-3 overflow-x-auto pb-2">{images.map((img,i)=><button key={img.id} type="button" onClick={()=>setActive(i)} aria-label={"Show product image "+(i+1)} aria-pressed={active===i} className={"w-[72px] shrink-0 overflow-hidden border-2 transition "+(active===i?"border-[#f52b91]":"border-transparent opacity-70 hover:opacity-100")}><img src={img.delivery_url} alt="" className="aspect-[3/4] w-full object-cover"/></button>)}</div>}
 </div>;
}