"use client";
import {useState} from "react";
import {Check,ShoppingBag} from "lucide-react";
import {addCartItem} from "@/lib/cart";
export function ProductAddToCart({product}:{product:{id:string;title:string;slug:string;price_paisa:number;image_url?:string}}){
 const [added,setAdded]=useState(false);
 return <button type="button" onClick={()=>{addCartItem(product);setAdded(true);window.setTimeout(()=>setAdded(false),1800);}} className="mt-8 flex w-full items-center justify-center gap-3 bg-[#302625] px-7 py-5 text-[10px] font-bold uppercase tracking-[.2em] text-white transition hover:bg-[#b56d66]">{added?<><Check size={17}/> Added to bag</>:<><ShoppingBag size={17}/> Add to cart</>}</button>;
}
