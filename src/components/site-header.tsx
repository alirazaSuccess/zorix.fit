"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {Heart,Menu,Search,ShoppingBag,X,ChevronDown} from "lucide-react";
type MenuLink={id?:string;label:string;url:string;children?:MenuLink[]};
type NavData={settings?:Record<string,string>;collections?:{title:string;slug:string;description?:string}[];pages?:{title:string;slug:string}[]};
export function SiteHeader(){
 const [menuOpen,setMenuOpen]=useState(false),[shopOpen,setShopOpen]=useState(false),[pagesOpen,setPagesOpen]=useState(false),[customOpenId,setCustomOpenId]=useState<string|null>(null),[nav,setNav]=useState<NavData>({}),[cartCount,setCartCount]=useState(0);
 useEffect(()=>{fetch("/api/storefront/navigation",{cache:"no-store"}).then(r=>r.json()).then(setNav).catch(()=>{});const sync=()=>{try{const items=JSON.parse(localStorage.getItem("zorix_cart")||"[]");setCartCount(Array.isArray(items)?items.reduce((n:any,x:any)=>n+(Number(x.quantity)||0),0):0);}catch{setCartCount(0);}};sync();window.addEventListener("zorix-cart-change",sync);window.addEventListener("storage",sync);return()=>{window.removeEventListener("zorix-cart-change",sync);window.removeEventListener("storage",sync);};},[]);
 useEffect(()=>{if(!menuOpen)return;const previous=document.body.style.overflow;document.body.style.overflow="hidden";return()=>{document.body.style.overflow=previous;};},[menuOpen]);
 const cfg=nav.settings||{};
 let customLinks:MenuLink[]=[];try{const raw=JSON.parse(cfg.header_links_json||"[]");if(Array.isArray(raw))customLinks=raw.filter((x:any)=>x&&typeof x.label==="string"&&typeof x.url==="string").map((x:any)=>({...x,children:Array.isArray(x.children)?x.children.filter((c:any)=>c&&typeof c.label==="string"&&typeof c.url==="string"):[]})).slice(0,12);}catch{}
 const collections=nav.collections||[],pages=nav.pages||[];
 const logo=cfg.header_logo||"ZORIX",announcement=cfg.header_announcement||"A little luxury in your everyday · Discover the ZORIX edit";
 const shopLabel=cfg.header_shop_label||"Shop",pagesLabel=cfg.header_pages_label||"Pages",collectionsLabel=cfg.header_collections_label||"Collections";
 const showSearch=cfg.header_show_search!=="false",showAccount=cfg.header_show_account!=="false",showCart=cfg.header_show_cart!=="false";
 const homeLink=cfg.header_home_link||"/",homeLabel=cfg.header_home_label||"Home",logoUrl=cfg.header_logo_url||"";
 const groups=[{title:"Bra By Fabric",items:collections.filter(c=>/(cotton|jersey|net|embroider|foam|activewear)/i.test(c.title+" "+c.slug))},{title:"Bra By Occasion",items:collections.filter(c=>/(bridal|everyday|daily|occasion|night)/i.test(c.title+" "+c.slug))},{title:"Bra By Brand",items:collections.filter(c=>!/(cotton|jersey|net|embroider|foam|bridal|everyday|daily|occasion|night)/i.test(c.title+" "+c.slug))}].filter(g=>g.items.length);
 const shopMenu=<div className={"absolute left-1/2 top-full z-50 w-[min(1100px,calc(100vw-32px))] -translate-x-1/2 border border-[#eee7e3] bg-white px-8 py-7 shadow-xl "+(shopOpen?"block":"hidden")}><div className="grid gap-10 md:grid-cols-3">{(groups.length?groups:[{title:"Shop Collections",items:collections}]).map(g=><div key={g.title}><h3 className="mb-4 inline-block border-b border-[#f52b91] pb-2 text-sm font-bold normal-case tracking-normal text-[#242333]">{g.title}</h3><div className="grid gap-3">{g.items.map(c=><Link key={c.slug} href={"/collections/"+c.slug} className="text-sm font-normal normal-case tracking-normal text-[#4c4b5a] transition-colors hover:text-[#ed278c]">{c.title}</Link>)}</div></div>)}</div><div className="mt-6 flex justify-center gap-8 border-t border-[#eee7e3] pt-5"><Link href="/shop" onClick={()=>setShopOpen(false)} className="text-[10px] font-bold uppercase tracking-[.16em] text-[#302625] hover:text-[#d91d79]">Shop All →</Link><Link href="/collections" onClick={()=>setShopOpen(false)} className="text-[10px] font-bold uppercase tracking-[.16em] text-[#d91d79] hover:underline">View All Collections →</Link></div></div>
 const pageMenu=<div className="absolute left-0 top-full z-50 hidden min-w-56 border border-[#e9dfd9] bg-[#fbf8f5] p-5 shadow-xl group-hover:block group-focus-within:block"><p className="mb-2 text-[9px] uppercase tracking-widest text-[#ad6963]">Store pages</p>{pages.map(p=><Link key={p.slug} href={"/"+p.slug} className="block py-2 text-xs hover:text-[#a65b55]">{p.title}</Link>)}{!pages.length&&<Link href="/about" className="block py-2 text-xs">Our story</Link>}</div>;
 return <>
 {announcement.trim()&&<div className="bg-[#302625] px-4 py-2.5 text-center text-[9px] font-medium uppercase tracking-[.22em] text-[#f8eee9] sm:text-[10px]">{announcement}</div>}
 <header className="sticky top-0 z-40 border-b border-[#e9dfd9] bg-white">
  <div className="container-shell relative grid h-[76px] grid-cols-[1fr_auto_1fr] items-center">
   <button className="md:hidden" aria-label={menuOpen?"Close navigation":"Open navigation"} aria-expanded={menuOpen} onClick={()=>setMenuOpen(!menuOpen)}>{menuOpen?<X size={21}/>:<Menu size={21}/>}</button>
   <nav className="hidden min-w-0 items-center gap-5 whitespace-nowrap text-[10px] font-semibold uppercase tracking-[.14em] md:flex lg:gap-6" aria-label="Main navigation">
    <Link href={homeLink} className="transition hover:text-[#a65b55]">{homeLabel}</Link>
    <div><button type="button" aria-expanded={shopOpen} aria-controls="desktop-shop-menu" onClick={()=>setShopOpen(v=>!v)} className="flex items-center gap-1 py-6 text-inherit transition hover:text-[#a65b55]">{shopLabel}<ChevronDown size={12} className={"transition-transform duration-200 "+(shopOpen?"rotate-180":"")}/></button><div id="desktop-shop-menu">{shopMenu}</div></div>
    <div className="group relative"><span tabIndex={0} className="flex cursor-pointer items-center gap-1 py-6 transition hover:text-[#a65b55]">{pagesLabel}<ChevronDown size={12}/></span>{pageMenu}</div>
    {customLinks.map((l,i)=><div key={l.id||i} className="group relative"><Link href={l.url} className="flex items-center gap-1 transition hover:text-[#a65b55]">{l.label}{!!l.children?.length&&<ChevronDown size={11}/>}</Link>{!!l.children?.length&&<div className="absolute left-0 top-full z-50 hidden min-w-52 border border-[#e9dfd9] bg-white p-4 shadow-xl group-hover:block group-focus-within:block">{l.children.map((child,j)=><Link key={child.id||j} href={child.url} className="block whitespace-nowrap py-2 text-xs font-medium normal-case tracking-normal text-[#4c4b5a] hover:text-[#a65b55]">{child.label}</Link>)}</div>}</div>)}
   </nav>
   <Link href={homeLink} className="justify-self-center text-[27px] font-extrabold tracking-[.22em]" aria-label="ZORIX home">{logoUrl?<img src={logoUrl} alt={logo} className="max-h-12 max-w-36 object-contain"/>:<>{logo}<span className="text-[#b56d66]">.</span></>}</Link>
   <div className="flex items-center justify-self-end gap-4 sm:gap-5">{showSearch&&<Link href="/shop" aria-label="Search products"><Search size={19} strokeWidth={1.5}/></Link>}{showAccount&&<Link href="/account" aria-label="Account" className="hidden sm:block"><Heart size={19} strokeWidth={1.5}/></Link>}{showCart&&<Link href="/cart" aria-label="Shopping bag" className="relative"><ShoppingBag size={19} strokeWidth={1.5}/><span className="absolute -right-2 -top-2 flex h-4 w-4 items-center justify-center rounded-full bg-[#b56d66] text-[9px] text-white">{cartCount}</span></Link>}</div>
  </div>
  {menuOpen&&<div className="fixed inset-0 z-[70] md:hidden" role="dialog" aria-modal="true" aria-label="Mobile navigation">
   <button type="button" aria-label="Close navigation overlay" className="absolute inset-0 h-full w-full cursor-default bg-black/45 backdrop-blur-[1px]" onClick={()=>setMenuOpen(false)}/>
   <nav className="absolute inset-y-0 left-0 flex w-[min(88vw,390px)] flex-col overflow-hidden border-r border-[#e9dfd9] bg-[#fbf8f5] shadow-2xl" aria-label="Mobile navigation drawer">
    <div className="flex h-[76px] shrink-0 items-center justify-between border-b border-[#e9dfd9] bg-white px-6">
     <Link href={homeLink} onClick={()=>setMenuOpen(false)} className="text-[23px] font-extrabold tracking-[.2em]" aria-label="ZORIX home">{logoUrl?<img src={logoUrl} alt={logo} className="max-h-11 max-w-32 object-contain"/>:<>{logo}<span className="text-[#b56d66]">.</span></>}</Link>
     <button type="button" aria-label="Close navigation" onClick={()=>setMenuOpen(false)} className="flex h-10 w-10 items-center justify-center rounded-full border border-[#e9dfd9] bg-white text-[#302625]"><X size={20}/></button>
    </div>
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 py-7">
     <div className="grid gap-0 text-[11px] font-semibold uppercase tracking-[.16em] text-[#302625]">
      <Link href={homeLink} onClick={()=>setMenuOpen(false)} className="border-b border-[#e9dfd9] py-4 transition-colors hover:text-[#a65b55]">{homeLabel}</Link>
      <div className="border-b border-[#e9dfd9]">
       <button type="button" aria-expanded={shopOpen} onClick={()=>setShopOpen(v=>!v)} className="flex w-full items-center justify-between py-4 text-left">{shopLabel}<ChevronDown size={15} className={"transition-transform "+(shopOpen?"rotate-180":"")}/></button>
       {shopOpen&&<div className="grid gap-4 border-l border-[#d9b5ae] pb-5 pl-4 pt-1 text-[10px] tracking-[.12em]">
        <Link href="/shop" onClick={()=>setMenuOpen(false)} className="font-bold text-[#b56d66]">Shop all →</Link>
        <p className="pt-1 text-[9px] tracking-[.18em] text-[#ad6963]">{collectionsLabel}</p>
        {collections.map(c=><Link key={c.slug} href={"/collections/"+c.slug} onClick={()=>setMenuOpen(false)} className="font-medium text-[#55504e] hover:text-[#a65b55]">{c.title}</Link>)}
       </div>}
      </div>
      <div className="border-b border-[#e9dfd9]">
       <button type="button" aria-expanded={pagesOpen} onClick={()=>setPagesOpen(v=>!v)} className="flex w-full items-center justify-between py-4 text-left">{pagesLabel}<ChevronDown size={15} className={"transition-transform "+(pagesOpen?"rotate-180":"")}/></button>
       {pagesOpen&&<div className="grid gap-4 border-l border-[#d9b5ae] pb-5 pl-4 pt-1 text-[10px] tracking-[.12em]">
        {pages.map(p=><Link key={p.slug} href={"/"+p.slug} onClick={()=>setMenuOpen(false)} className="font-medium text-[#55504e] hover:text-[#a65b55]">{p.title}</Link>)}
        {!pages.length&&<Link href="/about" onClick={()=>setMenuOpen(false)} className="font-medium text-[#55504e]">Our story</Link>}
       </div>}
      </div>
      {customLinks.map((l,i)=><div key={l.id||i} className="border-b border-[#e9dfd9]"><div className="flex items-center justify-between py-4"><Link href={l.url} onClick={()=>setMenuOpen(false)} className="transition-colors hover:text-[#a65b55]">{l.label}</Link>{!!l.children?.length&&<button type="button" aria-label={"Expand "+l.label} onClick={()=>setCustomOpenId(v=>v===(l.id||String(i))?null:(l.id||String(i)))}><ChevronDown size={14}/></button>}</div>{!!l.children?.length&&customOpenId===(l.id||String(i))&&<div className="grid gap-3 border-l border-[#d9b5ae] pb-4 pl-4 text-[10px] tracking-[.12em]">{l.children.map((child,j)=><Link key={child.id||j} href={child.url} onClick={()=>setMenuOpen(false)} className="text-[#55504e] hover:text-[#a65b55]">{child.label}</Link>)}</div>}</div>)}
     </div>
    </div>
    <div className="shrink-0 border-t border-[#e9dfd9] bg-white px-6 py-5">
     <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[.14em] text-[#6b625e]">
      {showSearch&&<Link href="/shop" onClick={()=>setMenuOpen(false)} className="flex items-center gap-2"><Search size={16}/> Search</Link>}
      {showAccount&&<Link href="/account" onClick={()=>setMenuOpen(false)} className="flex items-center gap-2"><Heart size={16}/> Account</Link>}
      {showCart&&<Link href="/cart" onClick={()=>setMenuOpen(false)} className="flex items-center gap-2"><ShoppingBag size={16}/> Bag ({cartCount})</Link>}
     </div>
    </div>
   </nav>
  </div>}
 </header></>;
}
