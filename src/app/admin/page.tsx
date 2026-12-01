"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, ArrowDownRight, ArrowUpRight, Bell, Boxes, Check, ChevronDown, CircleDollarSign, ClipboardList, LoaderCircle, LogOut, Mail, Package, RefreshCw, Search, Settings, ShieldCheck, ShoppingBag, Users } from "lucide-react";

type Admin = { id: string; email: string; role: string };
type Order = { id: string; order_number: string; customer_name: string; customer_phone: string; status: string; payment_status: string; total_paisa: number; created_at: string };
type Stats = { orders: number; products: number; customers: number; revenuePaisa: number; lowStock: number };

const money = (paisa: number) => new Intl.NumberFormat("en-PK", { style: "currency", currency: "PKR", maximumFractionDigits: 0 }).format((paisa || 0) / 100);
const statuses = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled", "returned"];

async function api(path: string, init?: RequestInit) {
  const response = await fetch(`/api/commerce${path}`, { ...init, credentials: "same-origin", headers: { "content-type": "application/json", ...(init?.headers || {}) }, cache: "no-store" });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Request failed");
  return data;
}

export default function AdminPage() {
  const [admin, setAdmin] = useState<Admin | null>(null);
  const [checking, setChecking] = useState(true);
  const [email, setEmail] = useState("zorixfit@admin.com");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [section, setSection] = useState("Overview");
  const [stats, setStats] = useState<Stats | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [recipient, setRecipient] = useState("");
  const [emailConfigured, setEmailConfigured] = useState(false);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<any>(null);

  const loadAdmin = useCallback(async () => {
    try { const data = await api("/v1/admin/me"); setAdmin(data.admin); }
    catch { setAdmin(null); }
    finally { setChecking(false); }
  }, []);

  const loadData = useCallback(async () => {
    if (!admin) return;
    setError("");
    try {
      const [overview, orderData, settingData] = await Promise.all([
        api("/v1/admin/overview"), api("/v1/admin/orders"), api("/v1/admin/settings")
      ]);
      setStats(overview.stats);
      setOrders(orderData.data || []);
      setRecipient(settingData.data?.order_notification_email || "");
      setEmailConfigured(Boolean(settingData.emailConfigured));
    } catch (e) { setError(e instanceof Error ? e.message : "Could not load dashboard"); }
  }, [admin]);

  useEffect(() => { void loadAdmin(); }, [loadAdmin]);
  useEffect(() => { void loadData(); }, [loadData]);

  async function login(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setLoginError("");
    try {
      const data = await api("/v1/admin/login", { method: "POST", body: JSON.stringify({ email, password }) });
      setAdmin(data.admin); setPassword("");
    } catch (e) { setLoginError(e instanceof Error ? e.message : "Sign in failed"); }
    finally { setBusy(false); }
  }

  async function logout() {
    await api("/v1/admin/logout", { method: "POST", body: "{}" }).catch(() => {});
    setAdmin(null); setSection("Overview");
  }

  async function saveSettings(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setSaved(false); setError("");
    try {
      await api("/v1/admin/settings", { method: "PATCH", body: JSON.stringify({ order_notification_email: recipient.trim() }) });
      setSaved(true);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save settings"); }
    finally { setBusy(false); }
  }

  async function openOrder(order: Order) {
    setBusy(true);
    try { setSelected(await api(`/v1/admin/orders/${order.id}`)); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not open order"); }
    finally { setBusy(false); }
  }

  async function updateStatus(id: string, status: string) {
    setBusy(true);
    try {
      await api("/v1/admin/orders", { method: "PATCH", body: JSON.stringify({ id, status }) });
      await loadData();
      if (selected?.order?.id === id) setSelected(await api(`/v1/admin/orders/${id}`));
    } catch (e) { setError(e instanceof Error ? e.message : "Status update failed"); }
    finally { setBusy(false); }
  }

  const visibleOrders = orders.filter(o => [o.order_number, o.customer_name, o.customer_phone].join(" ").toLowerCase().includes(query.toLowerCase()));

  if (checking) return <div className="admin-loading"><LoaderCircle className="animate-spin" /> Loading ZORIX Admin</div>;

  if (!admin) return (
    <main className="admin-login-wrap">
      <div className="admin-login-card">
        <a className="admin-brand" href="/">ZORIX<span>.</span></a>
        <div className="admin-kicker">STORE MANAGEMENT</div>
        <h1>Welcome back.</h1>
        <p>Sign in to manage your store, orders and notifications.</p>
        <form onSubmit={login} className="admin-form">
          <label>Email address<input type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} required /></label>
          <label>Password<input type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required /></label>
          {loginError && <div className="admin-error">{loginError}</div>}
          <button className="admin-primary" disabled={busy}>{busy ? "Signing in…" : "Sign in to dashboard"} <ArrowUpRight size={16}/></button>
        </form>
        <a href="/" className="admin-back">← Back to storefront</a>
      </div>
    </main>
  );

  return (
    <main className="admin-shell">
      <aside className="admin-sidebar">
        <a className="admin-brand" href="/">ZORIX<span>.</span></a>
        <div className="admin-side-label">WORKSPACE</div>
        {[
          ["Overview", Activity], ["Orders", ClipboardList], ["Products", Package], ["Settings", Settings]
        ].map(([name, Icon]: any) => <button key={name} onClick={() => { setSection(name); setSelected(null); }} className={section === name ? "admin-nav active" : "admin-nav"}><Icon size={17}/>{name}{name === "Orders" && orders.length > 0 && <small>{orders.length}</small>}</button>)}
        <div className="admin-sidebar-bottom"><div className="admin-user"><span className="admin-avatar">{admin.email.slice(0,1).toUpperCase()}</span><div><strong>{admin.email}</strong><small>{admin.role}</small></div></div><button className="admin-logout" onClick={logout}><LogOut size={16}/> Sign out</button></div>
      </aside>
      <section className="admin-main">
        <header className="admin-topbar"><div><div className="admin-kicker">ZORIX / {section.toUpperCase()}</div><h1>{selected ? "Order details" : section}</h1></div><div className="admin-top-actions"><span className="admin-secure"><ShieldCheck size={15}/> Secure admin</span><button className="admin-icon-button" onClick={() => void loadData()} aria-label="Refresh"><RefreshCw size={17}/></button><a className="admin-view-store" href="/">View store <ArrowUpRight size={14}/></a></div></header>
        {error && <div className="admin-error admin-banner">{error}</div>}
        {selected ? (
          <div className="admin-panel">
            <button className="admin-back-button" onClick={() => setSelected(null)}>← Back to orders</button>
            <div className="admin-order-heading"><div><div className="admin-kicker">ORDER #{selected.order.order_number}</div><h2>{selected.order.customer_name}</h2><p>{selected.order.customer_phone} · {selected.order.customer_email || "No email provided"}</p></div><select value={selected.order.status} onChange={e => void updateStatus(selected.order.id, e.target.value)}>{statuses.map(s => <option key={s} value={s}>{s}</option>)}</select></div>
            <div className="admin-detail-grid"><div className="admin-detail-card"><span>DELIVERY ADDRESS</span><p>{(() => { try { const a=JSON.parse(selected.order.shipping_address_json); return [a.address,a.city,a.province,a.postalCode].filter(Boolean).join(", "); } catch { return selected.order.shipping_address_json; } })()}</p></div><div className="admin-detail-card"><span>PAYMENT</span><p>Cash on Delivery · {selected.order.payment_status}</p><strong>{money(selected.order.total_paisa)}</strong></div></div>
            <div className="admin-table-wrap"><table><thead><tr><th>ITEM</th><th>VARIANT</th><th>QTY</th><th>UNIT PRICE</th><th>TOTAL</th></tr></thead><tbody>{selected.items.map((item:any)=><tr key={item.id}><td>{item.product_title}</td><td>{item.variant_title || "—"}</td><td>{item.quantity}</td><td>{money(item.unit_price_paisa)}</td><td>{money(item.line_total_paisa)}</td></tr>)}</tbody></table></div>
            <div className="admin-total-row"><span>Subtotal {money(selected.order.subtotal_paisa)} + Shipping {money(selected.order.shipping_paisa)}</span><strong>{money(selected.order.total_paisa)}</strong></div>
          </div>
        ) : section === "Overview" ? (
          <div className="admin-content">
            <div className="admin-welcome"><div><div className="admin-kicker">YOUR STORE AT A GLANCE</div><h2>Good to see you.</h2><p>Here’s what’s happening with ZORIX today.</p></div><span className="admin-date">{new Date().toLocaleDateString("en-PK",{day:"numeric",month:"long",year:"numeric"})}</span></div>
            <div className="admin-stat-grid">{[
              ["Total orders",stats?.orders ?? "—",ClipboardList],["Active products",stats?.products ?? "—",Package],["Customers",stats?.customers ?? "—",Users],["Revenue",stats ? money(stats.revenuePaisa) : "—",CircleDollarSign]
            ].map(([label,value,Icon]:any)=><div className="admin-stat" key={label}><div className="admin-stat-top"><span>{label}</span><Icon size={18}/></div><strong>{value}</strong><small>All-time store data</small></div>)}</div>
            <div className="admin-panel"><div className="admin-panel-head"><div><h3>Recent orders</h3><p>Latest customer purchases</p></div><button onClick={()=>setSection("Orders")}>View all <ArrowUpRight size={14}/></button></div><OrderTable rows={orders.slice(0,6)} onOpen={openOrder}/></div>
          </div>
        ) : section === "Orders" ? (
          <div className="admin-content"><div className="admin-panel"><div className="admin-panel-head"><div><h3>All orders</h3><p>Review and update customer orders</p></div><span className="admin-count">{orders.length} orders</span></div><div className="admin-search"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search order, customer or phone"/></div><OrderTable rows={visibleOrders} onOpen={openOrder}/></div></div>
        ) : section === "Settings" ? (
          <div className="admin-content"><div className="admin-settings-intro"><div className="admin-setting-icon"><Mail size={22}/></div><div><h2>Email notifications</h2><p>Choose where new COD order notifications should arrive.</p></div></div><form className="admin-panel admin-settings-form" onSubmit={saveSettings}><div className="admin-kicker">ORDER ALERTS</div><h3>New order notification email</h3><p>Whenever a customer places a Cash on Delivery order, ZORIX will send the complete order details to this address.</p><label>Receiving email address<input type="email" placeholder="you@example.com" value={recipient} onChange={e=>{setRecipient(e.target.value);setSaved(false);}} required/></label><div className="admin-info"><Bell size={17}/><span>{emailConfigured ? "Gmail sender is configured. New COD orders will be emailed to the receiving address above." : "Receiving address is saved here. Gmail sender credentials still need to be added as Cloudflare Worker secrets (SMTP_USER and SMTP_APP_PASSWORD); Vercel environment variables are not shared with the Worker."}</span></div><div className="admin-settings-footer">{saved && <span className="admin-saved"><Check size={15}/> Settings saved</span>}<button className="admin-primary" disabled={busy}>{busy ? "Saving…" : "Save notification settings"} <ArrowUpRight size={15}/></button></div></form></div>
        ) : (
          <div className="admin-content"><div className="admin-panel"><h3>Product catalogue</h3><p>Product management API is connected. Product editing workspace is the next module.</p><button className="admin-primary" onClick={()=>setSection("Overview")}>Back to overview</button></div></div>
        )}
      </section>
    </main>
  );
}

function OrderTable({ rows, onOpen }: { rows: Order[]; onOpen: (order: Order) => void }) {
  return <div className="admin-table-wrap"><table><thead><tr><th>ORDER</th><th>CUSTOMER</th><th>DATE</th><th>STATUS</th><th>TOTAL</th><th></th></tr></thead><tbody>{rows.map(order=><tr key={order.id}><td><strong>#{order.order_number}</strong></td><td>{order.customer_name}<small>{order.customer_phone}</small></td><td>{new Date(order.created_at.replace(" ","T")+"Z").toLocaleDateString("en-PK")}</td><td><span className={`admin-status ${order.status}`}>{order.status}</span></td><td><strong>{money(order.total_paisa)}</strong></td><td><button className="admin-open-order" onClick={()=>onOpen(order)}>View <ArrowUpRight size={13}/></button></td></tr>)}</tbody></table>{rows.length===0&&<div className="admin-empty">No orders found yet.</div>}</div>;
}