"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Save, Plus, Trash2, Pencil, Image as ImageIcon, X, ExternalLink } from "lucide-react";
import GitHubAssetPicker from "@/components/admin/github-asset-picker";

type Row = Record<string, any>;
async function api(path: string, init?: RequestInit) {
  const response = await fetch("/api/admin/" + path, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
    cache: "no-store",
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Request failed");
  return result;
}
const money = (paisa: number) => new Intl.NumberFormat("en-PK", { style: "currency", currency: "PKR", maximumFractionDigits: 0 }).format((Number(paisa) || 0) / 100);
const blankVariant = { size: "", color: "", sku: "", price: "", stock: "0" };

export default function ProductEditor({ productId }: { productId: string }) {
  const router = useRouter();
  const [product, setProduct] = useState<Row | null>(null);
  const [collections, setCollections] = useState<Row[]>([]);
  const [selectedCollections, setSelectedCollections] = useState<string[]>([]);
  const [images, setImages] = useState<Row[]>([]);
  const [variants, setVariants] = useState<Row[]>([]);
  const [variant, setVariant] = useState(blankVariant);
  const [editingVariant, setEditingVariant] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [tab, setTab] = useState("details");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [p, c, i, v] = await Promise.all([
        api("products/" + productId),
        api("collections"),
        api("products/" + productId + "/images"),
        api("products/" + productId + "/variants"),
      ]);
      const raw = p.product;
      setProduct({
        ...raw,
        price: String((Number(raw.price_paisa) || 0) / 100),
        compareAtPrice: raw.compare_at_price_paisa == null ? "" : String(Number(raw.compare_at_price_paisa) / 100),
        inventory_quantity: String(raw.inventory_quantity ?? 0),
        status: raw.status || "draft",
      });
      const cols = c.data || [];
      setCollections(cols);
      const memberships = await Promise.all(cols.map(async (col: Row) => {
        const assigned = await api("collections/" + col.id + "/products");
        return (assigned.data || []).some((item: Row) => item.id === productId) ? col.id : null;
      }));
      setSelectedCollections(memberships.filter(Boolean) as string[]);
      setImages(i.data || []);
      setVariants(v.data || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load product.");
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => { load(); }, [load]);

  async function saveProduct(event: FormEvent) {
    event.preventDefault();
    if (!product) return;
    setSaving(true); setError(""); setNotice("");
    try {
      await api("products/" + productId, { method: "PATCH", body: JSON.stringify({
        title: product.title,
        slug: product.slug,
        description: product.description || "",
        status: product.status,
        productType: product.product_type || "",
        vendor: product.vendor || "",
        pricePaisa: Math.round(Number(product.price || 0) * 100),
        compareAtPricePaisa: product.compareAtPrice === "" ? null : Math.round(Number(product.compareAtPrice) * 100),
        sku: product.sku || null,
        trackInventory: !!product.track_inventory,
        inventoryQuantity: Math.max(0, Number(product.inventory_quantity) || 0),
        featured: !!product.featured,
        seoTitle: product.seo_title || "",
        seoDescription: product.seo_description || "",
      }) });
      for (const collection of collections) {
        const shouldAssign = selectedCollections.includes(collection.id);
        const current = await api("collections/" + collection.id + "/products");
        const isAssigned = (current.data || []).some((item: Row) => item.id === productId);
        if (shouldAssign !== isAssigned) await api("products/assign-collection", { method: "POST", body: JSON.stringify({
          productId, collectionId: collection.id, assign: shouldAssign, sortOrder: (current.data || []).length,
        }) });
      }
      setNotice("Product saved successfully.");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Product save failed.");
    } finally { setSaving(false); }
  }

  async function saveVariant(event: FormEvent) {
    event.preventDefault();
    setSaving(true); setError(""); setNotice("");
    try {
      const payload = {
        size: variant.size.trim(), color: variant.color.trim(), sku: variant.sku.trim() || null,
        pricePaisa: variant.price === "" ? null : Math.round(Number(variant.price) * 100),
        inventoryQuantity: Math.max(0, Number(variant.stock) || 0),
      };
      if (!payload.size && !payload.color) throw new Error("Enter a size or colour.");
      if (editingVariant) await api("variants/" + editingVariant, { method: "PATCH", body: JSON.stringify(payload) });
      else await api("products/" + productId + "/variants", { method: "POST", body: JSON.stringify(payload) });
      setVariant(blankVariant); setEditingVariant("");
      const result = await api("products/" + productId + "/variants");
      setVariants(result.data || []);
      setNotice("Variant and stock saved.");
    } catch (e) { setError(e instanceof Error ? e.message : "Variant save failed."); }
    finally { setSaving(false); }
  }

  async function removeVariant(id: string) {
    if (!window.confirm("Remove this variant?")) return;
    try {
      await api("variants/" + id, { method: "DELETE" });
      setVariants(current => current.filter(item => item.id !== id));
      setNotice("Variant removed.");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not remove variant."); }
  }

  async function addImages(paths: string[]) {
    try {
      const existing = new Set(images.map(item => item.delivery_url));
      let sortOrder = images.length;
      for (const path of paths) {
        if (existing.has(path)) continue;
        const storageKey = path.split("/image/upload/")[1]?.split("/").slice(1).join("/").split(".").slice(0, -1).join(".") || path;
        await api("products/" + productId + "/images", { method: "POST", body: JSON.stringify({
          storageKey, deliveryUrl: path, altText: product?.title || "ZORIX product image", sortOrder: sortOrder++,
        }) });
      }
      const result = await api("products/" + productId + "/images");
      setImages(result.data || []);
      setNotice("Product images updated.");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not add images."); }
    finally { setPickerOpen(false); }
  }

  async function removeImage(id: string) {
    try {
      await api("product-images/" + id, { method: "DELETE" });
      setImages(current => current.filter(item => item.id !== id));
    } catch (e) { setError(e instanceof Error ? e.message : "Could not remove image."); }
  }

  if (loading) return <div className="admin-card p-12 text-center text-sm text-[#887a75]">Loading product editor…</div>;
  if (!product) return <div className="admin-card p-8"><p className="text-sm">Product could not be loaded.</p><Link href="/admin/products" className="mt-4 inline-flex text-sm underline">Back to products</Link></div>;

  const tabs = [{ id: "details", label: "Product details" }, { id: "variants", label: "Variants & inventory" }, { id: "images", label: "Media" }, { id: "seo", label: "Search engine listing" }];

  return <div className="mx-auto max-w-[1440px]">
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div><Link href="/admin/products" className="mb-3 inline-flex items-center gap-2 text-xs text-[#8d716b] hover:underline"><ArrowLeft size={14}/> Products</Link><p className="admin-label">Product editor</p><h1 className="mt-1 text-2xl font-semibold tracking-tight">{product.title}</h1><p className="mt-1 text-xs text-[#887a75]">Manage product information, variants, stock and search visibility.</p></div>
      <div className="flex flex-wrap gap-2"><a href={"/products/" + product.slug} target="_blank" rel="noreferrer" className="admin-secondary"><ExternalLink size={14}/> Preview</a><button onClick={saveProduct as any} disabled={saving} className="admin-button"><Save size={14}/> {saving ? "Saving…" : "Save"}</button></div>
    </div>
    {error && <div className="mb-4 rounded-xl border border-[#edc6bd] bg-[#fff5f2] p-3 text-xs text-[#9c4e43]">{error}</div>}
    {notice && <div className="mb-4 rounded-xl border border-[#d9e9df] bg-[#f2faf4] p-3 text-xs text-[#387451]">{notice}</div>}
    <div className="mb-4 flex flex-wrap gap-2 border-b border-[#e9e1dc]">{tabs.map(item => <button key={item.id} onClick={() => setTab(item.id)} className={"border-b-2 px-3 py-3 text-xs font-semibold " + (tab === item.id ? "border-[#a65b55] text-[#8e4e49]" : "border-transparent text-[#887a75]")}>{item.label}</button>)}</div>
    <form onSubmit={saveProduct} className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="grid gap-5">
        {tab === "details" && <>
          <section className="admin-card"><h2 className="mb-4 text-sm font-semibold">General</h2><div className="grid gap-4"><label className="admin-field">Title<input className="admin-input" required value={product.title || ""} onChange={e => setProduct({...product,title:e.target.value})}/></label><label className="admin-field">Description<textarea className="admin-input min-h-40" value={product.description || ""} onChange={e => setProduct({...product,description:e.target.value})}/></label><div className="grid gap-3 sm:grid-cols-2"><label className="admin-field">Product type<input className="admin-input" value={product.product_type || ""} onChange={e => setProduct({...product,product_type:e.target.value})} placeholder="Underwear / Bra / Nighty"/></label><label className="admin-field">Vendor<input className="admin-input" value={product.vendor || "ZORIX"} onChange={e => setProduct({...product,vendor:e.target.value})}/></label></div></div></section>
          <section className="admin-card"><h2 className="mb-4 text-sm font-semibold">Pricing</h2><div className="grid gap-3 sm:grid-cols-2"><label className="admin-field">Price (PKR)<input className="admin-input" type="number" min="0" step="1" value={product.price} onChange={e => setProduct({...product,price:e.target.value})}/></label><label className="admin-field">Compare-at price (PKR)<input className="admin-input" type="number" min="0" step="1" value={product.compareAtPrice} onChange={e => setProduct({...product,compareAtPrice:e.target.value})}/></label></div></section>
          <section className="admin-card"><h2 className="mb-4 text-sm font-semibold">Collections</h2><div className="grid gap-2 sm:grid-cols-2">{collections.map(col => <label key={col.id} className="flex items-center gap-2 rounded-lg border border-[#eee7e2] p-3 text-xs"><input type="checkbox" checked={selectedCollections.includes(col.id)} onChange={e => setSelectedCollections(current => e.target.checked ? [...current,col.id] : current.filter(id => id !== col.id))}/>{col.title}</label>)}</div>{!collections.length && <p className="text-xs text-[#887a75]">No collections available.</p>}</section>
        </>}
        {tab === "variants" && <section className="admin-card"><div className="mb-4 flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-sm font-semibold">Variants & inventory</h2><p className="mt-1 text-xs text-[#887a75]">Each size and colour has its own stock quantity.</p></div><span className="rounded-full bg-[#f4eee9] px-3 py-1 text-[10px]">{variants.length} variants</span></div>
          <form onSubmit={saveVariant} className="mb-5 grid gap-3 rounded-xl bg-[#faf7f4] p-4 sm:grid-cols-2"><label className="admin-field">Size<input className="admin-input" value={variant.size} onChange={e=>setVariant({...variant,size:e.target.value})} placeholder="S / M / L / 32"/></label><label className="admin-field">Colour<input className="admin-input" value={variant.color} onChange={e=>setVariant({...variant,color:e.target.value})} placeholder="Skin / Black"/></label><label className="admin-field">SKU (optional)<input className="admin-input" value={variant.sku} onChange={e=>setVariant({...variant,sku:e.target.value})}/></label><label className="admin-field">Price override (optional)<input className="admin-input" type="number" min="0" value={variant.price} onChange={e=>setVariant({...variant,price:e.target.value})}/></label><label className="admin-field">Stock quantity<input className="admin-input" type="number" min="0" value={variant.stock} onChange={e=>setVariant({...variant,stock:e.target.value})}/></label><div className="flex items-end gap-2"><button disabled={saving} className="admin-button"><Plus size={13}/>{editingVariant ? "Update variant" : "Add variant"}</button>{editingVariant && <button type="button" className="admin-secondary" onClick={()=>{setEditingVariant("");setVariant(blankVariant);}}>Cancel</button>}</div></form>
          <div className="overflow-x-auto"><table className="admin-table"><thead><tr><th>Size / colour</th><th>SKU</th><th>Price</th><th>Available</th><th>Stock</th><th>Actions</th></tr></thead><tbody>{variants.map(v=><tr key={v.id}><td className="font-medium">{v.title || [v.size,v.color].filter(Boolean).join(" / ")}</td><td>{v.sku || "—"}</td><td>{v.price_paisa == null ? "Product price" : money(v.price_paisa)}</td><td><span className={"rounded-full px-2 py-1 text-[10px] " + (Number(v.inventory_quantity)>0 ? "bg-[#edf6ef] text-[#3e7750]" : "bg-[#f7e9e6] text-[#9a4d45]")}>{Number(v.inventory_quantity)>0 ? "In stock" : "Out of stock"}</span></td><td>{v.inventory_quantity}</td><td><div className="flex gap-1"><button type="button" className="admin-mini" onClick={()=>{setEditingVariant(v.id);setVariant({size:v.size||"",color:v.color||"",sku:v.sku||"",price:v.price_paisa==null?"":String(v.price_paisa/100),stock:String(v.inventory_quantity||0)});}}><Pencil size={12}/></button><button type="button" className="admin-mini danger" onClick={()=>removeVariant(v.id)}><Trash2 size={12}/></button></div></td></tr>)}</tbody></table>{!variants.length && <p className="p-6 text-center text-xs text-[#887a75]">No variants yet. Add your first size or colour above.</p>}</div>
        </section>}
        {tab === "images" && <section className="admin-card"><div className="mb-4 flex items-center justify-between"><div><h2 className="text-sm font-semibold">Product media</h2><p className="mt-1 text-xs text-[#887a75]">The first image is used as the primary product image.</p></div><button type="button" className="admin-secondary" onClick={()=>setPickerOpen(true)}><ImageIcon size={14}/> Select images</button></div><div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{images.map((img,i)=><div key={img.id} className="relative overflow-hidden rounded-lg border border-[#eee7e2]"><img src={img.delivery_url} alt={img.alt_text || product.title} className="aspect-[3/4] w-full object-cover"/><span className="block truncate p-2 text-[9px]">{i===0?"Primary image":"Gallery image "+(i+1)}</span><button type="button" onClick={()=>removeImage(img.id)} className="absolute right-1 top-1 rounded-full bg-white/90 p-1 text-[#9b4f48]"><X size={13}/></button></div>)}</div>{!images.length && <p className="text-xs text-[#887a75]">No images selected yet.</p>}</section>}
        {tab === "seo" && <section className="admin-card"><h2 className="mb-4 text-sm font-semibold">Search engine listing</h2><div className="grid gap-3"><label className="admin-field">URL handle<input className="admin-input" value={product.slug || ""} onChange={e=>setProduct({...product,slug:e.target.value})}/></label><label className="admin-field">SEO title<input className="admin-input" value={product.seo_title || ""} onChange={e=>setProduct({...product,seo_title:e.target.value})}/></label><label className="admin-field">SEO description<textarea className="admin-input min-h-24" value={product.seo_description || ""} onChange={e=>setProduct({...product,seo_description:e.target.value})}/></label><div className="rounded-lg bg-[#faf7f4] p-4"><p className="text-sm font-semibold text-[#8e4e49]">{product.seo_title || product.title}</p><p className="mt-1 text-xs text-[#6e806e]">zorix.fit/products/{product.slug}</p><p className="mt-2 text-xs text-[#887a75]">{product.seo_description || product.description || "Add a search description for this product."}</p></div></div></section>}
      </div>
      <aside className="grid gap-5">
        <section className="admin-card"><h2 className="mb-3 text-sm font-semibold">Product status</h2><select className="admin-input" value={product.status} onChange={e=>setProduct({...product,status:e.target.value})}><option value="draft">Draft</option><option value="active">Active</option><option value="archived">Archived</option></select><p className="mt-2 text-[10px] text-[#887a75]">Only active products appear on the storefront.</p></section>
        <section className="admin-card"><h2 className="mb-3 text-sm font-semibold">Inventory</h2><label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={!!product.track_inventory} onChange={e=>setProduct({...product,track_inventory:e.target.checked?1:0})}/> Track quantity for this product</label><label className="admin-field mt-3">Product-level stock<input className="admin-input" type="number" min="0" value={product.inventory_quantity} onChange={e=>setProduct({...product,inventory_quantity:e.target.value})} disabled={variants.length>0}/></label>{variants.length>0 && <p className="mt-2 text-[10px] text-[#887a75]">Variant inventory is managed individually above.</p>}</section>
        <section className="admin-card"><h2 className="mb-3 text-sm font-semibold">Organization</h2><label className="admin-field">SKU<input className="admin-input" value={product.sku || ""} onChange={e=>setProduct({...product,sku:e.target.value})}/></label><label className="mt-3 flex items-center gap-2 text-xs"><input type="checkbox" checked={!!product.featured} onChange={e=>setProduct({...product,featured:e.target.checked?1:0})}/> Featured product</label></section>
        <button disabled={saving} className="admin-button w-full"><Save size={14}/>{saving ? "Saving…" : "Save product"}</button>
      </aside>
    </form>
    {pickerOpen && <GitHubAssetPicker multiple initial={images.map(img=>img.delivery_url)} onClose={()=>setPickerOpen(false)} onApply={addImages}/>}
  </div>;
}
