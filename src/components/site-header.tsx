"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Heart, Menu, Search, ShoppingBag, X, ChevronDown } from "lucide-react";

type MenuItem = { label: string; url: string };
type MenuGroup = { title: string; items: MenuItem[] };
type MenuLink = { id?: string; label: string; url: string; groups?: MenuGroup[] };
type NavData = { settings?: Record<string, string> };

export function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [nav, setNav] = useState<NavData>({});
  const [cartCount, setCartCount] = useState(0);
  const [desktopOpenId, setDesktopOpenId] = useState<string | null>(null);
  const [mobileOpenId, setMobileOpenId] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/storefront/navigation", { cache: "no-store" })
      .then((response) => response.json())
      .then(setNav)
      .catch(() => {});
    const syncCart = () => {
      try {
        const items = JSON.parse(localStorage.getItem("zorix_cart") || "[]");
        setCartCount(Array.isArray(items) ? items.reduce((total: number, item: any) => total + (Number(item.quantity) || 0), 0) : 0);
      } catch {
        setCartCount(0);
      }
    };
    syncCart();
    window.addEventListener("zorix-cart-change", syncCart);
    window.addEventListener("storage", syncCart);
    return () => {
      window.removeEventListener("zorix-cart-change", syncCart);
      window.removeEventListener("storage", syncCart);
    };
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [menuOpen]);

  const settings = nav.settings || {};
  let links: MenuLink[] = [];
  try {
    const parsed = JSON.parse(settings.header_links_json || "[]");
    if (Array.isArray(parsed)) {
      links = parsed.filter((item: any) => item && typeof item.label === "string" && typeof item.url === "string")
        .map((item: any) => ({
          id: String(item.id || item.label),
          label: item.label,
          url: item.url,
          groups: Array.isArray(item.groups)
            ? item.groups.map((group: any) => ({
                title: String(group.title || ""),
                items: Array.isArray(group.items)
                  ? group.items.filter((child: any) => child && typeof child.label === "string" && typeof child.url === "string")
                  : []
              })).filter((group: MenuGroup) => group.title && group.items.length)
            : []
        }));
    }
  } catch {}

  const logo = settings.header_logo || "ZORIX";
  const logoUrl = settings.header_logo_url || "";
  const announcement = settings.header_announcement || "";
  const showSearch = settings.header_show_search !== "false";
  const showAccount = settings.header_show_account !== "false";
  const showCart = settings.header_show_cart !== "false";

  const closeMobile = () => {
    setMenuOpen(false);
    setMobileOpenId(null);
  };

  return (
    <>
      {announcement.trim() && (
        <div className="bg-[#302625] px-4 py-2.5 text-center text-[9px] font-medium uppercase tracking-[.22em] text-[#f8eee9] sm:text-[10px]">
          {announcement}
        </div>
      )}
      <header className="sticky top-0 z-40 border-b border-[#e9dfd9] bg-white">
        <div className="container-shell relative grid h-[76px] grid-cols-[auto_1fr_auto] items-center gap-4">
          <button className="z-20 lg:hidden" aria-label={menuOpen ? "Close navigation" : "Open navigation"} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>
            {menuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>

          <nav className="absolute left-1/2 top-1/2 z-10 hidden min-w-0 -translate-x-1/2 -translate-y-1/2 items-center justify-center gap-5 whitespace-nowrap text-[10px] font-semibold uppercase tracking-[.12em] lg:flex xl:gap-7" aria-label="Main navigation">
            {links.map((link, index) => {
              const key = link.id || String(index);
              const hasGroups = Boolean(link.groups?.length);
              if (!hasGroups) {
                return <Link key={key} href={link.url} className="transition hover:text-[#a65b55]">{link.label}</Link>;
              }
              const isOpen = desktopOpenId === key;
              return (
                <div key={key} className="static">
                  <button type="button" aria-expanded={isOpen} onClick={() => setDesktopOpenId(isOpen ? null : key)} className="flex items-center gap-1 py-7 transition hover:text-[#a65b55]">
                    {link.label}<ChevronDown size={12} className={"transition-transform " + (isOpen ? "rotate-180" : "")} />
                  </button>
                  <div className={"fixed left-1/2 top-[76px] z-[60] w-[min(1120px,calc(100vw-32px))] -translate-x-1/2 " + (isOpen ? "block" : "hidden")}>
                    <div className="max-h-[calc(100vh-92px)] overflow-y-auto rounded-xl border border-[#e9e2dd] bg-white px-5 py-6 shadow-[0_18px_55px_rgba(42,30,25,0.14)] sm:px-8 sm:py-8">
                      <div className="grid grid-cols-1 items-start gap-x-8 gap-y-7 sm:grid-cols-2 xl:grid-cols-[repeat(3,minmax(0,1fr))_230px]">
                        {link.groups!.map((group) => (
                          <div key={group.title} className="min-w-0">
                            <h3 className="mb-5 inline-block border-b border-[#c99a8e] pb-2 text-[12px] font-bold uppercase tracking-[.13em] text-[#302625]">{group.title}</h3>
                            <div className="grid gap-3.5">
                              {group.items.map((item) => (
                                <Link key={item.url} href={item.url} onClick={() => setDesktopOpenId(null)} className="w-fit max-w-full break-words text-[13px] font-medium normal-case tracking-normal text-[#625b57] transition-colors hover:text-[#a65b55]">{item.label}</Link>
                              ))}
                            </div>
                          </div>
                        ))}
                        <div className="flex min-w-0 flex-col justify-center rounded-lg border border-[#eee8e3] bg-[#faf8f6] px-5 py-6 sm:col-span-2 xl:col-span-1">
                          <span className="text-[9px] font-bold uppercase tracking-[.2em] text-[#a65b55]">THE ZORIX EDIT</span>
                          <h3 className="mt-3 text-xl font-semibold leading-7 tracking-tight text-[#302625]">Everyday comfort, elevated.</h3>
                          <p className="mt-2 text-[13px] leading-5 text-[#706762]">Thoughtfully selected essentials made for comfort and confidence.</p>
                          <Link href={link.url} onClick={() => setDesktopOpenId(null)} className="mt-5 inline-flex w-fit items-center border-b border-[#a65b55] pb-1 text-[10px] font-bold uppercase tracking-[.16em] text-[#302625] transition-colors hover:text-[#a65b55]">Explore {link.label} <span className="ml-2">→</span></Link>
                        </div>
                      </div>
                      <div className="mt-7 border-t border-[#eee8e3] pt-4 text-right">
                        <Link href={link.url} onClick={() => setDesktopOpenId(null)} className="text-[9px] font-bold uppercase tracking-[.18em] text-[#8b6258] hover:underline">Shop all {link.label} →</Link>
                      </div>
                    </div>
                  </div>>
                </div>
              );
            })}
          </nav>

          <Link href="/" className="z-20 justify-self-start text-[27px] font-extrabold tracking-[.22em]" aria-label="ZORIX home">
            {logoUrl ? <img src={logoUrl} alt={logo} className="max-h-12 max-w-36 object-contain" /> : <>{logo}<span className="text-[#b56d66]">.</span></>}
          </Link>

          <div className="z-20 flex items-center justify-self-end gap-3 sm:gap-5">
            {showSearch && <Link href="/shop" aria-label="Search products"><Search size={19} strokeWidth={1.5} /></Link>}
            {showAccount && <Link href="/account" aria-label="Account" className="hidden sm:block"><Heart size={19} strokeWidth={1.5} /></Link>}
            {showCart && <Link href="/cart" aria-label="Shopping bag" className="relative"><ShoppingBag size={19} strokeWidth={1.5} /><span className="absolute -right-2 -top-2 flex h-4 w-4 items-center justify-center rounded-full bg-[#b56d66] text-[9px] text-white">{cartCount}</span></Link>}
          </div>
        </div>

        {menuOpen && (
          <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true" aria-label="Mobile navigation">
            <button type="button" aria-label="Close navigation overlay" className="absolute inset-0 h-full w-full cursor-default bg-black/45 backdrop-blur-[1px]" onClick={closeMobile} />
            <nav className="absolute inset-y-0 left-0 flex w-[min(88vw,390px)] flex-col overflow-hidden border-r border-[#e9dfd9] bg-[#fbf8f5] shadow-2xl" aria-label="Mobile navigation drawer">
              <div className="flex h-[76px] shrink-0 items-center justify-between border-b border-[#e9dfd9] bg-white px-6">
                <Link href="/" onClick={closeMobile} className="text-[23px] font-extrabold tracking-[.2em]" aria-label="ZORIX home">
                  {logoUrl ? <img src={logoUrl} alt={logo} className="max-h-11 max-w-32 object-contain" /> : <>{logo}<span className="text-[#b56d66]">.</span></>}
                </Link>
                <button type="button" aria-label="Close navigation" onClick={closeMobile} className="flex h-10 w-10 items-center justify-center rounded-full border border-[#e9dfd9] bg-white text-[#302625]"><X size={20} /></button>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 py-5">
                <div className="grid gap-0 text-[11px] font-semibold uppercase tracking-[.16em] text-[#302625]">
                  {links.map((link, index) => {
                    const key = link.id || String(index);
                    const hasGroups = Boolean(link.groups?.length);
                    if (!hasGroups) {
                      return <Link key={key} href={link.url} onClick={closeMobile} className="border-b border-[#e9dfd9] py-4 transition-colors hover:text-[#a65b55]">{link.label}</Link>;
                    }
                    const isOpen = mobileOpenId === key;
                    return (
                      <div key={key} className="border-b border-[#e9dfd9]">
                        <button type="button" aria-expanded={isOpen} onClick={() => setMobileOpenId(isOpen ? null : key)} className="flex w-full items-center justify-between py-4 text-left">
                          {link.label}<ChevronDown size={15} className={"transition-transform " + (isOpen ? "rotate-180" : "")} />
                        </button>
                        {isOpen && (
                          <div className="grid gap-5 border-l border-[#d9b5ae] pb-5 pl-4 pt-1">
                            {link.groups!.map((group) => (
                              <div key={group.title}>
                                <p className="mb-3 text-[9px] font-bold tracking-[.16em] text-[#ad6963]">{group.title}</p>
                                <div className="grid gap-3 text-[10px] font-medium tracking-[.1em] text-[#55504e]">
                                  {group.items.map((item) => <Link key={item.url} href={item.url} onClick={closeMobile} className="hover:text-[#a65b55]">{item.label}</Link>)}
                                </div>
                              </div>
                            ))}
                            <Link href={link.url} onClick={closeMobile} className="text-[9px] font-bold tracking-[.16em] text-[#a65b55]">SHOP ALL {link.label} →</Link>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="shrink-0 border-t border-[#e9dfd9] bg-white px-6 py-5">
                <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[.14em] text-[#6b625e]">
                  {showSearch && <Link href="/shop" onClick={closeMobile} className="flex items-center gap-2"><Search size={16} /> Search</Link>}
                  {showAccount && <Link href="/account" onClick={closeMobile} className="flex items-center gap-2"><Heart size={16} /> Account</Link>}
                  {showCart && <Link href="/cart" onClick={closeMobile} className="flex items-center gap-2"><ShoppingBag size={16} /> Bag ({cartCount})</Link>}
                </div>
              </div>
            </nav>
          </div>
        )}
      </header>
    </>
  );
}
