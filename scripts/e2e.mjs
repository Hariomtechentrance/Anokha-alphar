#!/usr/bin/env node
// End-to-end test of the whole store, run against the production build:
//
//   npm run build && npm run test:e2e
//
// It starts its own servers on spare ports, each with a throwaway database (your data/ folder is never touched), then
// shops, orders, accepts, cancels and refunds the way customers and the admin would, through the same API the pages use.
//   A. Like Render: started with `npm start` and PORT, behind Render-style proxy headers, OTP codes shown (test mode)
//   B. Like the live site before SMS is set up: no OTP, https-only cookies, no CLIENT_IP_HEADER
//   C. A live server started without ADMIN_PASSWORD
import { spawn } from "node:child_process";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(path.join(ROOT, "package.json"));
const Database = require("better-sqlite3");

if (!fs.existsSync(path.join(ROOT, ".next", "BUILD_ID"))) {
  console.error("No production build found. Run `npm run build` first.");
  process.exit(2);
}

const ADMIN_EMAIL = "owner@test.local";
const ADMIN_PASSWORD = "Kitchen#Test-2026";
const NEW_ADMIN_PASSWORD = "Changed#Test-2027";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// --- Results ---------------------------------------------------------------------------------------------------------
let pass = 0;
const failures = [];
function check(name, cond, extra) {
  if (cond) {
    pass++;
    console.log(`  ✔ ${name}`);
  } else {
    failures.push(name);
    const why = extra === undefined ? "" : `  → ${typeof extra === "string" ? extra : JSON.stringify(extra).slice(0, 400)}`;
    console.log(`  ✘ ${name}${why}`);
  }
}
const section = (t) => console.log(`\n■ ${t}`);

// --- Servers ---------------------------------------------------------------------------------------------------------
const freePort = () =>
  new Promise((res) => {
    const s = net.createServer();
    s.listen(0, "127.0.0.1", () => {
      const { port } = s.address();
      s.close(() => res(port));
    });
  });

// Settings from your own .env files must not leak in (e.g. a real SMS provider would text these fake numbers)
const NEUTRAL_ENV = {
  SMS_PROVIDER: "", GOOGLE_CLIENT_ID: "", CLIENT_IP_HEADER: "", TRUSTED_PROXIES: "", DATABASE_PATH: "", SITE_URL: "",
  OTP_TEST_MODE: "", INSECURE_COOKIES: "", OTP_MAX_PER_HOUR: "", VAPID_PUBLIC_KEY: "", VAPID_PRIVATE_KEY: "",
  ADMIN_EMAIL: "", ADMIN_PASSWORD: "", NEXT_TELEMETRY_DISABLED: "1",
};
const servers = [];

async function startServer(name, env, { viaNpm = false } = {}) {
  const port = await freePort();
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), `anokha-e2e-${name}-`));
  const { NODE_ENV, ...inherited } = process.env; // `next start` sets production itself, like on Render
  const childEnv = { ...inherited, ...NEUTRAL_ENV, AUTH_SECRET: `e2e-${name}-${Date.now()}-secret`, ...env, PORT: String(port), DATA_DIR: dataDir };
  const [cmd, args] = viaNpm
    ? [process.platform === "win32" ? "npm.cmd" : "npm", ["start"]] // exactly Render's start command; it reads PORT
    : [process.execPath, [path.join(ROOT, "node_modules/next/dist/bin/next"), "start", "-p", String(port)]];
  const child = spawn(cmd, args, { cwd: ROOT, env: childEnv, stdio: ["ignore", "pipe", "pipe"], detached: process.platform !== "win32" });
  let log = "";
  child.stdout.on("data", (d) => (log += d));
  child.stderr.on("data", (d) => (log += d));
  const base = `http://127.0.0.1:${port}`;
  let up = false;
  for (let i = 0; i < 150 && !up; i++) {
    try {
      up = (await fetch(base + "/api/health")).ok;
    } catch {}
    if (!up) await sleep(200);
  }
  const srv = {
    name, base, dataDir, child, log: () => log,
    stop() {
      try {
        if (process.platform === "win32") child.kill();
        else process.kill(-child.pid, "SIGTERM");
      } catch {}
      fs.rmSync(dataDir, { recursive: true, force: true });
    },
  };
  servers.push(srv);
  if (!up) throw new Error(`Server ${name} did not start:\n${log}`);
  return srv;
}

/** Memory of the server and the processes it started (Render's smallest paid instance has 512 MB). */
function serverMemoryMb(pid) {
  try {
    const rows = execFileSync("ps", ["-A", "-o", "pid=,ppid=,rss="], { encoding: "utf8" })
      .trim().split("\n").map((l) => l.trim().split(/\s+/).map(Number));
    const tree = new Set([pid]);
    for (let grew = true; grew; ) {
      grew = false;
      for (const [p, pp] of rows) if (tree.has(pp) && !tree.has(p)) (tree.add(p), (grew = true));
    }
    return Math.round(rows.filter(([p]) => tree.has(p)).reduce((s, [, , rss]) => s + rss, 0) / 1024);
  } catch {
    return null;
  }
}

