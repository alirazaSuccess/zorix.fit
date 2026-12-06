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
     <button type="button" onClick={e=>move(e,-1)} aria-label="Previous product image" className="absolute inset-y-0 left-3 flex items-center opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100"><span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-black shadow-md transition-transform hover:scale-105"><ChevronLeft size={19} strokeWidth={2}/></span></button>
     <button type="button" onClick={e=>move(e,1)} aria-label="Next product image" className="absolute inset-y-0 right-3 flex items-center opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100"><span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-black shadow-md transition-transform hover:scale-105"><ChevronRight size={19} strokeWidth={2}/></span></button>
     <span className="absolute bottom-2 right-2 rounded-full bg-white/90 px-2 py-1 text-[9px] font-semibold text-[#302625] opacity-0 transition group-hover:opacity-100">{active+1}/{list.length}</span>
    </>}
   </div>
   <h3 className="text-sm font-semibold">{product.title}</h3>
   <p className="mt-1 text-xs text-[#76635e]">Rs. {Math.round((product.price_paisa||0)/100).toLocaleString("en-PK")}</p>
  </Link>
  <QuickAddButton product={{id:product.id,title:product.title,slug:product.slug,price_paisa:product.price_paisa,image_url:list[0]||product.image_url}}/>
 </article>;
}