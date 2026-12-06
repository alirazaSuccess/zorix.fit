"use client";
import {useState} from "react";
import {Check,ShoppingBag} from "lucide-react";
import {addCartItem} from "@/lib/cart";
export function QuickAddButton({product}:{product:{id:string;title:string;slug:string;price_paisa:number;image_url?:string}}){
 const [added,setAdded]=useState(false);
 function add(){addCartItem(product);setAdded(true);window.setTimeout(()=>setAdded(false),1600);}
 return <button type="button" onClick={add} aria-label={"Quick add "+product.title} className="mt-3 flex w-full items-center justify-center gap-2 border border-[#302625] bg-[#302625] px-3 py-3 text-[9px] font-bold uppercase tracking-[.16em] text-white transition hover:bg-[#b56d66] hover:border-[#b56d66]">{added?<><Check size={14}/> Added to bag</>:<><ShoppingBag size={14}/> Quick add</>}</button>;
}