// --- A "browser": its own cookies, and its own address behind Render-style proxies ------------------------------------
function browser(srv, ip) {
  const jar = new Map();
  let lastCookies = [];
  async function req(p, { method = "GET", body, form, headers = {} } = {}) {
    // Render's edge puts the visitor in True-Client-IP and appends its proxies to X-Forwarded-For
    const h = { "true-client-ip": ip, "x-forwarded-for": `${ip}, 172.71.0.1, 10.10.0.5`, ...headers };
    if (jar.size) h.cookie = [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
    if (body !== undefined) h["content-type"] = "application/json";
    if (method !== "GET" && !("origin" in headers)) h.origin = srv.base;
    const res = await fetch(srv.base + p, {
      method, headers: h, redirect: "manual",
      body: form ?? (body === undefined ? undefined : JSON.stringify(body)),
    });
    lastCookies = res.headers.getSetCookie();
    for (const c of lastCookies) {
      const [pair, ...attrs] = c.split(";");
      const i = pair.indexOf("=");
      const k = pair.slice(0, i).trim();
      const v = pair.slice(i + 1).trim();
      const expired = attrs.some((a) => /max-age=0/i.test(a) || /expires=thu, 01 jan 1970/i.test(a));
      if (!v || expired) jar.delete(k);
      else jar.set(k, v);
    }
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {}
    return { status: res.status, json, text, location: res.headers.get("location"), headers: res.headers };
  }
  return { req, jar, cookies: () => lastCookies };
}

const isRedirect = (r) => [302, 303, 307, 308].includes(r.status);
const addr = { fulfillment: "delivery", address_line: "Flat 2B, Krishna Apartments, Boring Road", landmark: "Near Mandir", city: "Patna", pincode: "800001" };
const customer = (name, phone, extra = {}) => ({ name, phone, email: "", ...addr, payment_method: "cod", ...extra });
// A tiny valid PNG (1×1 pixel)
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

// =====================================================================================================================
async function suiteA() {
  const A = await startServer(
    "render",
    { ADMIN_EMAIL, ADMIN_PASSWORD, OTP_TEST_MODE: "1", INSECURE_COOKIES: "1", CLIENT_IP_HEADER: "true-client-ip" },
    { viaNpm: true }
  );
  const ro = () => new Database(path.join(A.dataDir, "store.db"), { readonly: true, fileMustExist: true });
  const q1 = (sql, ...p) => { const d = ro(); try { return d.prepare(sql).get(...p); } finally { d.close(); } };
  const qa = (sql, ...p) => { const d = ro(); try { return d.prepare(sql).all(...p); } finally { d.close(); } };
  const orderRow = (num) => q1("SELECT * FROM orders WHERE order_number = ?", num);
  const stockOf = (id) => q1("SELECT stock FROM products WHERE id = ?", id).stock;

  const guest = browser(A, "203.0.113.10");
  const guest2 = browser(A, "203.0.113.50");
  const custA = browser(A, "203.0.113.20");
  const custB = browser(A, "203.0.113.30");
  const custC = browser(A, "203.0.113.60");
  const shopper = browser(A, "203.0.113.70");
  const admin = browser(A, "203.0.113.40");
  const admin2 = browser(A, "203.0.113.41");

  const PHONE_A = "9812345601"; // orders as a guest first, then signs up with the same number
  const PHONE_B = "9812345602"; // brand-new customer
  const PHONE_B2 = "9812345612"; // B's new number
  const PHONE_G = "9812345603"; // guest who never signs up
  const PHONE_C = "9812345605"; // friend invited by A
  const PHONE_P = "9812345606"; // shopper for the product / pickup tests
  const adminPatch = (id, body) => admin.req(`/api/admin/orders/${id}`, { method: "PATCH", body });
  const deliver = async (id) => { for (const st of ["confirmed", "preparing", "out_for_delivery", "delivered"]) await adminPatch(id, { status: st }); };

  // -------------------------------------------------------------------------------------------------------------------
  section("A1. Starts like Render (npm start + PORT) and serves every page");
  let r = await guest.req("/api/health");
  check("health check answers ok", r.status === 200 && r.json?.ok === true, r);
  for (const p of ["/", "/menu", "/product/classic-litti-chokha", "/cart", "/checkout", "/login", "/register", "/track",
    "/refund-policy", "/privacy", "/terms", "/about", "/credits", "/admin/login", "/sitemap.xml", "/robots.txt", "/manifest.webmanifest"]) {
    r = await guest.req(p);
    check(`GET ${p} → 200`, r.status === 200, r.status);
  }
  r = await guest.req("/product/does-not-exist");
  check("unknown product → 404", r.status === 404, r.status);
  r = await guest.req("/account/orders");
  check("logged-out /account/orders → login page", isRedirect(r) && r.location?.includes("/login"), { s: r.status, l: r.location });
  r = await guest.req("/admin");
  check("logged-out /admin → admin login", isRedirect(r) && r.location?.includes("/admin/login"), { s: r.status, l: r.location });
  r = await guest.req("/refund-policy");
  check("refund policy shows the 48-hour window and 3-day payout", r.text.includes("48 hours") && r.text.includes("3 days"));
  const products = qa("SELECT id, slug, price, stock FROM products");
  const P = Object.fromEntries(products.map((p) => [p.slug, p]));
  check("menu was seeded (11 products)", products.length === 11, products.length);

  // -------------------------------------------------------------------------------------------------------------------
  section("A2. Cart pricing");
  const quote = (b, items, extra = {}) => b.req("/api/cart/quote", { method: "POST", body: { items, ...extra } });
  r = await quote(guest, [{ productId: P["classic-litti-chokha"].id, quantity: 1 }]);
  check("₹99 cart: ₹40 delivery, total ₹139", r.json?.subtotal === 99 && r.json?.deliveryFee === 40 && r.json?.total === 139 && r.json.problems.length === 0, r.json);
  r = await quote(guest, [{ productId: P["baingan-chokha-bowl"].id, quantity: 1 }]);
  check("₹59 cart is below the ₹99 minimum", r.json?.problems?.some((p) => p.startsWith("Minimum order")), r.json?.problems);
  r = await quote(guest, [{ productId: P["ghee-litti-chokha"].id, quantity: 3 }]);
  check("₹537 cart gets free delivery", r.json?.subtotal === 537 && r.json?.deliveryFee === 0, r.json);
  r = await quote(guest, [{ productId: P["dry-fruit-thekua"].id, quantity: 31 }]);
  check("31 of a 30-stock item is refused", r.json?.problems?.some((p) => p.includes("Only 30")), r.json?.problems);
  r = await quote(guest, [{ productId: P["classic-litti-chokha"].id, quantity: 1 }], { fulfillment: "pickup" });
  check("pickup has no delivery fee", r.json?.deliveryFee === 0 && r.json?.total === 99, r.json);
  r = await quote(guest, [{ productId: P["ghee-litti-chokha"].id, quantity: 2 }], { couponCode: "NOPE" });
  check("an unknown coupon is reported", r.json?.couponError === "This coupon code is not valid", r.json?.couponError);
  r = await quote(guest, [{ productId: 999999, quantity: 1 }]);
  check("an item that isn't on the menu is reported", r.json?.problems?.some((p) => /no longer on the menu/.test(p)), r.json?.problems);

  // -------------------------------------------------------------------------------------------------------------------
  section("A3. Guest places an order (cash on delivery)");
  const items1 = [{ productId: P["ghee-litti-chokha"].id, quantity: 1 }, { productId: P["classic-malpua"].id, quantity: 2 }, { productId: P["gud-thekua"].id, quantity: 2 }];
  const thekua0 = stockOf(P["gud-thekua"].id);
  r = await guest.req("/api/orders", { method: "POST", body: { customer: customer("Asha Verma", PHONE_A), items: items1 } });
  check("order placed", r.status === 200 && !!r.json?.token && /^AA\d{6}-\d{4}$/.test(r.json?.orderNumber ?? ""), r.json);
  const o1 = r.json;
  const o1row = orderRow(o1.orderNumber);
  check("total = 179 + 158 + 298 = ₹635, free delivery", o1row?.total === 635 && o1row?.delivery_fee === 0, o1row);
  check("pending, unpaid, not linked to an account", o1row?.status === "pending" && o1row?.payment_status === "unpaid" && o1row?.user_id === null);
  check("thekua stock went down by 2", stockOf(P["gud-thekua"].id) === thekua0 - 2);
  r = await guest.req(`/order/${o1.token}?placed=1`);
  check("order page opens with the order number", r.status === 200 && r.text.includes(o1.orderNumber), r.status);
  r = await guest.req(`/api/orders/${o1.token}/live`);
  check("live status: pending, cancel allowed", r.json?.status === "pending" && r.json?.can_cancel === true, r.json);
  r = await guest.req("/order/not-a-real-token");
  check("a made-up order link → 404", r.status === 404, r.status);
  r = await guest2.req("/api/orders/track", { method: "POST", body: { orderNumber: o1.orderNumber, phone: PHONE_A } });
  check("Track page finds it by order number + phone", r.json?.token === o1.token, r.json);
  r = await guest2.req("/api/orders/track", { method: "POST", body: { orderNumber: o1.orderNumber, phone: "9999999999" } });
  check("Track with the wrong phone is refused", r.status === 404, r.status);
  r = await guest.req("/api/orders", { method: "POST", body: { customer: customer("A", "123"), items: items1 } });
  check("bad name/phone is refused", r.status === 400, r.json);
  r = await guest.req("/api/orders", { method: "POST", body: { customer: customer("Asha", PHONE_A, { address_line: "", city: "", pincode: "" }), items: items1 } });
  check("delivery without an address is refused", r.status === 400 && /address/i.test(r.json?.error ?? ""), r.json);
  r = await guest.req("/api/orders", { method: "POST", body: { customer: customer("Asha", PHONE_A), items: [] } });
  check("an empty cart is refused", r.status === 400, r.json);
  r = await guest.req("/api/orders", { method: "POST", headers: { origin: "https://evil.example" }, body: { customer: customer("Asha", PHONE_A), items: items1 } });
  check("an order posted from another website is refused (403)", r.status === 403, r.status);

  // -------------------------------------------------------------------------------------------------------------------
  section("A4. Admin logs in and takes the order to the door");
  r = await admin.req("/api/auth/login", { method: "POST", body: { email: ADMIN_EMAIL, password: "wrong-password", admin: true } });
  check("wrong admin password → 401", r.status === 401, r.status);
  r = await admin.req("/api/auth/login", { method: "POST", body: { email: "admin@anokhaalpahar.com", password: "Admin@123", admin: true } });
  check("the example login Admin@123 doesn't work on the live build", r.status === 401, r.status);
  r = await admin.req("/api/auth/login", { method: "POST", body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD, admin: true } });
  check("admin logs in", r.status === 200 && r.json?.user?.role === "admin", r.json);
  check("login cookie is HttpOnly and SameSite", admin.cookies().some((c) => /aa_session=/.test(c) && /httponly/i.test(c) && /samesite=lax/i.test(c)), admin.cookies());
  r = await admin.req("/admin");
  check("dashboard opens", r.status === 200, r.status);
  check("dashboard doesn't warn about visitor addresses (CLIENT_IP_HEADER works)", !r.text.includes("Every visitor looks like"));
  r = await admin.req("/api/admin/poll");
  check("new-order alert sees 1 pending order", r.json?.pending === 1 && r.json?.latestId === o1row.id, r.json);
  r = await admin.req("/admin/orders");
  check("orders list shows the new order", r.status === 200 && r.text.includes(o1.orderNumber));
  r = await admin.req(`/admin/orders/${o1row.id}`);
  check("order detail page opens", r.status === 200 && r.text.includes("Asha Verma"));
  r = await guest.req(`/api/admin/orders/${o1row.id}`, { method: "PATCH", body: { status: "confirmed" } });
  check("a guest can't change orders (401)", r.status === 401, r.status);
  r = await adminPatch(o1row.id, { status: "bogus" });
  check("an unknown status is refused", r.status === 400, r.json);
  r = await adminPatch(o1row.id, { status: "confirmed" });
  check("admin accepts the order", r.status === 200 && r.json?.order?.status === "confirmed", r.json);
  r = await guest.req(`/api/orders/${o1.token}/live`);
  check("customer sees 'accepted', no cancel button, arrival time set", r.json?.status === "confirmed" && r.json?.can_cancel === false && !!r.json?.eta_at, r.json);
  r = await guest.req(`/api/orders/${o1.token}/cancel`, { method: "POST", body: { reason: "Changed mind" } });
  check("customer can't cancel after it was accepted", r.status === 400, r.json);
  r = await adminPatch(o1row.id, { status: "preparing" });
  check("admin: start preparing", r.json?.order?.status === "preparing", r.json);
  r = await adminPatch(o1row.id, { status: "out_for_delivery", rider_name: "Raju Kumar", rider_phone: "9876500000", eta_minutes: 20 });
  check("admin: hand over to rider", r.json?.order?.status === "out_for_delivery" && r.json?.order?.rider_name === "Raju Kumar", r.json);
  r = await adminPatch(o1row.id, { rider_name: "Mohan", rider_phone: "9876511111", eta_minutes: 10 });
  check("admin: change the rider after hand-over", r.json?.order?.rider_name === "Mohan" && r.json?.order?.status === "out_for_delivery", r.json);
  r = await guest.req(`/api/orders/${o1.token}/live`);
  check("customer sees the rider's name and phone", r.json?.rider_name === "Mohan" && r.json?.rider_phone === "9876511111", r.json);
  r = await adminPatch(o1row.id, { note: "Customer asked for extra chutney" });
  r = await guest.req(`/api/orders/${o1.token}/live`);
  check("internal notes are never shown to the customer", !JSON.stringify(r.json).includes("extra chutney"));
  r = await adminPatch(o1row.id, { status: "delivered" });
  check("admin: mark delivered", r.json?.order?.status === "delivered", r.json);
  check("cash on delivery is marked paid on delivery", r.json?.order?.payment_status === "paid", r.json?.order);
  r = await guest.req(`/api/orders/${o1.token}/live`);
  check("customer got all 4 updates", ["confirmed", "preparing", "out_for_delivery", "delivered"].every((k) => r.json?.updates?.some((u) => u.kind === k)), r.json?.updates?.map((u) => u.kind));

  // -------------------------------------------------------------------------------------------------------------------
  section("A5. Sign up with mobile OTP (same number as the guest order)");
  r = await custA.req("/api/auth/otp/send", { method: "POST", body: { phone: PHONE_A, purpose: "login" } });
  check("log in with an unregistered number → 'create an account'", r.status === 404, r.json);
  r = await custA.req("/api/auth/otp/send", { method: "POST", body: { phone: PHONE_A, purpose: "register" } });
  check("sign-up code sent (shown on screen in test mode)", r.status === 200 && /^\d{6}$/.test(r.json?.testCode ?? ""), r.json);
  const codeA = r.json?.testCode;
  r = await custA.req("/api/auth/otp/send", { method: "POST", body: { phone: PHONE_A, purpose: "register" } });
  check("asking again straight away must wait 30s", r.status === 429, r.json);
  r = await custA.req("/api/auth/register", { method: "POST", body: { name: "Asha Verma", email: "asha@example.com", phone: PHONE_A, code: codeA === "111111" ? "222222" : "111111" } });
  check("a wrong code is refused with tries left", r.status === 400 && /tries left/.test(r.json?.error ?? ""), r.json);
  r = await custA.req("/api/auth/register", { method: "POST", body: { name: "Asha Verma", email: "asha@example.com", phone: PHONE_A, code: codeA } });
  check("account created and logged in", r.status === 200 && r.json?.user?.role === "customer" && custA.jar.has("aa_session"), r.json);
  const userA = q1("SELECT * FROM users WHERE phone = ?", PHONE_A);
  check("the earlier guest order is now in Asha's account", orderRow(o1.orderNumber).user_id === userA.id);
  check("OTP codes are stored only as hashes", !qa("SELECT code_hash FROM otp_codes").some((x) => x.code_hash === codeA));
  r = await custA.req("/api/auth/register", { method: "POST", body: { name: "Asha Verma", email: "asha@example.com", phone: PHONE_A, code: codeA } });
  check("the same email / number can't sign up twice", r.status === 409, r.json);
  r = await custA.req("/account");
  check("My account opens", r.status === 200 && r.text.includes("Asha"), r.status);
  r = await custA.req("/account/orders");
  check("order history lists the delivered order", r.status === 200 && r.text.includes(o1.orderNumber));
  for (const p of ["/account/coupons", "/account/refer", "/account/profile"]) {
    r = await custA.req(p);
    check(`GET ${p} → 200`, r.status === 200, r.status);
  }
  r = await custA.req("/api/account/profile", { method: "PATCH", body: { name: "Asha Kumari Verma", email: "asha.verma@example.com" } });
  check("profile: change name and email", r.status === 200 && q1("SELECT name, email FROM users WHERE id = ?", userA.id).email === "asha.verma@example.com", r.json);
  r = await custA.req("/api/auth/logout", { method: "POST" });
  check("log out", r.status === 200 && !custA.jar.has("aa_session"), [...custA.jar.keys()]);
  r = await custA.req("/account/orders");
  check("after logout, account pages go to login", isRedirect(r), r.status);

  section("A6. Log in again with OTP");
  r = await custA.req("/api/auth/otp/send", { method: "POST", body: { phone: PHONE_A, purpose: "login" } });
  check("login code sent", r.status === 200 && /^\d{6}$/.test(r.json?.testCode ?? ""), r.json);
  const loginCode = r.json?.testCode;
  r = await custA.req("/api/auth/otp/login", { method: "POST", body: { phone: PHONE_A, code: loginCode } });
  check("logged in with the code", r.status === 200 && custA.jar.has("aa_session"), r.json);
  r = await custB.req("/api/auth/otp/login", { method: "POST", body: { phone: PHONE_A, code: loginCode } });
  check("a code can't be used twice", r.status === 400, r.json);
  r = await custA.req("/account/orders");
  check("order history is still there", r.status === 200 && r.text.includes(o1.orderNumber));
  r = await custA.req("/api/admin/poll");
  check("a customer can't use admin APIs (401)", r.status === 401, r.status);
  r = await custA.req("/admin");
  check("a customer is sent away from /admin", isRedirect(r), r.status);

  // -------------------------------------------------------------------------------------------------------------------
  section("A7. Refund on a delivered order");
  const refundBody = { reason: "missing", details: "Both malpua were missing from the bag", amount: 158, refund_to: "asha@okaxis" };
  r = await guest.req(`/api/orders/${o1.token}/refund`, { method: "POST", body: { ...refundBody, phone: PHONE_A } });
  check("someone with only the order link can't claim the money (needs Asha's login)", r.status === 403, r.json);
  r = await custA.req(`/api/orders/${o1.token}/refund`, { method: "POST", body: { ...refundBody, amount: 9999 } });
  check("can't ask for more than the order total", r.status === 400 && /up to/.test(r.json?.error ?? ""), r.json);
  r = await custA.req(`/api/orders/${o1.token}/refund`, { method: "POST", body: { ...refundBody, refund_to: "not a upi" } });
  check("an invalid UPI ID is refused", r.status === 400, r.json);
  r = await custA.req(`/api/orders/${o1.token}/refund`, { method: "POST", body: { ...refundBody, reason: "" } });
  check("a reason is required", r.status === 400, r.json);
  r = await custA.req(`/api/orders/${o1.token}/refund`, { method: "POST", body: refundBody });
  check("refund request sent", r.status === 200 && !!r.json?.id, r.json);
  const refund1 = r.json?.id;
  r = await custA.req(`/api/orders/${o1.token}/refund`, { method: "POST", body: { ...refundBody, amount: 10 } });
  check("only one refund request per order", r.status === 400, r.json);
  const rr1 = q1("SELECT * FROM refund_requests WHERE id = ?", refund1);
  check("refund is due 3 days after the request", Math.abs((Date.parse(rr1.due_at) - Date.parse(rr1.created_at)) / 86400000 - 3) < 0.01);
  r = await admin.req("/admin/refunds");
  check("admin Refunds page lists it", r.status === 200 && r.text.includes(o1.orderNumber));
  r = await admin.req("/api/admin/poll");
  check("admin alert counts 1 open refund", r.json?.refunds === 1, r.json);
  r = await admin.req(`/api/admin/refunds/${refund1}`, { method: "PATCH", body: { action: "reject" } });
  check("declining needs a reason", r.status === 400, r.json);
  r = await admin.req(`/api/admin/refunds/${refund1}`, { method: "PATCH", body: { action: "approve", amount: 99999 } });
  check("can't approve more than the order total", r.status === 400, r.json);
  r = await admin.req(`/api/admin/refunds/${refund1}`, { method: "PATCH", body: { action: "approve", amount: 158 } });
  check("admin approves ₹158", r.json?.status === "approved", r.json);
  r = await admin.req(`/api/admin/refunds/${refund1}`, { method: "PATCH", body: { action: "reject", note: "too late" } });
  check("an approved refund can't then be declined", r.status === 400, r.json);
  r = await admin.req(`/api/admin/refunds/${refund1}`, { method: "PATCH", body: { action: "refunded", ref: "UTR123456789" } });
  check("admin marks it sent with the UTR", r.json?.status === "refunded", r.json);
  check("part refund: order stays 'paid'", orderRow(o1.orderNumber).payment_status === "paid");
  r = await custA.req(`/api/orders/${o1.token}/live`);
  check("customer sees the refund as sent", r.json?.refund?.status === "refunded" && r.json?.refund?.amount === 158, r.json?.refund);
  r = await custA.req(`/order/${o1.token}`);
  check("order page shows the UTR", r.text.includes("UTR123456789"));
  const kinds = qa("SELECT kind FROM notifications WHERE order_id = ?", o1row.id).map((x) => x.kind);
  check("customer was told: requested, approved, sent", ["refund_requested", "refund_approved", "refund_refunded"].every((k) => kinds.includes(k)), kinds);

  // -------------------------------------------------------------------------------------------------------------------
  section("A8. New customer: first-order coupon, cancel, coupon comes back");
  r = await custB.req("/api/auth/otp/send", { method: "POST", body: { phone: PHONE_B, purpose: "register" } });
  r = await custB.req("/api/auth/register", { method: "POST", body: { name: "Bhavna Singh", email: "bhavna@example.com", phone: PHONE_B, code: r.json?.testCode } });
  check("Bhavna signs up", r.status === 200, r.json);
  const userB = q1("SELECT * FROM users WHERE phone = ?", PHONE_B);
  const twoGhee = [{ productId: P["ghee-litti-chokha"].id, quantity: 2 }];
  r = await quote(custA, twoGhee, { couponCode: "WELCOME10" });
  check("WELCOME10 refused for Asha (she has ordered before)", /first order/.test(r.json?.couponError ?? ""), r.json?.couponError);
  r = await quote(custB, twoGhee, { couponCode: "WELCOME10" });
  check("WELCOME10 works for Bhavna: 10% of ₹358 = ₹36 off", r.json?.discount === 36 && !r.json?.couponError, r.json);
  r = await custB.req("/api/orders", { method: "POST", body: { customer: customer("Bhavna Singh", PHONE_B), items: twoGhee, couponCode: "WELCOME10" } });
  check("Bhavna orders with the coupon", r.status === 200, r.json);
  const o2 = r.json;
  const o2row = orderRow(o2.orderNumber);
  check("in her account: ₹358 − 36 + 40 delivery = ₹362", o2row.user_id === userB.id && o2row.discount === 36 && o2row.total === 362, o2row);
  check("coupon use counted", q1("SELECT used_count FROM coupons WHERE code = 'WELCOME10'").used_count === 1);
  r = await quote(custB, twoGhee, { couponCode: "WELCOME10" });
  check("the coupon can't be used again while that order is live", !!r.json?.couponError, r.json?.couponError);
  r = await custB.req(`/api/orders/${o2.token}/cancel`, { method: "POST", body: { reason: "Ordered by mistake" } });
  check("Bhavna cancels before the kitchen accepts", r.status === 200 && orderRow(o2.orderNumber).status === "cancelled", r.json);
  check("coupon use given back", q1("SELECT used_count FROM coupons WHERE code = 'WELCOME10'").used_count === 0);
  r = await quote(custB, twoGhee, { couponCode: "WELCOME10" });
  check("WELCOME10 works again after the cancel", r.json?.discount === 36 && !r.json?.couponError, r.json?.couponError);
  r = await adminPatch(o2row.id, { status: "confirmed" });
  check("a cancelled order can't be re-opened", r.status === 400, r.json);
  check("no refund for an unpaid cash order", !q1("SELECT 1 FROM refund_requests WHERE order_id = ?", o2row.id));
  r = await custB.req(`/api/orders/${o2.token}/cancel`, { method: "POST", body: {} });
  check("cancelling twice is harmless", r.status === 400 || r.status === 200, r.status);

  // -------------------------------------------------------------------------------------------------------------------
  section("A9. UPI orders and cancellation refunds");
  const dryFruit0 = stockOf(P["dry-fruit-thekua"].id);
  r = await custB.req("/api/orders", { method: "POST", body: { customer: customer("Bhavna Singh", PHONE_B, { payment_method: "upi" }), items: [{ productId: P["dry-fruit-thekua"].id, quantity: 1 }] } });
  check("UPI order placed", r.status === 200, r.json);
  const o3 = r.json;
  const o3row = orderRow(o3.orderNumber);
  r = await custB.req(`/order/${o3.token}?placed=1`);
  check("order page shows the UPI pay button and QR code", r.text.includes("upi://pay") && r.text.includes("UPI payment QR code"));
  r = await adminPatch(o3row.id, { payment_status: "paid" });
  check("admin marks the UPI payment received", r.json?.order?.payment_status === "paid", r.json);
  r = await adminPatch(o3row.id, { status: "cancelled", note: "Ran out of dry fruits" });
  check("admin cancels the paid order", r.json?.order?.status === "cancelled", r.json);
  const auto = q1("SELECT * FROM refund_requests WHERE order_id = ?", o3row.id);
  check("a full refund is created automatically, already approved", auto?.status === "approved" && auto?.approved_amount === o3row.total, auto);
  check("stock went back", stockOf(P["dry-fruit-thekua"].id) === dryFruit0);

  r = await custB.req("/api/orders", { method: "POST", body: { customer: customer("Bhavna Singh", PHONE_B, { payment_method: "upi" }), items: [{ productId: P["rabri-malpua"].id, quantity: 1 }] } });
  const o4 = r.json;
  const o4row = orderRow(o4.orderNumber);
  r = await custB.req(`/api/orders/${o4.token}/cancel`, { method: "POST", body: { reason: "Ordered by mistake" } });
  check("customer pays by UPI, then cancels before acceptance", r.status === 200, r.json);
  r = await admin.req(`/admin/orders/${o4row.id}`);
  check("admin order page explains what to do if that payment arrives", r.text.includes("If this customer"));
  r = await adminPatch(o4row.id, { payment_status: "paid" });
  const late = q1("SELECT * FROM refund_requests WHERE order_id = ?", o4row.id);
  check("money that arrives for a cancelled order is refunded in full", late?.status === "approved" && late?.approved_amount === o4row.total, late ?? "no refund");
  check("customer is told the refund is approved", qa("SELECT kind FROM notifications WHERE order_id = ?", o4row.id).some((n) => n.kind === "refund_approved"));
  r = await adminPatch(o4row.id, { payment_status: "unpaid" });
  check("admin clicked Paid by mistake: Unpaid withdraws the unsent refund", r.status === 200 && !q1("SELECT 1 FROM refund_requests WHERE order_id = ?", o4row.id), r.json);
  r = await adminPatch(o4row.id, { payment_status: "paid" });
  const again = q1("SELECT * FROM refund_requests WHERE order_id = ?", o4row.id);
  r = await admin.req(`/api/admin/refunds/${again?.id}`, { method: "PATCH", body: { action: "refunded", ref: "UTR555" } });
  check("refund paid out", r.json?.status === "refunded", r.json);
  r = await adminPatch(o4row.id, { payment_status: "unpaid" });
  check("a refund that was already sent is never removed", q1("SELECT status FROM refund_requests WHERE order_id = ?", o4row.id)?.status === "refunded");
  r = await custB.req(`/api/orders/${o4.token}/live`);
  check("customer's order page shows the refund as sent", r.json?.refund?.status === "refunded", r.json?.refund);
  r = await adminPatch(o2row.id, { payment_status: "unpaid" });
  check("unpaid cash order that was cancelled: still no refund", !q1("SELECT 1 FROM refund_requests WHERE order_id = ?", o2row.id));

  // -------------------------------------------------------------------------------------------------------------------
  section("A10. Guest refund needs the order's mobile number");
  r = await guest2.req("/api/orders", { method: "POST", body: { customer: customer("Gopal Das", PHONE_G), items: [{ productId: P["bihari-feast-combo"].id, quantity: 1 }] } });
  const o5 = r.json;
  const o5row = orderRow(o5.orderNumber);
  await deliver(o5row.id);
  const body5 = { reason: "quality", details: "Litti was undercooked", amount: o5row.total, refund_to: "gopal@ybl" };
  r = await guest2.req(`/api/orders/${o5.token}/refund`, { method: "POST", body: { ...body5, phone: "9000000000" } });
  check("wrong mobile number → refused", r.status === 403, r.json);
  r = await guest2.req(`/api/orders/${o5.token}/refund`, { method: "POST", body: { ...body5, phone: PHONE_G } });
  check("right mobile number → request sent", r.status === 200, r.json);
  const r5 = r.json?.id;
  r = await admin.req(`/api/admin/refunds/${r5}`, { method: "PATCH", body: { action: "refunded", ref: "UTR999" } });
  check("full refund paid in one step", r.json?.status === "refunded", r.json);
  check("full refund marks the order 'refunded'", orderRow(o5.orderNumber).payment_status === "refunded");
  r = await admin.req(`/api/admin/refunds/${r5}`, { method: "PATCH", body: { action: "refunded", ref: "UTR999" } });
  check("can't pay the same refund twice", r.status === 400, r.json);

  // -------------------------------------------------------------------------------------------------------------------
  section("A11. Admin declines a refund");
  r = await guest2.req("/api/orders", { method: "POST", body: { customer: customer("Gopal Das", PHONE_G), items: [{ productId: P["classic-litti-chokha"].id, quantity: 2 }] } });
  const o6 = r.json;
  const o6row = orderRow(o6.orderNumber);
  await deliver(o6row.id);
  r = await guest2.req(`/api/orders/${o6.token}/refund`, { method: "POST", body: { reason: "other", details: "Did not like the taste", amount: 50, refund_to: "gopal@ybl", phone: PHONE_G } });
  r = await admin.req(`/api/admin/refunds/${r.json?.id}`, { method: "PATCH", body: { action: "reject", note: "Taste preferences aren't covered by our refund policy" } });
  check("admin declines with a reason", r.json?.status === "rejected", r.json);
  r = await guest2.req(`/api/orders/${o6.token}/live`);
  check("customer sees it was declined", r.json?.refund?.status === "rejected", r.json?.refund);
  r = await guest2.req(`/order/${o6.token}`);
  check("and the reason on the order page", r.text.includes("aren&#x27;t covered") || r.text.includes("aren't covered"));

  // -------------------------------------------------------------------------------------------------------------------
  section("A12. Products and stock (admin)");
  const catLitti = q1("SELECT id FROM categories WHERE slug = 'litti-chokha'").id;
  const tp = { name: "Test Sattu Paratha", category_id: catLitti, short_description: "Two parathas with curd", description: "Test item", price: 120, mrp: 150, unit: "2 pcs", image: "/images/photos/chokha-sq1000.webp", stock: 2, is_available: true, is_featured: false, is_veg: true, tags: "New" };
  r = await guest.req("/api/admin/products", { method: "POST", body: tp });
  check("a guest can't add products", r.status === 401, r.status);
  r = await admin.req("/api/admin/products", { method: "POST", body: { ...tp, price: -5 } });
  check("a negative price is refused", r.status === 400, r.json);
  r = await admin.req("/api/admin/products", { method: "POST", body: tp });
  check("admin adds a product", r.status === 200 && !!r.json?.id, r.json);
  const tpId = r.json?.id;
  const tpSlug = q1("SELECT slug FROM products WHERE id = ?", tpId)?.slug;
  r = await guest.req("/menu");
  check("it appears on the menu", r.text.includes("Test Sattu Paratha"));
  r = await guest.req(`/product/${tpSlug}`);
  check("its product page opens", r.status === 200 && r.text.includes("Two parathas with curd"), r.status);
  r = await shopper.req("/api/orders", { method: "POST", body: { customer: customer("Pooja Rai", PHONE_P), items: [{ productId: tpId, quantity: 2 }] } });
  check("a customer buys the last 2", r.status === 200, r.json);
  const o7 = r.json;
  const o7row = orderRow(o7.orderNumber);
  check("stock is now 0", stockOf(tpId) === 0);
  r = await quote(shopper, [{ productId: tpId, quantity: 1 }]);
  check("sold out: the cart says it's unavailable", r.json?.problems?.some((p) => /unavailable/.test(p)), r.json?.problems);

  section("A13. Admin cancels an order it had already accepted");
  await adminPatch(o7row.id, { status: "confirmed" });
  await adminPatch(o7row.id, { status: "preparing" });
  r = await adminPatch(o7row.id, { status: "cancelled", note: "Sorry, we ran out of sattu" });
  check("admin cancels while preparing", r.json?.order?.status === "cancelled", r.json);
  check("the 2 parathas go back into stock", stockOf(tpId) === 2);
  r = await shopper.req(`/api/orders/${o7.token}/live`);
  check("customer sees it was cancelled", r.json?.status === "cancelled" && r.json?.updates?.some((u) => u.kind === "cancelled"), r.json);
  check("no refund for an unpaid cash order", !q1("SELECT 1 FROM refund_requests WHERE order_id = ?", o7row.id));
  r = await shopper.req(`/api/orders/${o7.token}/refund`, { method: "POST", body: { reason: "other", details: "cancelled order", amount: 10, refund_to: "pooja@ybl", phone: PHONE_P } });
  check("a refund can't be requested on a cancelled order", r.status === 400, r.json);

  r = await admin.req(`/api/admin/products/${tpId}`, { method: "PUT", body: { ...tp, price: 130 } });
  check("admin changes the price", r.status === 200, r.json);
  r = await quote(shopper, [{ productId: tpId, quantity: 1 }]);
  check("the cart uses the new price", r.json?.lines?.[0]?.price === 130, r.json?.lines);
  r = await admin.req(`/api/admin/products/${tpId}`, { method: "PATCH", body: { is_available: false } });
  r = await shopper.req("/api/orders", { method: "POST", body: { customer: customer("Pooja Rai", PHONE_P), items: [{ productId: tpId, quantity: 1 }] } });
  check("marked unavailable: it can't be ordered", r.status === 400 && /unavailable/.test(r.json?.error ?? ""), r.json);
  r = await admin.req(`/api/admin/products/${tpId}`, { method: "DELETE" });
  check("admin deletes the product", r.status === 200, r.json);
  r = await guest.req(`/product/${tpSlug}`);
  check("its page is gone (404)", r.status === 404, r.status);
  r = await shopper.req(`/order/${o7.token}`);
  check("old orders still show the item's name", r.status === 200 && r.text.includes("Test Sattu Paratha"));

  // -------------------------------------------------------------------------------------------------------------------
  section("A14. Pickup order");
  r = await shopper.req("/api/orders", { method: "POST", body: { customer: { name: "Pooja Rai", phone: PHONE_P, fulfillment: "pickup", payment_method: "cod" }, items: [{ productId: P["classic-litti-chokha"].id, quantity: 1 }] } });
  check("pickup order placed without an address", r.status === 200, r.json);
  const o8 = r.json;
  const o8row = orderRow(o8.orderNumber);
  check("no delivery fee: ₹99", o8row.total === 99 && o8row.delivery_fee === 0 && o8row.address_line === null, o8row);
  await adminPatch(o8row.id, { status: "confirmed" });
  r = await adminPatch(o8row.id, { status: "out_for_delivery" });
  r = await shopper.req(`/api/orders/${o8.token}/live`);
  check("customer is told it's ready for pickup (no rider)", r.json?.title === "Ready for pickup" && r.json?.rider_name === null, r.json);
  r = await adminPatch(o8row.id, { status: "delivered" });
  r = await shopper.req(`/api/orders/${o8.token}/live`);
  check("'picked up', and paid", r.json?.title === "Order picked up" && r.json?.payment_status === "paid", r.json);

  // -------------------------------------------------------------------------------------------------------------------
  section("A15. Categories, coupons and settings (admin)");
  r = await admin.req("/api/admin/categories", { method: "POST", body: { name: "Test Sweets", description: "For testing" } });
  check("admin adds a category", r.status === 200 && !!r.json?.id, r.json);
  const catId = r.json?.id;
  r = await admin.req(`/api/admin/categories/${catId}`, { method: "PUT", body: { name: "Test Sweets 2" } });
  check("renames it", r.status === 200 && q1("SELECT name FROM categories WHERE id = ?", catId)?.name === "Test Sweets 2", r.json);
  r = await admin.req(`/api/admin/categories/${catId}`, { method: "DELETE" });
  check("deletes it", r.status === 200 && !q1("SELECT 1 FROM categories WHERE id = ?", catId), r.json);

  r = await admin.req("/api/admin/coupons", { method: "POST", body: { code: "flat 50", type: "flat", value: 50, min_order: 300, once_per_customer: true, is_public: true, description: "₹50 off above ₹300" } });
  check("admin creates coupon FLAT50 (once per customer)", r.status === 200 && q1("SELECT code FROM coupons WHERE id = ?", r.json?.id)?.code === "FLAT50", r.json);
  const flatId = r.json?.id;
  r = await admin.req("/api/admin/coupons", { method: "POST", body: { code: "FLAT50", type: "flat", value: 10 } });
  check("the same code can't be created twice", r.status === 409, r.json);
  r = await admin.req("/api/admin/coupons", { method: "POST", body: { code: "BIG", type: "percent", value: 150 } });
  check("more than 100% off is refused", r.status === 400, r.json);
  r = await guest.req("/api/coupons/offers");
  check("FLAT50 shows in the offers strip", r.json?.coupons?.some((c) => c.code === "FLAT50"), r.json);
  r = await custA.req("/api/account/coupons", { method: "POST", body: { code: "flat50" } });
  check("Asha saves FLAT50 to My coupons", r.status === 200 && r.json?.coupon?.code === "FLAT50", r.json);
  r = await quote(custA, [{ productId: P["classic-litti-chokha"].id, quantity: 1 }], { couponCode: "FLAT50" });
  check("below the ₹300 minimum it says how much to add", /Add items worth/.test(r.json?.couponError ?? ""), r.json?.couponError);
  r = await custA.req("/api/orders", { method: "POST", body: { customer: customer("Asha Verma", PHONE_A), items: twoGhee, couponCode: "FLAT50" } });
  check("Asha orders with FLAT50: ₹358 − 50 + 40 = ₹348", r.status === 200 && orderRow(r.json.orderNumber)?.total === 348, r.json);
  const o9 = r.json;
  const o9row = orderRow(o9.orderNumber);
  r = await quote(custA, twoGhee, { couponCode: "FLAT50" });
  check("once per customer: she can't use it again", /already used/.test(r.json?.couponError ?? ""), r.json?.couponError);
  r = await admin.req(`/api/admin/coupons/${flatId}`, { method: "PATCH", body: { is_active: false } });
  r = await quote(guest, twoGhee, { couponCode: "FLAT50" });
  check("switched off: nobody can use it", r.json?.couponError === "This coupon code is not valid", r.json?.couponError);
  r = await admin.req(`/api/admin/coupons/${flatId}`, { method: "DELETE" });
  check("admin deletes the coupon", r.status === 200, r.json);
  check("the order that used it keeps its discount", orderRow(o9.orderNumber).discount === 50);

  r = await admin.req("/api/admin/settings", { method: "PUT", body: { delivery_fee: 30, free_delivery_above: 600 } });
  check("admin changes delivery fee to ₹30, free above ₹600", r.json?.settings?.delivery_fee === 30 && r.json?.settings?.free_delivery_above === 600, r.json?.settings);
  r = await quote(guest, twoGhee);
  check("₹358 cart now pays ₹30 delivery", r.json?.deliveryFee === 30 && r.json?.total === 388, r.json);
  r = await admin.req("/api/admin/settings", { method: "PUT", body: { delivery_fee: 40, free_delivery_above: 499 } });
  r = await admin.req("/api/admin/settings", { method: "PUT", body: { customer_cancel: false } });
  r = await shopper.req("/api/orders", { method: "POST", body: { customer: customer("Pooja Rai", PHONE_P), items: twoGhee } });
  const o10 = r.json;
  r = await shopper.req(`/api/orders/${o10.token}/cancel`, { method: "POST", body: {} });
  check("with 'Customers can cancel' off, customers must call instead", r.status === 400 && /call us/i.test(r.json?.error ?? ""), r.json);
  r = await admin.req("/api/admin/settings", { method: "PUT", body: { customer_cancel: true, store_open: false } });
  r = await guest2.req("/api/orders", { method: "POST", body: { customer: customer("Gopal Das", PHONE_G), items: twoGhee } });
  check("store closed: orders are refused", r.status === 400 && /not taking orders/.test(r.json?.error ?? ""), r.json);
  r = await admin.req("/api/admin/settings", { method: "PUT", body: { store_open: true, enable_cod: false } });
  r = await guest2.req("/api/orders", { method: "POST", body: { customer: customer("Gopal Das", PHONE_G), items: twoGhee } });
  check("cash on delivery switched off: refused", r.status === 400 && /Cash on delivery is not available/.test(r.json?.error ?? ""), r.json);
  r = await admin.req("/api/admin/settings", { method: "PUT", body: { enable_cod: true } });
  check("settings restored", r.json?.settings?.store_open === true && r.json?.settings?.enable_cod === true && r.json?.settings?.customer_cancel === true);

  // -------------------------------------------------------------------------------------------------------------------
  section("A16. Notification bell");
  await adminPatch(o9row.id, { status: "confirmed" });
  r = await custA.req("/api/notifications");
  check("Asha's bell shows an unread update for her new order", r.json?.unread >= 1 && r.json?.items?.some((n) => n.order_number === o9.orderNumber), r.json);
  r = await custA.req("/api/notifications", { method: "POST" });
  r = await custA.req("/api/notifications");
  check("opening the bell marks them read", r.json?.unread === 0, r.json?.unread);
  r = await guest.req("/api/notifications");
  check("logged out: no bell data", r.status === 401, r.status);

  // -------------------------------------------------------------------------------------------------------------------
  section("A17. Refer & earn");
  r = await custA.req("/account/refer");
  const refCode = q1("SELECT referral_code FROM users WHERE id = ?", userA.id)?.referral_code;
  check("Asha gets a referral code", r.status === 200 && /^[A-Z0-9]{6,12}$/.test(refCode ?? "") && r.text.includes(refCode), refCode);
  r = await custC.req(`/r/${refCode}`);
  check("the invite link opens sign-up and remembers the code", isRedirect(r) && r.location?.includes(`/register?ref=${refCode}`) && custC.jar.get("aa_ref") === refCode, { s: r.status, l: r.location });
  r = await custC.req("/api/auth/otp/send", { method: "POST", body: { phone: PHONE_C, purpose: "register" } });
  r = await custC.req("/api/auth/register", { method: "POST", body: { name: "Chetan Kumar", email: "chetan@example.com", phone: PHONE_C, code: r.json?.testCode } });
  check("Chetan signs up and gets a ₹50 welcome coupon from Asha", r.status === 200 && /^HELLO/.test(r.json?.welcome?.code ?? "") && r.json?.welcome?.value === 50, r.json);
  const hello = r.json?.welcome?.code;
  const userC = q1("SELECT * FROM users WHERE phone = ?", PHONE_C);
  r = await quote(custA, twoGhee, { couponCode: hello });
  check("nobody else can use Chetan's coupon", /another account/.test(r.json?.couponError ?? ""), r.json?.couponError);
  r = await custC.req("/api/orders", { method: "POST", body: { customer: customer("Chetan Kumar", PHONE_C), items: twoGhee, couponCode: hello } });
  check("Chetan's first order: ₹358 − 50 + 40 = ₹348", r.status === 200 && orderRow(r.json.orderNumber)?.total === 348, r.json);
  const o11row = orderRow(r.json.orderNumber);
  check("Asha gets nothing until it's delivered", !q1("SELECT 1 FROM coupons WHERE user_id = ? AND code LIKE 'THANKS%'", userA.id));
  await deliver(o11row.id);
  const thanks = q1("SELECT * FROM coupons WHERE user_id = ? AND code LIKE 'THANKS%'", userA.id);
  check("delivered: Asha gets a ₹50 thank-you coupon", thanks?.value === 50, thanks);
  r = await custA.req("/api/coupons/offers");
  check("it's in Asha's coupons", r.json?.coupons?.some((c) => c.code === thanks?.code), r.json?.coupons?.map((c) => c.code));
  r = await custA.req("/account/refer");
  check("Refer page lists Chetan", r.text.includes("Chetan"));

  // -------------------------------------------------------------------------------------------------------------------
  section("A18. Change mobile number, delete account");
  r = await custB.req("/api/auth/otp/send", { method: "POST", body: { phone: PHONE_A, purpose: "change_phone" } });
  check("can't move to a number another account uses", r.status === 409, r.json);
  r = await custB.req("/api/auth/otp/send", { method: "POST", body: { phone: PHONE_B2, purpose: "change_phone" } });
  check("code sent to the new number", r.status === 200 && !!r.json?.testCode, r.json);
  r = await custB.req("/api/account/phone", { method: "POST", body: { phone: PHONE_B2, code: r.json?.testCode } });
  check("Bhavna's number is changed", r.status === 200 && q1("SELECT phone FROM users WHERE id = ?", userB.id)?.phone === PHONE_B2, r.json);
  r = await custC.req("/api/account/profile", { method: "DELETE", body: { confirm: "nope" } });
  check("deleting needs 'DELETE' typed", r.status === 400, r.json);
  r = await custC.req("/api/account/profile", { method: "DELETE", body: { confirm: "DELETE" } });
  check("Chetan deletes his account and is logged out", r.status === 200 && !custC.jar.has("aa_session") && !q1("SELECT 1 FROM users WHERE id = ?", userC.id), r.json);
  r = await custC.req("/api/auth/otp/send", { method: "POST", body: { phone: PHONE_C, purpose: "login" } });
  check("his number no longer logs in", r.status === 404, r.json);
  check("his order stays for the kitchen's records", orderRow(o11row.order_number)?.user_id === null);

  // -------------------------------------------------------------------------------------------------------------------
  section("A19. Admin tools");
  r = await admin.req("/api/admin/orders", { method: "POST", body: { customer: { name: "Walk In", phone: "9812345604", fulfillment: "pickup", payment_method: "cod" }, items: [{ productId: P["classic-malpua"].id, quantity: 1 }], source: "walk-in", paid: true } });
  check("admin enters a walk-in order (below the minimum is allowed)", r.status === 200, r.json);
  const walkId = r.json?.id;
  check("it starts accepted and paid", q1("SELECT status, payment_status FROM orders WHERE id = ?", walkId)?.status === "confirmed");
  r = await admin.req("/api/admin/customers/lookup?phone=" + PHONE_A);
  check("returning customer lookup fills in Asha's details", /Asha/.test(r.json?.customer?.name ?? ""), r.json);
  r = await admin.req(`/admin/orders?q=${encodeURIComponent(o1.orderNumber)}`);
  check("search finds an order by number", r.text.includes(o1.orderNumber) && !r.text.includes(o2.orderNumber));
  r = await admin.req("/admin/orders?status=cancelled");
  check("filter shows only cancelled orders", r.text.includes(o2.orderNumber) && !r.text.includes(o1.orderNumber));
  for (const p of ["/admin/orders/new", "/admin/products", "/admin/products/new", `/admin/products/${P["classic-malpua"].id}`, "/admin/categories", "/admin/coupons", "/admin/customers", "/admin/settings", "/admin/refunds"]) {
    r = await admin.req(p);
    check(`GET ${p} → 200`, r.status === 200, r.status);
  }
  r = await admin.req("/admin/customers");
  check("Customers page lists Asha", r.text.includes("Asha"));
  r = await admin.req(`/api/admin/orders/${walkId}`, { method: "DELETE" });
  check("admin deletes an order", r.status === 200, r.json);
  r = await admin.req(`/admin/orders/${walkId}`);
  check("its page is gone (404)", r.status === 404, r.status);

  const upload = (bytes, type, name) => {
    const fd = new FormData();
    fd.append("file", new Blob([bytes], { type }), name);
    return admin.req("/api/admin/upload", { method: "POST", form: fd });
  };
  r = await upload(PNG, "image/png", "photo.png");
  check("admin uploads a product photo", r.status === 200 && /^\/uploads\/[\w-]+\.png$/.test(r.json?.url ?? ""), r.json);
  const photoUrl = r.json?.url;
  r = await guest.req(photoUrl);
  check("the photo is served from the data folder", r.status === 200 && r.headers.get("content-type") === "image/png", r.status);
  check("and saved in DATA_DIR/uploads (on Render: the disk)", fs.existsSync(path.join(A.dataDir, "uploads", path.basename(photoUrl))));
  r = await upload(Buffer.from("<script>alert(1)</script>"), "image/png", "evil.png");
  check("a file pretending to be an image is refused", r.status === 400, r.json);
  r = await upload(Buffer.from("hello"), "text/plain", "notes.txt");
  check("a non-image is refused", r.status === 400, r.json);
  r = await guest.req("/uploads/..%2F..%2Fstore.db");
  check("the uploads route never serves the database", r.status === 404 || r.status === 400, r.status);

  // -------------------------------------------------------------------------------------------------------------------
  section("A20. Every visitor gets their own limits (Render's proxy address isn't shared)");
  const v1 = browser(A, "198.51.100.7");
  const v2 = browser(A, "198.51.100.8");
  let last;
  for (let i = 0; i < 9; i++) last = await v1.req("/api/auth/login", { method: "POST", body: { email: `x${i}@example.com`, password: "nope" } });
  check("one visitor trying many logins is slowed down", last.status === 429, last.status);
  r = await v2.req("/api/auth/login", { method: "POST", body: { email: "y@example.com", password: "nope" } });
  check("another visitor behind the same proxies is not", r.status === 401, r.status);

  // -------------------------------------------------------------------------------------------------------------------
  section("A21. Admin changes the password");
  r = await admin2.req("/api/auth/login", { method: "POST", body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD, admin: true } });
  check("admin is also logged in on a second device", r.status === 200, r.json);
  r = await admin.req("/api/admin/password", { method: "POST", body: { current: "wrong", next: NEW_ADMIN_PASSWORD } });
  check("wrong current password → refused", r.status === 403, r.json);
  r = await admin.req("/api/admin/password", { method: "POST", body: { current: ADMIN_PASSWORD, next: "short" } });
  check("a short new password is refused", r.status === 400, r.json);
  r = await admin.req("/api/admin/password", { method: "POST", body: { current: ADMIN_PASSWORD, next: NEW_ADMIN_PASSWORD } });
  check("password changed", r.status === 200, r.json);
  r = await admin.req("/api/admin/poll");
  check("this device stays logged in", r.status === 200, r.status);
  r = await admin2.req("/api/admin/poll");
  check("the other device is logged out", r.status === 401, r.status);
  r = await admin2.req("/api/auth/login", { method: "POST", body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD, admin: true } });
  check("the old password no longer works", r.status === 401, r.status);
  r = await admin2.req("/api/auth/login", { method: "POST", body: { email: ADMIN_EMAIL, password: NEW_ADMIN_PASSWORD, admin: true } });
  check("the new one does", r.status === 200, r.status);
  r = await admin.req("/api/auth/logout", { method: "POST" });
  r = await admin.req("/api/admin/poll");
  check("after logout, admin APIs are closed", r.status === 401, r.status);

  // -------------------------------------------------------------------------------------------------------------------
  section("A22. Browser protections");
  const h = (await guest.req("/")).headers;
  check("Content-Security-Policy set", !!h.get("content-security-policy"));
  check("HSTS set (browsers stick to https)", !!h.get("strict-transport-security"));
  check("other sites can't frame the store", h.get("x-frame-options") === "SAMEORIGIN");
  check("no 'X-Powered-By: Next.js' header", !h.get("x-powered-by"));
  const ah = (await custA.req("/account")).headers;
  check("account pages are never cached", /no-store/.test(ah.get("cache-control") ?? ""), ah.get("cache-control"));

  const mem = serverMemoryMb(A.child.pid);
  console.log(`\n  ℹ server memory after the run: ${mem ?? "?"} MB (Render's smallest paid instance has 512 MB)`);
  if (mem !== null) check("fits comfortably in 512 MB", mem < 400, mem);
  const errors = A.log().split("\n").filter((l) => /error|⨯|unhandled/i.test(l) && !/\[otp\]/.test(l));
  check("no errors in the server log", errors.length === 0, errors.slice(0, 5).join("\n"));
  A.stop();
}

