"use client";
import Link from "next/link";
import {useState} from "react";
import {ChevronLeft,ChevronRight} from "lucide-react";
import {QuickAddButton} from "@/components/quick-add-button";
export function CollectionProductCard({product}:{product:any}){
 const images:string[]=(Array.isArray(product.images)?product.images:[]).filter((x:string)=>typeof x==="string"&&x.length);
 const list=images.length?images:product.image_url?[product.image_url]:[];
 const [active,setActive]=useState(0);
 const move=(e:React.MouseEvent,d:number)=>{e.preventDefault();e.stopPropagation();setActive(v=>(v+d+list.length)%list.length);};
 return <article className="group min-w-0">
  <Link href={"/products/"+product.slug} className="block">
   <div className="relative mb-3 aspect-[3/4] overflow-hidden bg-[#eee5df]">
    {list.map((src,i)=><img key={src+"-"+i} src={src} alt={product.title+" image "+(i+1)} className={"absolute inset-0 h-full w-full object-cover transition-opacity duration-500 "+(i===active?"opacity-100":"pointer-events-none opacity-0")}/>)}
    {list.length>1&&<>
     <button type="button" onClick={e=>move(e,-1)} aria-label="Previous product image" className="absolute inset-y-0 left-0 flex w-14 -translate-x-2 items-center justify-center border-r border-white/10 bg-gradient-to-r from-black/55 via-black/35 to-black/0 text-white opacity-0 shadow-[10px_0_28px_rgba(0,0,0,.22)] backdrop-blur-[2px] transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100 group-focus-within:translate-x-0 group-focus-within:opacity-100"><span className="flex h-11 w-9 items-center justify-center rounded-md border border-white/25 bg-black/25 shadow-[0_3px_14px_rgba(0,0,0,.25)] transition-colors hover:bg-black/55"><ChevronLeft size={21} strokeWidth={1.8}/></span></button>
     <button type="button" onClick={e=>move(e,1)} aria-label="Next product image" className="absolute inset-y-0 right-0 flex w-14 translate-x-2 items-center justify-center border-l border-white/10 bg-gradient-to-l from-black/55 via-black/35 to-black/0 text-white opacity-0 shadow-[-10px_0_28px_rgba(0,0,0,.22)] backdrop-blur-[2px] transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100 group-focus-within:translate-x-0 group-focus-within:opacity-100"><span className="flex h-11 w-9 items-center justify-center rounded-md border border-white/25 bg-black/25 shadow-[0_3px_14px_rgba(0,0,0,.25)] transition-colors hover:bg-black/55"><ChevronRight size={21} strokeWidth={1.8}/></span></button>
     <span className="absolute bottom-2 right-2 rounded-full bg-white/90 px-2 py-1 text-[9px] font-semibold text-[#302625] opacity-0 transition group-hover:opacity-100">{active+1}/{list.length}</span>
    </>}
   </div>
   <h3 className="text-sm font-semibold">{product.title}</h3>
   <p className="mt-1 text-xs text-[#76635e]">Rs. {Math.round((product.price_paisa||0)/100).toLocaleString("en-PK")}</p>
  </Link>
  <QuickAddButton product={{id:product.id,title:product.title,slug:product.slug,price_paisa:product.price_paisa,image_url:list[0]||product.image_url}}/>
 </article>;
}