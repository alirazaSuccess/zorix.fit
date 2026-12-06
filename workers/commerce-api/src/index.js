import { connect } from "cloudflare:sockets";
const SESSION_COOKIE = "zorix_admin_session";
const SESSION_DAYS = 7;
const ITERATIONS = 100000;
const enc = new TextEncoder();
const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers } });
const b64 = (bytes) => {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
};
const fromB64 = (s) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const random = (n = 32) => {
  const b = crypto.getRandomValues(new Uint8Array(n));
  return b64(b).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
};
const digest = async (value) => new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(value)));
const hashPassword = async (password) => {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: ITERATIONS }, key, 256));
  return `pbkdf2$${ITERATIONS}$${b64(salt)}$${b64(bits)}`;
};
const verifyPassword = async (password, stored) => {
  const [scheme, count, salt, expected] = (stored || "").split("$");
  const iterations = Number(count);
  if (scheme !== "pbkdf2" || !salt || !expected || !Number.isInteger(iterations) || iterations < 100000 || iterations > 100000) return false;
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const actual = new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: fromB64(salt), iterations }, key, 256));
  const wanted = fromB64(expected);
  if (actual.length !== wanted.length) return false;
  let diff = 0;
  for (let i = 0; i < actual.length; i++) diff |= actual[i] ^ wanted[i];
  return diff === 0;
};
const cookie = (request) => (request.headers.get("cookie") || "").split(";").map(x => x.trim()).find(x => x.startsWith(SESSION_COOKIE + "="))?.slice(SESSION_COOKIE.length + 1);
const setCookie = (value, maxAge) => `${SESSION_COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
const validEmail = (email) => typeof email === "string" && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
const body = async (request) => request.json().catch(() => ({}));
async function smtpSendOrderEmail(env, recipient, order, items) {
  if (!env.SMTP_USER || !env.SMTP_APP_PASSWORD) throw new Error("SMTP secrets are not configured on the Cloudflare Worker.");
  if (!validEmail(recipient)) throw new Error("Order notification email is not configured in Store Settings.");
  const socket = connect({ hostname: "smtp.gmail.com", port: 465 }, { secureTransport: "on" });
  const reader = socket.readable.getReader();
  const writer = socket.writable.getWriter();
  const decoder = new TextDecoder();
  let pending = "";
  const readLine = async () => {
    while (!pending.includes("\n")) {
      const part = await reader.read();
      if (part.done) throw new Error("SMTP connection closed unexpectedly.");
      pending += decoder.decode(part.value, { stream: true });
    }
    const index = pending.indexOf("\n");
    const line = pending.slice(0, index).replace(/\r$/, "");
    pending = pending.slice(index + 1);
    return line;
  };
  const expect = async (codes) => {
    let line = await readLine();
    const lines = [line];
    while (line.length >= 4 && line[3] === "-") { line = await readLine(); lines.push(line); }
    const code = Number(lines[lines.length - 1].slice(0, 3));
    if (!codes.includes(code)) throw new Error("SMTP rejected command: " + lines.join(" "));
  };
  const command = async (value, codes) => { await writer.write(enc.encode(value + "\r\n")); await expect(codes); };
  try {
    await expect([220]);
    await command("EHLO zorix.fit", [250]);
    await command("AUTH LOGIN", [334]);
    await command(btoa(env.SMTP_USER), [334]);
    await command(btoa(env.SMTP_APP_PASSWORD.replace(/\s/g, "")), [235]);
    await command("MAIL FROM:<" + env.SMTP_USER + ">", [250]);
    await command("RCPT TO:<" + recipient + ">", [250, 251]);
    await command("DATA", [354]);
    const itemLines = items.map(item => "- " + item.product_title + " x " + item.quantity + " = Rs. " + (item.line_total_paisa / 100).toLocaleString("en-PK")).join("\n");
    const address = [order.shipping_address.city, order.shipping_address.province, order.shipping_address.postalCode].filter(Boolean).join(", ");
    const message = [
      "New ZORIX COD order: " + order.order_number,
      "",
      "Customer: " + order.customer_name,
      "Phone: " + order.customer_phone,
      "Email: " + (order.customer_email || "Not provided"),
      "Address: " + order.shipping_address.address + ", " + address,
      "",
      "Items:",
      itemLines,
      "",
      "Subtotal: Rs. " + (order.subtotal_paisa / 100).toLocaleString("en-PK"),
      "Shipping: Rs. " + (order.shipping_paisa / 100).toLocaleString("en-PK"),
      "Total: Rs. " + (order.total_paisa / 100).toLocaleString("en-PK"),
      "Payment: Cash on Delivery",
      "Note: " + (order.customer_note || "—")
    ].join("\n");
    const encoded = b64(enc.encode(message)).match(/.{1,76}/g).join("\r\n");
    const mail = [
      "From: ZORIX Orders <" + env.SMTP_USER + ">",
      "To: " + recipient,
      "Subject: New COD order " + order.order_number,
      "MIME-Version: 1.0",
      "Content-Type: text/plain; charset=UTF-8",
      "Content-Transfer-Encoding: base64",
      "",
      encoded,
      "."
    ].join("\r\n");
    await writer.write(enc.encode(mail + "\r\n"));
    await expect([250]);
    await command("QUIT", [221]);
  } finally {
    try { await writer.close(); } catch {}
    try { await reader.cancel(); } catch {}
    try { socket.close(); } catch {}
  }
}

async function whatsappSendOrder(env, recipient, templateName, order, items) {
  if (!env.WHATSAPP_ACCESS_TOKEN || !env.WHATSAPP_PHONE_NUMBER_ID) throw new Error("WhatsApp Cloud API credentials are not configured on the Worker.");
  const to = String(recipient || "").replace(/[^0-9]/g, "");
  if (to.length < 10 || to.length > 15) throw new Error("Add a valid WhatsApp notification number in Admin → Store settings, including country code.");
  const name = String(templateName || "zorix_new_order").trim().toLowerCase();
  if (!/^[a-z0-9_]{1,512}$/.test(name)) throw new Error("WhatsApp template name is invalid.");
  const address = [order.shipping_address.address, order.shipping_address.city, order.shipping_address.province, order.shipping_address.postalCode].filter(Boolean).join(", ");
  const lines = items.map(item => item.product_title + " × " + item.quantity + " — Rs. " + (item.line_total_paisa / 100).toLocaleString("en-PK"));
  const details = [
    "Order: " + order.order_number,
    "Customer: " + order.customer_name,
    "Phone: " + order.customer_phone,
    "Address: " + address,
    "Items: " + lines.join("; "),
    "Subtotal: Rs. " + (order.subtotal_paisa / 100).toLocaleString("en-PK"),
    "Shipping: Rs. " + (order.shipping_paisa / 100).toLocaleString("en-PK"),
    "Total: Rs. " + (order.total_paisa / 100).toLocaleString("en-PK"),
    "Payment: Cash on Delivery",
    "Note: " + (order.customer_note || "—")
  ].join("\n").slice(0, 1024);
  const version = String(env.WHATSAPP_GRAPH_VERSION || "v26.0").replace(/[^v0-9.]/g, "");
  const response = await fetch("https://graph.facebook.com/" + version + "/" + env.WHATSAPP_PHONE_NUMBER_ID + "/messages", {
    method: "POST",
    headers: { "authorization": "Bearer " + env.WHATSAPP_ACCESS_TOKEN, "content-type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to,
      type: "template",
      template: {
        name,
        language: { code: "en" },
        components: [{ type: "body", parameters: [{ type: "text", text: details }] }]
      }
    })
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result.error) throw new Error(String(result.error?.message || "WhatsApp API request failed (" + response.status + ").").slice(0, 280));
  return result.messages?.[0]?.id || "";
}

async function adminFor(request, env) {
  const token = cookie(request);
  if (!token) return null;
  const tokenHash = b64(await digest(token));
  return await env.DB.prepare("SELECT admins.id, admins.email, admins.role FROM admin_sessions JOIN admins ON admins.id = admin_sessions.admin_id WHERE admin_sessions.token_hash = ? AND admin_sessions.expires_at > datetime('now') AND admins.is_active = 1").bind(tokenHash).first();
}
async function route(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/$/, "") || "/";
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { "access-control-allow-methods": "GET,POST,PATCH,DELETE,OPTIONS", "access-control-allow-headers": "Content-Type", "access-control-max-age": "86400" } });
  if (path === "/health" && request.method === "GET") return json({ ok: true, service: "zorix-commerce-api", environment: env.ENVIRONMENT || "production" });
  if (path === "/v1/admin/setup-status" && request.method === "GET") {
    const count = await env.DB.prepare("SELECT COUNT(*) AS total FROM admins").first();
    return json({ setupRequired: (count?.total || 0) === 0 && Boolean(env.ADMIN_SETUP_TOKEN) });
  }
  if(path==="/v1/storefront/navigation"&&request.method==="GET"){
    const [settings,collections,pages]=await Promise.all([
      env.DB.prepare("SELECT key,value FROM store_settings WHERE key IN ('header_announcement','header_logo','header_links_json','header_show_search','header_show_account','header_show_cart','header_shop_label','header_pages_label','header_collections_label','header_home_link','contact_phone','whatsapp_country_code','whatsapp_number','bra_size_guide_json')").all().catch(()=>({results:[]})),
      env.DB.prepare("SELECT title,slug,description FROM collections WHERE is_active=1 ORDER BY sort_order,title").all(),
      env.DB.prepare("SELECT title,slug FROM content_pages WHERE status='published' ORDER BY title").all()
    ]);
    const config=Object.fromEntries(settings.results.map(x=>[x.key,x.value]));const waCode=String(config.whatsapp_country_code||"").replace(/\D/g,"");const waNumber=String(config.whatsapp_number||"").replace(/\D/g,"");config.contact_phone=waCode&&waNumber?waCode+waNumber:String(config.contact_phone||"");return json({settings:config,collections:collections.results,pages:pages.results});
  }

  if (path === "/v1/checkout/orders" && request.method === "POST") {
    const data = await body(request);
    const name = typeof data.customerName === "string" ? data.customerName.trim().slice(0,120) : "";
    const phone = typeof data.customerPhone === "string" ? data.customerPhone.trim().slice(0,30) : "";
    const email = typeof data.customerEmail === "string" && data.customerEmail.trim() ? data.customerEmail.trim().toLowerCase() : null;
    const address = typeof data.address === "string" ? data.address.trim().slice(0,500) : "";
    const city = typeof data.city === "string" ? data.city.trim().slice(0,100) : "";
    const province = typeof data.province === "string" ? data.province.trim().slice(0,100) : "";
    const postalCode = typeof data.postalCode === "string" ? data.postalCode.trim().slice(0,30) : "";
    const note = typeof data.customerNote === "string" ? data.customerNote.trim().slice(0,1000) : "";
    if (!name || phone.length < 7 || !address || !city || !province) return json({ error: "Please provide your name, valid phone, full address, city and province." }, 400);
    if (email && !validEmail(email)) return json({ error: "Enter a valid email address." }, 400);
    if (!Array.isArray(data.items) || !data.items.length || data.items.length > 20) return json({ error: "Your cart must contain between 1 and 20 items." }, 400);
    const settingsResult = await env.DB.prepare("SELECT key,value FROM store_settings WHERE key IN ('shipping_fee_paisa','cod_enabled','order_notification_email','order_notification_whatsapp','whatsapp_order_template')").all();
    const settings = Object.fromEntries(settingsResult.results.map(row => [row.key, row.value]));
    if (settings.cod_enabled === "false") return json({ error: "Cash on Delivery is currently unavailable." }, 400);
    const items = [], decrements = [];
    let subtotal = 0;
    for (const input of data.items) {
      const productId = typeof input.productId === "string" ? input.productId : "";
      const variantId = typeof input.variantId === "string" ? input.variantId : "";
      const quantity = Math.floor(Number(input.quantity));
      if (!productId || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) return json({ error: "Invalid product or quantity." }, 400);
      const product = await env.DB.prepare("SELECT id,title,sku,price_paisa,track_inventory,inventory_quantity FROM products WHERE id=? AND status='active'").bind(productId).first();
      if (!product) return json({ error: "A selected product is no longer available." }, 409);
      let variant = null;
      if (variantId) {
        variant = await env.DB.prepare("SELECT id,title,sku,size,color,price_paisa,inventory_quantity FROM product_variants WHERE id=? AND product_id=?").bind(variantId,productId).first();
        if (!variant) return json({ error: "A selected size or option is no longer available for " + product.title + "." }, 409);
        if (Number(variant.inventory_quantity) < quantity) return json({ error: "Insufficient stock for " + product.title + " (" + variant.title + ")." }, 409);
        decrements.push({kind:"variant",id:variant.id,quantity});
      } else {
        const variantCount = await env.DB.prepare("SELECT COUNT(*) AS total FROM product_variants WHERE product_id=?").bind(productId).first();
        if (Number(variantCount?.total||0)>0) return json({ error: "Please select an available size or option for " + product.title + "." }, 400);
        if (product.track_inventory && Number(product.inventory_quantity) < quantity) return json({ error: "Insufficient stock for " + product.title + "." }, 409);
        if (product.track_inventory) decrements.push({kind:"product",id:product.id,quantity});
      }
      const unitPrice = variant && variant.price_paisa != null ? Number(variant.price_paisa) : Number(product.price_paisa) || 0;
      const lineTotal = unitPrice * quantity;
      if (!Number.isSafeInteger(lineTotal) || lineTotal < 0) return json({ error: "Invalid product price." }, 400);
      subtotal += lineTotal;
      items.push({product_id:product.id,product_title:product.title,sku:variant?.sku||product.sku,variant_title:variant?.title||"",quantity,unit_price_paisa:unitPrice,line_total_paisa:lineTotal});
    }
    if (!Number.isSafeInteger(subtotal)) return json({error:"Order subtotal is invalid."},400);
    const shipping = Math.max(0,Math.floor(Number(settings.shipping_fee_paisa)||0));
    const total = subtotal + shipping;
    if (!Number.isSafeInteger(total)) return json({error:"Order total is invalid."},400);
    const orderId = crypto.randomUUID();
    const orderNumber = "ZR-" + new Date().toISOString().slice(2,10).replace(/-/g,"") + "-" + random(4).slice(0,6).toUpperCase();
    const shippingAddress = {address,city,province,postalCode};
    const applied=[];
    for(const stock of decrements){
      const result=stock.kind==="variant"
        ? await env.DB.prepare("UPDATE product_variants SET inventory_quantity=inventory_quantity-? WHERE id=? AND inventory_quantity>=?").bind(stock.quantity,stock.id,stock.quantity).run()
        : await env.DB.prepare("UPDATE products SET inventory_quantity=inventory_quantity-?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND inventory_quantity>=?").bind(stock.quantity,stock.id,stock.quantity).run();
      if(result.meta.changes!==1){
        for(const done of applied){if(done.kind==="variant")await env.DB.prepare("UPDATE product_variants SET inventory_quantity=inventory_quantity+? WHERE id=?").bind(done.quantity,done.id).run().catch(()=>{});else await env.DB.prepare("UPDATE products SET inventory_quantity=inventory_quantity+?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(done.quantity,done.id).run().catch(()=>{});}
        return json({error:"Stock changed while placing your order. Please refresh your bag and try again."},409);
      }
      applied.push(stock);
    }
    const statements=[
      env.DB.prepare("INSERT INTO orders (id,order_number,customer_name,customer_email,customer_phone,shipping_address_json,payment_method,payment_status,status,subtotal_paisa,shipping_paisa,discount_paisa,total_paisa,customer_note) VALUES (?,?,?,?,?,?,'cod','pending','pending',?,?,0,?,?)").bind(orderId,orderNumber,name,email,phone,JSON.stringify(shippingAddress),subtotal,shipping,total,note),
      ...items.map(item=>env.DB.prepare("INSERT INTO order_items (id,order_id,product_id,product_title,sku,variant_title,quantity,unit_price_paisa,line_total_paisa) VALUES (?,?,?,?,?,?,?,?,?)").bind(crypto.randomUUID(),orderId,item.product_id,item.product_title,item.sku,item.variant_title,item.quantity,item.unit_price_paisa,item.line_total_paisa)),
      env.DB.prepare("INSERT INTO order_status_events (id,order_id,from_status,to_status,note) VALUES (?, ?, NULL, 'pending', 'Order placed through storefront')").bind(crypto.randomUUID(),orderId),
      env.DB.prepare("INSERT INTO analytics_events (id,event_name,path,order_id,metadata_json) VALUES (?, 'purchase', '/checkout', ?, ?)").bind(crypto.randomUUID(),orderId,JSON.stringify({orderNumber,totalPaisa:total,itemCount:items.length}))
    ];
    try{await env.DB.batch(statements);}catch(error){
      for(const done of applied){if(done.kind==="variant")await env.DB.prepare("UPDATE product_variants SET inventory_quantity=inventory_quantity+? WHERE id=?").bind(done.quantity,done.id).run().catch(()=>{});else await env.DB.prepare("UPDATE products SET inventory_quantity=inventory_quantity+?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(done.quantity,done.id).run().catch(()=>{});}
      console.error("Order creation failed:",error);return json({error:"Your order could not be saved. Please try again."},500);
    }
    const order={order_number:orderNumber,customer_name:name,customer_email:email,customer_phone:phone,shipping_address:shippingAddress,customer_note:note,subtotal_paisa:subtotal,shipping_paisa:shipping,total_paisa:total};
    let notificationSent=false,notificationError="";
    try{if(!settings.order_notification_email)throw new Error("Add an Order notification email in Admin → Store settings.");await smtpSendOrderEmail(env,settings.order_notification_email,order,items);notificationSent=true;}catch(error){notificationError=String(error?.message||error).slice(0,300);console.error("Order notification failed:",notificationError);}
    let whatsappSent=false,whatsappError="";
    try{if(!settings.order_notification_whatsapp)throw new Error("Add a WhatsApp notification number in Admin → Store settings.");await whatsappSendOrder(env,settings.order_notification_whatsapp,settings.whatsapp_order_template||"zorix_new_order",order,items);whatsappSent=true;}catch(error){whatsappError=String(error?.message||error).slice(0,300);console.error("Order WhatsApp notification failed:",whatsappError);}
    return json({ok:true,orderNumber,totalPaisa:total,notificationSent,...(notificationError?{notificationError}:{}),whatsappSent,...(whatsappError?{whatsappError}:{})},201);
  }
  const publicAdminPaths = new Set(["/v1/admin/setup-status", "/v1/admin/setup", "/v1/admin/login", "/v1/admin/logout"]);
  const admin = path.startsWith("/v1/admin/") && !publicAdminPaths.has(path) ? await adminFor(request, env) : null;
  if (path.startsWith("/v1/admin/") && !publicAdminPaths.has(path) && !admin) return json({ error: "Unauthorised" }, 401);
  if(admin){
    const selfService=["/v1/admin/me","/v1/admin/logout","/v1/admin/sessions","/v1/admin/password"].includes(path);
    if(admin.role==="fulfillment"&&!selfService&&!path.startsWith("/v1/admin/orders"))return json({error:"Your fulfillment role cannot access this area."},403);
    if(admin.role==="editor"&&(path.startsWith("/v1/admin/orders")||path.startsWith("/v1/admin/settings")||path.startsWith("/v1/admin/users")))return json({error:"Your editor role cannot access this area."},403);
  }
  if (path === "/v1/admin/setup" && request.method === "POST") {
    try {
    if (!env.ADMIN_SETUP_TOKEN) return json({ error: "Admin setup is not configured on the server." }, 503);
    const data = await body(request);
    if (typeof data.setupToken !== "string" || data.setupToken.length < 32) return json({ error: "Invalid setup credentials." }, 401);
    const expected = enc.encode(env.ADMIN_SETUP_TOKEN), supplied = enc.encode(data.setupToken);
    let mismatch = expected.length ^ supplied.length;
    for (let i = 0; i < Math.max(expected.length, supplied.length); i++) mismatch |= (expected[i] || 0) ^ (supplied[i] || 0);
    if (mismatch !== 0) return json({ error: "Invalid setup credentials." }, 401);
    const email = typeof data.email === "string" ? data.email.trim().toLowerCase() : "";
    if (!validEmail(email) || email !== "zorixfit@admin.com") return json({ error: "Use the authorised store-owner email." }, 400);
    if (typeof data.password !== "string" || data.password.length < 12 || data.password.length > 128) return json({ error: "Password must be between 12 and 128 characters." }, 400);
    const adminId = crypto.randomUUID();
    const passwordHash = await hashPassword(data.password);
    const inserted = await env.DB.prepare("INSERT INTO admins (id,email,password_hash,role,is_active) SELECT ?, ?, ?, 'owner', 1 WHERE NOT EXISTS (SELECT 1 FROM admins) AND EXISTS (SELECT 1 FROM store_setup WHERE id=1 AND admin_created=0)").bind(adminId,email,passwordHash).run();
    if (inserted.meta.changes !== 1) return json({ error: "Initial setup has already been completed." }, 409);
    await env.DB.prepare("UPDATE store_setup SET admin_created=1, completed_at=CURRENT_TIMESTAMP WHERE id=1 AND admin_created=0").run();
    return json({ ok: true, message: "Owner account created. You can now sign in." }, 201);
    } catch (error) {
      console.error("ZORIX owner setup failed:", error);
      return json({ error: "Owner setup failed.", diagnostic: String(error?.message || error).slice(0, 240) }, 500);
    }
  }
  if (path === "/v1/admin/login" && request.method === "POST") {
    const data = await body(request);
    const email = typeof data.email === "string" ? data.email.trim().toLowerCase() : "";
    if (!validEmail(email) || typeof data.password !== "string" || data.password.length > 128) return json({ error: "Invalid email or password." }, 400);
    const row = await env.DB.prepare("SELECT id,email,role,password_hash,is_active FROM admins WHERE email=? COLLATE NOCASE").bind(email).first();
    if (!row || row.is_active !== 1 || !(await verifyPassword(data.password,row.password_hash))) return json({ error: "Invalid email or password." }, 401);
    const token = random(32), tokenHash = b64(await digest(token));
    const expires = new Date(Date.now()+SESSION_DAYS*86400000).toISOString().replace("T"," ").slice(0,19);
    await env.DB.prepare("INSERT INTO admin_sessions (id,admin_id,token_hash,expires_at) VALUES (?,?,?,?)").bind(crypto.randomUUID(),row.id,tokenHash,expires).run();
    await env.DB.prepare("INSERT INTO admin_audit_logs (id,admin_id,action,entity_type,entity_id) VALUES (?,?,'login','admin',?)").bind(crypto.randomUUID(),row.id,row.id).run();
    return json({ admin:{id:row.id,email:row.email,role:row.role} },200,{ "set-cookie":setCookie(token,SESSION_DAYS*86400) });
  }
  if (path === "/v1/admin/logout" && request.method === "POST") {
    const token = cookie(request);
    if (token) await env.DB.prepare("DELETE FROM admin_sessions WHERE token_hash=?").bind(b64(await digest(token))).run();
    return json({ok:true},200,{"set-cookie":setCookie("",0)});
  }
  if (path === "/v1/admin/me" && request.method === "GET") {
    const admin = await adminFor(request,env);
    return admin ? json({admin}) : json({error:"Unauthorised"},401);
  }
  if (path === "/v1/admin/overview" && request.method === "GET") {
    const admin = await adminFor(request,env);
    if (!admin) return json({error:"Unauthorised"},401);
    const [orders,products,customers,sales,lowStock,recent] = await Promise.all([
      env.DB.prepare("SELECT COUNT(*) AS total FROM orders WHERE is_deleted=0").first(),
      env.DB.prepare("SELECT COUNT(*) AS total FROM products WHERE status='active'").first(),
      env.DB.prepare("SELECT COUNT(DISTINCT customer_phone) AS total FROM orders WHERE is_deleted=0").first(),
      env.DB.prepare("SELECT COALESCE(SUM(total_paisa),0) AS total FROM orders WHERE is_deleted=0 AND status NOT IN ('cancelled','returned')").first(),
      env.DB.prepare("SELECT COUNT(*) AS total FROM products WHERE status='active' AND track_inventory=1 AND inventory_quantity<=5").first(),
      env.DB.prepare("SELECT id,order_number,customer_name,total_paisa,status,created_at FROM orders WHERE is_deleted=0 ORDER BY created_at DESC LIMIT 6").all()
    ]);
    return json({stats:{orders:orders?.total||0,products:products?.total||0,customers:customers?.total||0,revenuePaisa:sales?.total||0,lowStock:lowStock?.total||0},recentOrders:recent.results});
  }
  if (path === "/v1/admin/products" && request.method === "GET") {
    const result = await env.DB.prepare("SELECT id,title,slug,description,status,product_type,price_paisa,compare_at_price_paisa,sku,track_inventory,inventory_quantity,featured,created_at FROM products ORDER BY created_at DESC LIMIT 200").all();
    return json({ data: result.results });
  }
  if (path === "/v1/admin/products" && request.method === "POST") {
    const data = await body(request);
    const title = typeof data.title === "string" ? data.title.trim() : "";
    const price = Number(data.pricePaisa);
    if (!title || title.length > 180 || !Number.isSafeInteger(price) || price < 0) return json({ error: "Enter a product title and valid price in paisa." }, 400);
    const slug = (typeof data.slug === "string" && data.slug.trim() ? data.slug : title).toLowerCase().trim().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,180);
    const id = crypto.randomUUID();
    try {
      await env.DB.prepare("INSERT INTO products (id,title,slug,description,status,product_type,price_paisa,compare_at_price_paisa,sku,track_inventory,inventory_quantity,featured) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)")
        .bind(id,title,slug,typeof data.description === "string" ? data.description : "",data.status === "active" ? "active" : "draft",typeof data.productType === "string" ? data.productType : "standard",price,Number.isSafeInteger(Number(data.compareAtPricePaisa)) && Number(data.compareAtPricePaisa) > 0 ? Number(data.compareAtPricePaisa) : null,typeof data.sku === "string" && data.sku ? data.sku : null,data.trackInventory === false ? 0 : 1,Math.max(0,Math.floor(Number(data.inventoryQuantity)||0)),data.featured ? 1 : 0).run();
      await env.DB.prepare("INSERT INTO admin_audit_logs (id,admin_id,action,entity_type,entity_id,details_json) VALUES (?,?,'create','product',?,?)").bind(crypto.randomUUID(),admin.id,id,JSON.stringify({title})).run();
      return json({ ok:true,id },201);
    } catch (error) { return json({ error: String(error?.message || "Could not create product").includes("UNIQUE") ? "Product slug or SKU already exists." : "Could not create product." },400); }
  }
  const productMatch = path.match(/^\/v1\/admin\/products\/([^/]+)$/);
  if (productMatch && request.method === "GET") { const product=await env.DB.prepare("SELECT * FROM products WHERE id=?").bind(productMatch[1]).first(); return product?json({product}):json({error:"Product not found."},404); }
  if (productMatch && request.method === "PATCH") {
    const data = await body(request);
    const id = productMatch[1];
    const allowed = ["title","slug","description","status","product_type","price_paisa","compare_at_price_paisa","sku","track_inventory","inventory_quantity","featured"];
    const columns = { title:"title",slug:"slug",description:"description",status:"status",productType:"product_type",vendor:"vendor",pricePaisa:"price_paisa",compareAtPricePaisa:"compare_at_price_paisa",sku:"sku",trackInventory:"track_inventory",inventoryQuantity:"inventory_quantity",featured:"featured",seoTitle:"seo_title",seoDescription:"seo_description" };
    const sets = [], values = [];
    for (const [key,column] of Object.entries(columns)) if (Object.prototype.hasOwnProperty.call(data,key)) { sets.push(column+"=?"); let value=data[key]; if (["trackInventory","featured"].includes(key)) value=value?1:0; if (["pricePaisa","compareAtPricePaisa","inventoryQuantity"].includes(key)) value=Number(value); values.push(value); }
    if (!sets.length) return json({error:"No editable fields supplied."},400);
    sets.push("updated_at=CURRENT_TIMESTAMP");
    try {
      const result=await env.DB.prepare("UPDATE products SET "+sets.join(",")+" WHERE id=?").bind(...values,id).run();
      if (!result.meta.changes) return json({error:"Product not found."},404);
      await env.DB.prepare("INSERT INTO admin_audit_logs (id,admin_id,action,entity_type,entity_id) VALUES (?,?,'update','product',?)").bind(crypto.randomUUID(),admin.id,id).run();
      return json({ok:true});
    } catch { return json({error:"Could not update product. Check unique slug and SKU."},400); }
  }
  if (productMatch && request.method === "DELETE") {
    const existing=await env.DB.prepare("SELECT id,title FROM products WHERE id=?").bind(productMatch[1]).first();
    if(!existing)return json({error:"Product not found."},404);
    await env.DB.prepare("DELETE FROM products WHERE id=?").bind(productMatch[1]).run();
    await env.DB.prepare("INSERT INTO admin_audit_logs (id,admin_id,action,entity_type,entity_id,details_json) VALUES (?,?,'delete','product',?,?)").bind(crypto.randomUUID(),admin.id,productMatch[1],JSON.stringify({title:existing.title})).run();
    return json({ok:true});
  }
  if (path === "/v1/admin/collections" && request.method === "GET") {
    const result=await env.DB.prepare("SELECT c.id,c.title,c.slug,c.description,c.image_key,c.sort_order,c.is_active,COUNT(cp.product_id) AS product_count FROM collections c LEFT JOIN collection_products cp ON cp.collection_id=c.id GROUP BY c.id ORDER BY c.sort_order,c.title").all();
    return json({data:result.results});
  }
  if (path === "/v1/admin/collections" && request.method === "POST") {
    const data=await body(request), title=typeof data.title==="string"?data.title.trim():"";
    const slug=(typeof data.slug==="string"&&data.slug.trim()?data.slug:title).toLowerCase().trim().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,180);
    if(!title||!slug)return json({error:"Collection title is required."},400);
    const id=crypto.randomUUID();
    try {
      await env.DB.prepare("INSERT INTO collections (id,title,slug,description,sort_order,is_active) VALUES (?,?,?,?,?,1)").bind(id,title,slug,typeof data.description==="string"?data.description:"",Math.max(0,Math.floor(Number(data.sortOrder)||0))).run();
      await env.DB.prepare("INSERT INTO admin_audit_logs (id,admin_id,action,entity_type,entity_id) VALUES (?,?,'create','collection',?)").bind(crypto.randomUUID(),admin.id,id).run();
      return json({ok:true,id},201);
    } catch { return json({error:"Collection slug already exists."},400); }
  }
  const collectionMatch=path.match(/^\/v1\/admin\/collections\/([^/]+)$/);
  if(collectionMatch&&request.method==="PATCH"){
    const data=await body(request), id=collectionMatch[1];
    const allowed={title:"title",slug:"slug",description:"description",isActive:"is_active",sortOrder:"sort_order",imageKey:"image_key",seoTitle:"seo_title",seoDescription:"seo_description"};
    const sets=[],values=[];
    for(const [key,col] of Object.entries(allowed))if(Object.prototype.hasOwnProperty.call(data,key)){sets.push(col+"=?");values.push(key==="isActive"?(data[key]?1:0):data[key]);}
    if(!sets.length)return json({error:"No fields supplied."},400);
    sets.push("updated_at=CURRENT_TIMESTAMP");
    try{const r=await env.DB.prepare("UPDATE collections SET "+sets.join(",")+" WHERE id=?").bind(...values,id).run();if(!r.meta.changes)return json({error:"Collection not found."},404);return json({ok:true});}catch{return json({error:"Could not update collection."},400);}
  }
  if(collectionMatch&&request.method==="DELETE"){const existing=await env.DB.prepare("SELECT id,title FROM collections WHERE id=?").bind(collectionMatch[1]).first();if(!existing)return json({error:"Collection not found."},404);await env.DB.prepare("DELETE FROM collections WHERE id=?").bind(collectionMatch[1]).run();await env.DB.prepare("INSERT INTO admin_audit_logs (id,admin_id,action,entity_type,entity_id,details_json) VALUES (?,?,'delete','collection',?,?)").bind(crypto.randomUUID(),admin.id,collectionMatch[1],JSON.stringify({title:existing.title})).run();return json({ok:true});}
  if(path==="/v1/admin/orders"&&request.method==="GET"){
    const status=url.searchParams.get("status"), q=url.searchParams.get("q");
    let sql="SELECT id,order_number,customer_name,customer_phone,status,payment_status,total_paisa,created_at FROM orders",where=["is_deleted=0"],values=[];
    if(status){where.push("status=?");values.push(status);}
    if(q){where.push("(order_number LIKE ? OR customer_name LIKE ? OR customer_phone LIKE ?)");values.push("%"+q+"%","%"+q+"%","%"+q+"%");}
    if(where.length)sql+=" WHERE "+where.join(" AND ");
    const result=await env.DB.prepare(sql+" ORDER BY created_at DESC LIMIT 200").bind(...values).all();
    return json({data:result.results});
  }
  if(path==="/v1/admin/orders"&&request.method==="DELETE"){const d=await body(request),id=typeof d.id==="string"?d.id:"";if(!id)return json({error:"Order id is required."},400);const result=await env.DB.prepare("UPDATE orders SET is_deleted=1,updated_at=CURRENT_TIMESTAMP WHERE id=? AND is_deleted=0").bind(id).run();if(!result.meta.changes)return json({error:"Order not found or already deleted."},404);await env.DB.prepare("INSERT INTO admin_audit_logs (id,admin_id,action,entity_type,entity_id,details_json) VALUES (?, ?, 'delete', 'order', ?, ?)").bind(crypto.randomUUID(),admin.id,id,JSON.stringify({softDelete:true})).run();return json({ok:true});}
  if(path==="/v1/admin/orders"&&request.method==="PATCH"){
    const data=await body(request), id=typeof data.id==="string"?data.id:"", status=typeof data.status==="string"?data.status:"";
    const allowed=["pending","confirmed","processing","shipped","delivered","cancelled","returned"];
    if(!id||!allowed.includes(status))return json({error:"Choose a valid order status."},400);
    const old=await env.DB.prepare("SELECT status FROM orders WHERE id=? AND is_deleted=0").bind(id).first();
    if(!old)return json({error:"Order not found."},404);
    await env.DB.prepare("UPDATE orders SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND is_deleted=0").bind(status,id).run();
    await env.DB.prepare("INSERT INTO order_status_events (id,order_id,from_status,to_status,note,created_by_admin_id) VALUES (?,?,?,?,?,?)").bind(crypto.randomUUID(),id,old.status,status,typeof data.note==="string"?data.note:"",admin.id).run();
    await env.DB.prepare("INSERT INTO admin_audit_logs (id,admin_id,action,entity_type,entity_id) VALUES (?,?,'status_change','order',?)").bind(crypto.randomUUID(),admin.id,id).run();
    return json({ok:true});
  }
  if(path==="/v1/admin/users"&&request.method==="GET"){
    if(admin.role!=="owner")return json({error:"Only the store owner can manage admin users."},403);
    const r=await env.DB.prepare("SELECT id,email,role,is_active,created_at FROM admins ORDER BY created_at").all();
    return json({data:r.results});
  }
  if(path==="/v1/admin/users"&&request.method==="POST"){
    if(admin.role!=="owner")return json({error:"Only the store owner can manage admin users."},403);
    const d=await body(request),email=typeof d.email==="string"?d.email.trim().toLowerCase():"",password=typeof d.password==="string"?d.password:"",role=["admin","editor","fulfillment"].includes(d.role)?d.role:"";
    if(!validEmail(email)||password.length<12||password.length>128||!role)return json({error:"Enter a valid email, password of at least 12 characters and an allowed role."},400);
    try{const id=crypto.randomUUID();await env.DB.prepare("INSERT INTO admins (id,email,password_hash,role,is_active) VALUES (?,?,?,?,1)").bind(id,email,await hashPassword(password),role).run();await env.DB.prepare("INSERT INTO admin_audit_logs (id,admin_id,action,entity_type,entity_id) VALUES (?,?,'create','admin',?)").bind(crypto.randomUUID(),admin.id,id).run();return json({ok:true,id},201);}catch{return json({error:"That admin email is already registered."},409);}
  }
  const userPasswordMatch=path.match(/^\/v1\/admin\/users\/([^/]+)\/password$/);
  if(userPasswordMatch&&request.method==="POST"){
    if(admin.role!=="owner")return json({error:"Only the store owner can reset staff passwords."},403);
    const d=await body(request),target=await env.DB.prepare("SELECT id,role FROM admins WHERE id=?").bind(userPasswordMatch[1]).first();
    if(!target)return json({error:"Admin user not found."},404);
    if(target.role==="owner")return json({error:"Owner password must be changed from the owner's own account."},400);
    if(typeof d.newPassword!=="string"||d.newPassword.length<12||d.newPassword.length>128)return json({error:"Temporary password must be 12–128 characters."},400);
    await env.DB.prepare("UPDATE admins SET password_hash=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(await hashPassword(d.newPassword),target.id).run();
    await env.DB.prepare("DELETE FROM admin_sessions WHERE admin_id=?").bind(target.id).run();
    await env.DB.prepare("INSERT INTO admin_audit_logs (id,admin_id,action,entity_type,entity_id) VALUES (?,?,'password_reset','admin',?)").bind(crypto.randomUUID(),admin.id,target.id).run();
    return json({ok:true,message:"Password reset. The staff member must sign in again."});
  }
  const userMatch=path.match(/^\/v1\/admin\/users\/([^/]+)$/);
  if(userMatch&&request.method==="PATCH"){
    if(admin.role!=="owner")return json({error:"Only the store owner can manage admin users."},403);
    const d=await body(request),target=await env.DB.prepare("SELECT id,role FROM admins WHERE id=?").bind(userMatch[1]).first();
    if(!target)return json({error:"Admin user not found."},404);
    if(target.role==="owner")return json({error:"The owner account cannot be changed here."},400);
    if(target.id===admin.id&&d.isActive===false)return json({error:"You cannot deactivate your own account."},400);
    const sets=[],values=[];
    if(["admin","editor","fulfillment"].includes(d.role)){sets.push("role=?");values.push(d.role);}
    if(typeof d.isActive==="boolean"){sets.push("is_active=?");values.push(d.isActive?1:0);}
    if(!sets.length)return json({error:"No valid changes supplied."},400);
    sets.push("updated_at=CURRENT_TIMESTAMP");
    await env.DB.prepare("UPDATE admins SET "+sets.join(",")+" WHERE id=?").bind(...values,userMatch[1]).run();
    if(d.isActive===false)await env.DB.prepare("DELETE FROM admin_sessions WHERE admin_id=?").bind(userMatch[1]).run();
    await env.DB.prepare("INSERT INTO admin_audit_logs (id,admin_id,action,entity_type,entity_id) VALUES (?,?,'update','admin',?)").bind(crypto.randomUUID(),admin.id,userMatch[1]).run();
    return json({ok:true});
  }
  if(path==="/v1/admin/sessions"&&request.method==="GET"){
    const sql=admin.role==="owner"?"SELECT s.id,s.admin_id,a.email,a.role,s.created_at,s.expires_at FROM admin_sessions s JOIN admins a ON a.id=s.admin_id WHERE s.expires_at>datetime('now') ORDER BY s.created_at DESC":"SELECT s.id,s.admin_id,a.email,a.role,s.created_at,s.expires_at FROM admin_sessions s JOIN admins a ON a.id=s.admin_id WHERE s.admin_id=? AND s.expires_at>datetime('now') ORDER BY s.created_at DESC";
    const r=admin.role==="owner"?await env.DB.prepare(sql).all():await env.DB.prepare(sql).bind(admin.id).all();
    return json({data:r.results});
  }
  const sessionMatch=path.match(/^\/v1\/admin\/sessions\/([^/]+)$/);
  if(sessionMatch&&request.method==="DELETE"){
    const r=admin.role==="owner"?await env.DB.prepare("DELETE FROM admin_sessions WHERE id=?").bind(sessionMatch[1]).run():await env.DB.prepare("DELETE FROM admin_sessions WHERE id=? AND admin_id=?").bind(sessionMatch[1],admin.id).run();
    return r.meta.changes?json({ok:true}):json({error:"Session not found or not permitted."},404);
  }
  if(path==="/v1/admin/password"&&request.method==="POST"){
    const d=await body(request),row=await env.DB.prepare("SELECT password_hash FROM admins WHERE id=?").bind(admin.id).first();
    if(typeof d.currentPassword!=="string"||!(await verifyPassword(d.currentPassword,row?.password_hash)))return json({error:"Current password is incorrect."},401);
    if(typeof d.newPassword!=="string"||d.newPassword.length<12||d.newPassword.length>128)return json({error:"New password must be 12–128 characters."},400);
    const token=cookie(request),tokenHash=token?b64(await digest(token)):"";
    await env.DB.prepare("UPDATE admins SET password_hash=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(await hashPassword(d.newPassword),admin.id).run();
    await env.DB.prepare("DELETE FROM admin_sessions WHERE admin_id=? AND token_hash<>?").bind(admin.id,tokenHash).run();
    await env.DB.prepare("INSERT INTO admin_audit_logs (id,admin_id,action,entity_type,entity_id) VALUES (?,?,'password_change','admin',?)").bind(crypto.randomUUID(),admin.id,admin.id).run();
    return json({ok:true,message:"Password updated. Other sessions were signed out."});
  }
  if(path==="/v1/admin/newsletter"&&request.method==="GET"){
    const q=String(url.searchParams.get("q")||"").slice(0,100),status=url.searchParams.get("status");
    const where=[],binds=[];if(q){where.push("email LIKE ?");binds.push("%"+q+"%");}if(status==="active"||status==="unsubscribed"){where.push("status=?");binds.push(status);}
    const rows=await env.DB.prepare("SELECT id,email,status,source,consent_at,unsubscribed_at,created_at FROM newsletter_subscribers "+(where.length?"WHERE "+where.join(" AND "):"")+" ORDER BY created_at DESC LIMIT 500").bind(...binds).all();
    const counts=await env.DB.prepare("SELECT COUNT(*) AS total,SUM(CASE WHEN status='active' THEN 1 ELSE 0 END) AS active FROM newsletter_subscribers").first();
    return json({data:rows.results,total:Number(counts?.total||0),active:Number(counts?.active||0)});
  }
  if(path==="/v1/admin/newsletter"&&request.method==="PATCH"){
    const d=await body(request);if(typeof d.id!=="string"||!["active","unsubscribed"].includes(d.status))return json({error:"Subscriber id and valid status required."},400);
    await env.DB.prepare("UPDATE newsletter_subscribers SET status=?,unsubscribed_at=CASE WHEN ?='unsubscribed' THEN CURRENT_TIMESTAMP ELSE NULL END WHERE id=?").bind(d.status,d.status,d.id).run();return json({ok:true});
  }
  if(path==="/v1/admin/analytics/visitors"&&request.method==="GET"){
    const days=Math.min(365,Math.max(1,Number(url.searchParams.get("days")||30)));
    const totals=await env.DB.prepare("SELECT COUNT(DISTINCT anonymous_id) AS visitors,COUNT(DISTINCT session_id) AS sessions,COUNT(*) AS page_views FROM analytics_events WHERE created_at>=datetime('now',?) AND event_name='page_view'").bind("-"+days+" days").first();
    const countries=await env.DB.prepare("SELECT country_code,COUNT(DISTINCT anonymous_id) AS visitors FROM analytics_events WHERE created_at>=datetime('now',?) AND event_name='page_view' AND country_code IS NOT NULL GROUP BY country_code ORDER BY visitors DESC LIMIT 20").bind("-"+days+" days").all();
    const cities=await env.DB.prepare("SELECT city,region,country_code,COUNT(DISTINCT anonymous_id) AS visitors FROM analytics_events WHERE created_at>=datetime('now',?) AND event_name='page_view' AND city IS NOT NULL GROUP BY city,region,country_code ORDER BY visitors DESC LIMIT 30").bind("-"+days+" days").all();
    return json({days,visitors:Number(totals?.visitors||0),sessions:Number(totals?.sessions||0),pageViews:Number(totals?.page_views||0),countries:countries.results,cities:cities.results});
  }
  if(path==="/v1/admin/analytics"&&request.method==="GET"){
    const days=Math.min(365,Math.max(1,Number(url.searchParams.get("days")||30))),from=url.searchParams.get("from"),to=url.searchParams.get("to");
    const validDate=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v);
    const useRange=validDate(from)&&validDate(to),where=useRange?"created_at>=? AND created_at<?":"created_at>=datetime('now',?)",binds=useRange?[from+" 00:00:00",to+" 23:59:59"]:["-"+days+" days"];
    const events=await env.DB.prepare("SELECT event_name,COUNT(*) AS total FROM analytics_events WHERE "+where+" GROUP BY event_name ORDER BY event_name").bind(...binds).all();
    const orders=await env.DB.prepare("SELECT COUNT(*) AS total,COALESCE(SUM(total_paisa),0) AS revenue FROM orders WHERE "+where+" AND is_deleted=0 AND status NOT IN ('cancelled','returned')").bind(...binds).first();
    const counts=Object.fromEntries(events.results.map(x=>[x.event_name,Number(x.total)]));
    const funnel=["page_view","product_view","add_to_cart","checkout_start","completed_order"].map(name=>({event:name,total:counts[name]||0}));
    return json({days,from:useRange?from:null,to:useRange?to:null,events:events.results,funnel,orders:orders?.total||0,revenuePaisa:orders?.revenue||0,conversionRate:counts.page_view?Number(((counts.completed_order||0)/counts.page_view*100).toFixed(2)):0});
  }
  if(path==="/v1/newsletter/subscribe"&&request.method==="POST"){
    const d=await body(request),email=String(d.email||"").trim().toLowerCase(),source=String(d.source||"footer").slice(0,40);
    if(!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)||email.length>254)return json({error:"Enter a valid email address."},400);
    const id=crypto.randomUUID();
    try{await env.DB.prepare("INSERT INTO newsletter_subscribers (id,email,source) VALUES (?,?,?)").bind(id,email,source).run();return json({ok:true,message:"You are subscribed."},201);}
    catch{const existing=await env.DB.prepare("SELECT id,status FROM newsletter_subscribers WHERE email=?").bind(email).first();if(existing?.status==="active")return json({ok:true,message:"This email is already subscribed."});if(existing){await env.DB.prepare("UPDATE newsletter_subscribers SET status='active',source=?,consent_at=CURRENT_TIMESTAMP,unsubscribed_at=NULL WHERE id=?").bind(source,existing.id).run();return json({ok:true,message:"Subscription reactivated."});}return json({error:"Unable to save subscription."},500);}
  }
  if(path==="/v1/analytics/events"&&request.method==="POST"){
    const d=await body(request),allowed=["page_view","product_view","add_to_cart","checkout_start","completed_order"];
    if(!allowed.includes(d.eventName)||typeof d.path!=="string")return json({error:"Invalid analytics event."},400);
    const anonymous=typeof d.anonymousId==="string"?d.anonymousId.slice(0,64):null,session=typeof d.sessionId==="string"?d.sessionId.slice(0,64):null;
    const cf=request.cf||{},country=typeof cf.country==="string"?cf.country.slice(0,2):null,city=typeof cf.city==="string"?cf.city.slice(0,100):null,region=typeof cf.region==="string"?cf.region.slice(0,100):null;
    await env.DB.prepare("INSERT INTO analytics_events (id,event_name,anonymous_id,session_id,path,product_id,metadata_json,country_code,city,region) VALUES (?,?,?,?,?,?,?,?,?,?)").bind(crypto.randomUUID(),d.eventName,anonymous,session,d.path.slice(0,500),typeof d.productId==="string"?d.productId:null,JSON.stringify(d.metadata&&typeof d.metadata==="object"?d.metadata:{}).slice(0,2000),country,city,region).run();
    return json({ok:true},201);
  }
  if(path==="/v1/admin/content"&&request.method==="GET"){
    const [sections,pages]=await Promise.all([env.DB.prepare("SELECT * FROM homepage_sections ORDER BY sort_order").all(),env.DB.prepare("SELECT * FROM content_pages ORDER BY title").all()]);
    return json({sections:sections.results,pages:pages.results});
  }
  if(path==="/v1/admin/content/sections"&&request.method==="PATCH"){
    const data=await body(request);
    if(typeof data.id!=="string")return json({error:"Section id required."},400);
    const sets=[],values=[];
    for(const key of ["title","subtitle","body","settingsJson","isVisible","sortOrder"]){if(Object.prototype.hasOwnProperty.call(data,key)){sets.push((({settingsJson:"settings_json",isVisible:"is_visible",sortOrder:"sort_order"})[key]||key)+"=?");values.push(key==="isVisible"?(data[key]?1:0):key==="settingsJson"?JSON.stringify(data[key]):data[key]);}}
    if(!sets.length)return json({error:"No section fields supplied."},400);
    sets.push("updated_at=CURRENT_TIMESTAMP");
    await env.DB.prepare("UPDATE homepage_sections SET "+sets.join(",")+" WHERE id=?").bind(...values,data.id).run();
    return json({ok:true});
  }
  if(path==="/v1/admin/media"&&request.method==="GET"){
    const result=await env.DB.prepare("SELECT id,storage_key,delivery_url,file_name,content_type,size_bytes,alt_text,created_at FROM media_assets ORDER BY created_at DESC LIMIT 300").all();
    return json({data:result.results,cloudinaryConfigured:Boolean(env.CLOUDINARY_CLOUD_NAME&&env.CLOUDINARY_API_KEY&&env.CLOUDINARY_API_SECRET)});
  }
  if(path==="/v1/admin/media"&&request.method==="POST"){
    const d=await body(request),publicId=typeof d.publicId==="string"?d.publicId.trim():"",urlValue=typeof d.url==="string"?d.url.trim():"",fileName=typeof d.fileName==="string"?d.fileName.slice(0,255):"upload",contentType=typeof d.contentType==="string"?d.contentType:"image/jpeg",size=Number(d.sizeBytes);
    if(!/^zorix\/(products|collections|site)\/[A-Za-z0-9_/-]+$/.test(publicId)||!urlValue.startsWith("https://res.cloudinary.com/")||!contentType.startsWith("image/")||!Number.isSafeInteger(size)||size<1||size>10485760)return json({error:"Invalid upload metadata. Use an image up to 10 MB in a ZORIX folder."},400);
    const id=crypto.randomUUID();
    try{await env.DB.prepare("INSERT INTO media_assets (id,storage_key,delivery_url,file_name,content_type,size_bytes,alt_text) VALUES (?,?,?,?,?,?,?)").bind(id,publicId,urlValue,fileName,contentType,size,typeof d.altText==="string"?d.altText.slice(0,500):"").run();return json({ok:true,id},201);}catch{return json({error:"This Cloudinary asset is already registered."},409);}
  }
  const mediaMatch=path.match(/^\/v1\/admin\/media\/([^/]+)$/);
  if(mediaMatch&&request.method==="PATCH"){
    const d=await body(request),urlValue=typeof d.url==="string"?d.url:"";
    if(!urlValue.startsWith("https://res.cloudinary.com/"))return json({error:"Invalid Cloudinary delivery URL."},400);
    const asset=await env.DB.prepare("SELECT storage_key FROM media_assets WHERE id=?").bind(mediaMatch[1]).first();if(!asset)return json({error:"Media asset not found."},404);
    await env.DB.prepare("UPDATE media_assets SET delivery_url=?,file_name=?,content_type=?,size_bytes=?,alt_text=? WHERE id=?").bind(urlValue,String(d.fileName||"image").slice(0,255),String(d.contentType||"image/jpeg"),Math.max(1,Number(d.sizeBytes)||1),String(d.altText||"").slice(0,500),mediaMatch[1]).run();
    await env.DB.prepare("UPDATE product_images SET delivery_url=? WHERE storage_key=?").bind(urlValue,asset.storage_key).run();
    return json({ok:true});
  }
  if(mediaMatch&&request.method==="DELETE"){
    const asset=await env.DB.prepare("SELECT storage_key FROM media_assets WHERE id=?").bind(mediaMatch[1]).first();
    if(!asset)return json({error:"Media asset not found."},404);
    if(!env.CLOUDINARY_API_KEY||!env.CLOUDINARY_API_SECRET||!env.CLOUDINARY_CLOUD_NAME)return json({error:"Cloudinary is not configured on the Worker."},503);
    const timestamp=Math.floor(Date.now()/1000),payload="public_id="+asset.storage_key+"&timestamp="+timestamp;
    const key=await crypto.subtle.importKey("raw",enc.encode(env.CLOUDINARY_API_SECRET),{name:"HMAC",hash:"SHA-1"},false,["sign"]);
    const sig=new Uint8Array(await crypto.subtle.sign("HMAC",key,enc.encode(payload)));
    const signature=Array.from(sig).map(x=>x.toString(16).padStart(2,"0")).join("");
    const form=new URLSearchParams({public_id:asset.storage_key,timestamp:String(timestamp),api_key:env.CLOUDINARY_API_KEY,signature});
    const response=await fetch("https://api.cloudinary.com/v1_1/"+env.CLOUDINARY_CLOUD_NAME+"/image/destroy",{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body:form});
    const result=await response.json().catch(()=>({}));
    if(!response.ok||result.result!=="ok"&&result.result!=="not found")return json({error:"Cloudinary could not delete this image."},502);
    await env.DB.prepare("DELETE FROM product_images WHERE storage_key=?").bind(asset.storage_key).run();
    await env.DB.prepare("UPDATE collections SET image_key=NULL,updated_at=CURRENT_TIMESTAMP WHERE image_key=?").bind(asset.storage_key).run();
    await env.DB.prepare("DELETE FROM media_assets WHERE id=?").bind(mediaMatch[1]).run();
    return json({ok:true});
  }
  const imageMatch=path.match(/^\/v1\/admin\/products\/([^/]+)\/images$/);
  if(imageMatch&&request.method==="GET"){const r=await env.DB.prepare("SELECT id,storage_key,delivery_url,alt_text,sort_order FROM product_images WHERE product_id=? ORDER BY sort_order").bind(imageMatch[1]).all();return json({data:r.results});}
  if(imageMatch&&request.method==="POST"){const d=await body(request);const isLocalAsset=typeof d.storageKey==="string"&&d.storageKey.startsWith("/assets/")&&!d.storageKey.includes("..")&&!/[?#]/.test(d.storageKey)&&d.deliveryUrl===d.storageKey;if(typeof d.storageKey!=="string"||typeof d.deliveryUrl!=="string"||(!d.deliveryUrl.startsWith("https://res.cloudinary.com/")&&!isLocalAsset))return json({error:"Choose a valid uploaded image or an existing /assets image."},400);const id=crypto.randomUUID();await env.DB.prepare("INSERT INTO product_images (id,product_id,storage_key,delivery_url,alt_text,sort_order) VALUES (?,?,?,?,?,?)").bind(id,imageMatch[1],d.storageKey,d.deliveryUrl,String(d.altText||"").slice(0,500),Math.max(0,Number(d.sortOrder)||0)).run();return json({ok:true,id},201);}
  const imageIdMatch=path.match(/^\/v1\/admin\/product-images\/([^/]+)$/);
  if(imageIdMatch&&request.method==="DELETE"){const r=await env.DB.prepare("DELETE FROM product_images WHERE id=?").bind(imageIdMatch[1]).run();return r.meta.changes?json({ok:true}):json({error:"Product image not found."},404);}
  if(path==="/v1/admin/settings"&&request.method==="GET"){
    const result=await env.DB.prepare("SELECT key,value FROM store_settings ORDER BY key").all().catch(()=>({results:[]}));
    return json({data:Object.fromEntries(result.results.map(row=>[row.key,row.value])),smtpConfigured:Boolean(env.SMTP_USER&&env.SMTP_APP_PASSWORD),whatsappConfigured:Boolean(env.WHATSAPP_ACCESS_TOKEN&&env.WHATSAPP_PHONE_NUMBER_ID)});
  }
  if(path==="/v1/admin/settings"&&request.method==="PATCH"){
    const data=await body(request);
    for(const [key,value] of Object.entries(data)){if(!/^[a-z][a-z0-9_]{1,60}$/.test(key)||typeof value!=="string")continue;await env.DB.prepare("INSERT INTO store_settings (key,value,updated_at) VALUES (?,?,CURRENT_TIMESTAMP) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=CURRENT_TIMESTAMP").bind(key,value).run();}
    return json({ok:true});
  }
  const pv = path.match(/^\/v1\/admin\/products\/([^/]+)\/variants$/);
  if (pv && request.method === "GET") { const r=await env.DB.prepare("SELECT * FROM product_variants WHERE product_id=? ORDER BY sort_order,title").bind(pv[1]).all(); return json({data:r.results}); }
  if (pv && request.method === "POST") { const d=await body(request), size=String(d.size||"").trim(), color=String(d.color||"").trim(), title=String(d.title||[size,color].filter(Boolean).join(" / ")).trim(); if(!title)return json({error:"Variant title is required."},400); const id=crypto.randomUUID(); try{await env.DB.prepare("INSERT INTO product_variants (id,product_id,title,sku,size,color,price_paisa,inventory_quantity,sort_order) VALUES (?,?,?,?,?,?,?,?,?)").bind(id,pv[1],title,d.sku||null,size||null,color||null,d.pricePaisa==null?null:Number(d.pricePaisa),Math.max(0,Number(d.inventoryQuantity)||0),Math.max(0,Number(d.sortOrder)||0)).run();return json({ok:true,id},201);}catch{return json({error:"Variant SKU already exists or invalid variant data."},400);} }
  const vm=path.match(/^\/v1\/admin\/variants\/([^/]+)$/);
  if(vm&&request.method==="PATCH"){const d=await body(request),m={title:"title",sku:"sku",size:"size",color:"color",pricePaisa:"price_paisa",inventoryQuantity:"inventory_quantity",sortOrder:"sort_order"},s=[],v=[];for(const [k,col] of Object.entries(m))if(Object.hasOwn(d,k)){s.push(col+"=?");v.push(d[k]===""?null:d[k]);}if(!s.length)return json({error:"No changes supplied."},400);try{const r=await env.DB.prepare("UPDATE product_variants SET "+s.join(",")+" WHERE id=?").bind(...v,vm[1]).run();return r.meta.changes?json({ok:true}):json({error:"Variant not found."},404);}catch{return json({error:"Could not update variant."},400);}}
  if(vm&&request.method==="DELETE"){const r=await env.DB.prepare("DELETE FROM product_variants WHERE id=?").bind(vm[1]).run();return r.meta.changes?json({ok:true}):json({error:"Variant not found."},404);}
  const collectionProductsMatch=path.match(/^\/v1\/admin\/collections\/([^/]+)\/products$/);
  if(collectionProductsMatch&&request.method==="GET"){const r=await env.DB.prepare("SELECT p.id,p.title,p.slug,p.status,p.price_paisa,p.sku,cp.sort_order FROM collection_products cp JOIN products p ON p.id=cp.product_id WHERE cp.collection_id=? ORDER BY cp.sort_order,p.title").bind(collectionProductsMatch[1]).all();return json({data:r.results});}
  if(path==="/v1/admin/products/assign-collection"&&request.method==="POST"){const d=await body(request);if(typeof d.productId!=="string"||typeof d.collectionId!=="string")return json({error:"Product and collection are required."},400);if(d.assign===false){await env.DB.prepare("DELETE FROM collection_products WHERE product_id=? AND collection_id=?").bind(d.productId,d.collectionId).run();return json({ok:true,assigned:false});}await env.DB.prepare("INSERT INTO collection_products (collection_id,product_id,sort_order) VALUES (?,?,?) ON CONFLICT(collection_id,product_id) DO UPDATE SET sort_order=excluded.sort_order").bind(d.collectionId,d.productId,Math.max(0,Number(d.sortOrder)||0)).run();return json({ok:true,assigned:true});}
  const om=path.match(/^\/v1\/admin\/orders\/([^/]+)$/);
  if(om&&request.method==="GET"){const order=await env.DB.prepare("SELECT * FROM orders WHERE id=? AND is_deleted=0").bind(om[1]).first();if(!order)return json({error:"Order not found."},404);const [items,events]=await Promise.all([env.DB.prepare("SELECT * FROM order_items WHERE order_id=?").bind(om[1]).all(),env.DB.prepare("SELECT e.*,a.email AS admin_email FROM order_status_events e LEFT JOIN admins a ON a.id=e.created_by_admin_id WHERE e.order_id=? ORDER BY e.created_at DESC").bind(om[1]).all()]);return json({order,items:items.results,events:events.results});}
  if(path==="/v1/admin/orders/note"&&request.method==="PATCH"){const d=await body(request);if(typeof d.id!=="string"||typeof d.note!=="string")return json({error:"Order and note are required."},400);const r=await env.DB.prepare("UPDATE orders SET customer_note=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND is_deleted=0").bind(d.note.slice(0,2000),d.id).run();return r.meta.changes?json({ok:true}):json({error:"Order not found."},404);}
  if(path==="/v1/admin/content/sections"&&request.method==="POST"){const d=await body(request),id=crypto.randomUUID();await env.DB.prepare("INSERT INTO homepage_sections (id,section_type,title,subtitle,body,settings_json,is_visible,sort_order) VALUES (?,?,?,?,?,?,?,?)").bind(id,d.sectionType||"custom",d.title||"",d.subtitle||"",d.body||"",JSON.stringify(d.settings||{}),d.isVisible===false?0:1,Math.max(0,Number(d.sortOrder)||0)).run();return json({ok:true,id},201);}
  if(path==="/v1/admin/content/pages"&&request.method==="POST"){const d=await body(request),title=String(d.title||"").trim(),slug=String(d.slug||"").trim().toLowerCase();if(!title||!slug)return json({error:"Page title and slug required."},400);const id=crypto.randomUUID();try{await env.DB.prepare("INSERT INTO content_pages (id,title,slug,content_json,status,seo_title,seo_description) VALUES (?,?,?,?,?,?,?)").bind(id,title,slug,JSON.stringify(d.content||{}),d.status==="published"?"published":"draft",d.seoTitle||null,d.seoDescription||null).run();return json({ok:true,id},201);}catch{return json({error:"Page slug already exists."},400);}}
  if(path==="/v1/admin/content/pages"&&request.method==="PATCH"){const d=await body(request);if(typeof d.id!=="string")return json({error:"Page id required."},400);const m={title:"title",slug:"slug",status:"status",seoTitle:"seo_title",seoDescription:"seo_description"},s=[],v=[];for(const [k,col] of Object.entries(m))if(Object.hasOwn(d,k)){s.push(col+"=?");v.push(d[k]);}if(Object.hasOwn(d,"content")){s.push("content_json=?");v.push(JSON.stringify(d.content));}if(!s.length)return json({error:"No changes supplied."},400);const r=await env.DB.prepare("UPDATE content_pages SET "+s.join(",")+" WHERE id=?").bind(...v,d.id).run();return r.meta.changes?json({ok:true}):json({error:"Page not found."},404);}
  if(path==="/v1/admin/cloudinary/signature"&&request.method==="POST"){if(!env.CLOUDINARY_CLOUD_NAME||!env.CLOUDINARY_API_KEY||!env.CLOUDINARY_API_SECRET)return json({error:"Cloudinary not configured. Add cloud name, API key and API secret to Worker environment."},503);const d=await body(request),folder=["zorix/products","zorix/collections","zorix/site"].includes(d.folder)?d.folder:"zorix/products",publicId=typeof d.publicId==="string"&&/^zorix\/(products|collections|site)\/[A-Za-z0-9_/-]+$/.test(d.publicId)?d.publicId:"",timestamp=Math.floor(Date.now()/1000),params={folder,timestamp,...(publicId?{public_id:publicId,overwrite:true}:{})},payload=Object.keys(params).sort().map(k=>k+"="+params[k]).join("&"),key=await crypto.subtle.importKey("raw",enc.encode(env.CLOUDINARY_API_SECRET),{name:"HMAC",hash:"SHA-1"},false,["sign"]),sig=new Uint8Array(await crypto.subtle.sign("HMAC",key,enc.encode(payload))),hex=Array.from(sig).map(x=>x.toString(16).padStart(2,"0")).join("");return json({cloudName:env.CLOUDINARY_CLOUD_NAME,apiKey:env.CLOUDINARY_API_KEY,timestamp,folder,publicId:publicId||null,overwrite:Boolean(publicId),signature:hex});}
  if(path==="/v1/content/homepage"&&request.method==="GET"){
    const result=await env.DB.prepare("SELECT id,section_type,title,subtitle,body,settings_json,is_visible,sort_order FROM homepage_sections ORDER BY sort_order").all();
    return json({data:result.results.map(row=>({...row,settings:(()=>{try{return JSON.parse(row.settings_json||"{}")}catch{return {}}})()}))});
  }
  const publicPageMatch=path.match(/^\/v1\/content\/pages\/([a-z0-9-]+)$/);
  if(publicPageMatch&&request.method==="GET"){
    const page=await env.DB.prepare("SELECT id,title,slug,content_json,status,seo_title,seo_description FROM content_pages WHERE slug=? AND status='published'").bind(publicPageMatch[1]).first();
    if(!page)return json({error:"Page not found."},404);
    let content={};try{content=JSON.parse(page.content_json||"{}")}catch{}
    return json({page:{...page,content}});
  }
  const publicProductMatch=path.match(/^\/v1\/products\/([a-z0-9-]+)$/);
  if(publicProductMatch&&request.method==="GET"){
    const product=await env.DB.prepare("SELECT id,title,slug,description,product_type,price_paisa,compare_at_price_paisa,sku,track_inventory,inventory_quantity,featured,seo_title,seo_description FROM products WHERE slug=? AND status='active'").bind(publicProductMatch[1]).first();
    if(!product)return json({error:"Product not found."},404);
    const [images,variants]=await Promise.all([env.DB.prepare("SELECT id,delivery_url,alt_text,sort_order FROM product_images WHERE product_id=? ORDER BY sort_order").bind(product.id).all(),env.DB.prepare("SELECT id,title,sku,size,color,price_paisa,inventory_quantity,sort_order FROM product_variants WHERE product_id=? ORDER BY sort_order,title").bind(product.id).all()]);
    return json({product,images:images.results,variants:variants.results});
  }
  const publicCollectionMatch=path.match(/^\/v1\/collections\/([a-z0-9-]+)$/);
  if(publicCollectionMatch&&request.method==="GET"){
    const collection=await env.DB.prepare("SELECT id,title,slug,description,image_key,seo_title,seo_description FROM collections WHERE slug=? AND is_active=1").bind(publicCollectionMatch[1]).first();
    if(!collection)return json({error:"Collection not found."},404);
    const products=await env.DB.prepare("SELECT p.id,p.title,p.slug,p.description,p.price_paisa,p.compare_at_price_paisa,p.product_type,(SELECT delivery_url FROM product_images pi WHERE pi.product_id=p.id ORDER BY pi.sort_order,pi.id LIMIT 1) AS image_url,(SELECT json_group_array(delivery_url) FROM (SELECT delivery_url FROM product_images pi WHERE pi.product_id=p.id ORDER BY pi.sort_order,pi.id)) AS images_json FROM collection_products cp JOIN products p ON p.id=cp.product_id WHERE cp.collection_id=? AND p.status='active' ORDER BY cp.sort_order,p.title").bind(collection.id).all();
    return json({collection,products:products.results});
  }
  if (path === "/v1/products" && request.method === "GET") {
    const page = Math.max(1,Number(url.searchParams.get("page")||1));
    const limit = Math.min(48,Math.max(1,Number(url.searchParams.get("limit")||24)));
    const result = await env.DB.prepare("SELECT id,title,slug,description,price_paisa,compare_at_price_paisa,featured,(SELECT delivery_url FROM product_images pi WHERE pi.product_id=products.id ORDER BY pi.sort_order LIMIT 1) AS image_url FROM products WHERE status='active' ORDER BY featured DESC,created_at DESC LIMIT ? OFFSET ?").bind(limit,(page-1)*limit).all();
    return json({data:result.results,pagination:{page,limit,hasMore:result.results.length===limit}});
  }
  if (path === "/v1/collections" && request.method === "GET") {
    const result = await env.DB.prepare("SELECT id,title,slug,description,image_key FROM collections WHERE is_active=1 ORDER BY sort_order ASC,title ASC").all();
    return json({data:result.results});
  }
  return json({error:"Not found"},404);
}
export default {
  async fetch(request, env) {
    try { return await route(request,env); }
    catch (error) { console.error("Commerce API error",error); return json({error:"Internal server error"},500); }
  }
};