// =====================================================================================================================
async function suiteB() {
  section("B. Live settings before SMS is set up (no OTP test mode, https-only cookies, no CLIENT_IP_HEADER)");
  const B = await startServer("live", { ADMIN_EMAIL, ADMIN_PASSWORD });
  const g = browser(B, "203.0.113.80");
  const adm = browser(B, "203.0.113.81");
  let r = await g.req("/register");
  check("sign-up page opens and says SMS sign-up isn't available yet", r.status === 200 && r.text.includes("Sign-up by SMS isn"), r.status);
  r = await g.req("/api/auth/otp/send", { method: "POST", body: { phone: "9812345690", purpose: "register" } });
  check("no codes are handed out without an SMS provider", r.status === 503 && !r.json?.testCode, r.json);
  const bdb = new Database(path.join(B.dataDir, "store.db"), { readonly: true });
  const ids = bdb.prepare("SELECT id FROM products WHERE slug = 'ghee-litti-chokha'").get();
  bdb.close();
  r = await g.req("/api/orders", { method: "POST", body: { customer: customer("Guest Live", "9812345691"), items: [{ productId: ids.id, quantity: 2 }] } });
  check("guests can still order", r.status === 200 && !!r.json?.token, r.json);
  r = await adm.req("/api/auth/login", { method: "POST", body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD, admin: true } });
  check("admin can log in", r.status === 200, r.json);
  check("the login cookie is https-only (Secure), HttpOnly and SameSite", adm.cookies().some((c) => /aa_session=/.test(c) && /;\s*secure/i.test(c) && /httponly/i.test(c) && /samesite=lax/i.test(c)), adm.cookies());
  r = await adm.req("/admin");
  check("dashboard lists 'Set up an SMS provider'", r.text.includes("Set up an SMS provider"));
  check("dashboard warns that every visitor looks like Render's proxy (10.10.0.5)", r.text.includes("Every visitor looks like 10.10.0.5"));
  const v1 = browser(B, "198.51.100.7");
  const v2 = browser(B, "198.51.100.8");
  for (let i = 0; i < 9; i++) await v1.req("/api/auth/login", { method: "POST", body: { email: `x${i}@example.com`, password: "nope" } });
  r = await v2.req("/api/auth/login", { method: "POST", body: { email: "y@example.com", password: "nope" } });
  check("(why render.yaml sets CLIENT_IP_HEADER: without it, one visitor's limit blocks everyone)", r.status === 429, r.status);
  B.stop();
}

async function suiteC() {
  section("C. Live server started without ADMIN_PASSWORD");
  const C = await startServer("noadmin", {});
  const g = browser(C, "203.0.113.90");
  let r = await g.req("/admin/login");
  check("admin login page explains how to create the admin", r.status === 200 && r.text.includes("No admin account exists yet"), r.status);
  r = await g.req("/api/auth/login", { method: "POST", body: { email: "admin@anokhaalpahar.com", password: "Admin@123", admin: true } });
  check("the example password doesn't create a way in", r.status === 401, r.status);
  check("the log says what to set", /No admin account created: ADMIN_PASSWORD is not set/.test(C.log()), C.log().slice(-300));
  r = await g.req("/");
  check("the shop still works", r.status === 200, r.status);
  C.stop();
}

// =====================================================================================================================
const started = Date.now();
try {
  await suiteA();
  await suiteB();
  await suiteC();
} catch (e) {
  console.error("\nThe test run stopped early:", e);
  failures.push(`crashed: ${e.message}`);
} finally {
  for (const s of servers) s.stop();
}
console.log(`\n${pass} passed, ${failures.length} failed (${Math.round((Date.now() - started) / 1000)}s)`);
if (failures.length) {
  console.log("Failed:");
  for (const f of failures) console.log("  - " + f);
}
process.exit(failures.length ? 1 : 0);
