import "server-only";
import Database from "better-sqlite3";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import fs from "fs";
import path from "path";

// Everything that must survive a redeploy lives in DATA_DIR (database + uploaded photos).
export const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(process.cwd(), "data");
export const UPLOAD_DIR = path.join(DATA_DIR, "uploads");
const DB_PATH = process.env.DATABASE_PATH
  ? path.resolve(process.env.DATABASE_PATH)
  : path.join(DATA_DIR, "store.db");

declare global {
  // eslint-disable-next-line no-var
  var __anokhaDb: Database.Database | undefined;
}

export function nowISO() {
  return new Date().toISOString();
}

/** Returns the shared SQLite connection, creating + migrating + seeding it on first use. */
export function db(): Database.Database {
  if (!global.__anokhaDb) {
    let conn: Database.Database;
    try {
      fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
      fs.mkdirSync(UPLOAD_DIR, { recursive: true });
      conn = new Database(DB_PATH);
    } catch (e) {
      // Usually a missing or read-only disk: say where we tried to write, so the host's logs show what to fix
      throw new Error(
        `Can't open the database at ${DB_PATH} (${(e as Error).message}). DATA_DIR must be a folder the app can write to that is kept ` +
          "between deploys (on Render: the disk's mount path, /var/data in render.yaml)."
      );
    }
    conn.pragma("journal_mode = WAL");
    conn.pragma("foreign_keys = ON");
    conn.pragma("busy_timeout = 5000");
    migrate(conn);
    seed(conn);
    global.__anokhaDb = conn;
  }
  return global.__anokhaDb;
}

const ISO_NOW = "(strftime('%Y-%m-%dT%H:%M:%fZ','now'))";

function migrate(d: Database.Database) {
  d.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      phone TEXT,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer','admin')),
      created_at TEXT NOT NULL DEFAULT ${ISO_NOW}
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      description TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
      short_description TEXT,
      description TEXT,
      price INTEGER NOT NULL CHECK (price >= 0),
      mrp INTEGER,
      unit TEXT,
      image TEXT,
      stock INTEGER,
      is_available INTEGER NOT NULL DEFAULT 1,
      is_featured INTEGER NOT NULL DEFAULT 0,
      is_veg INTEGER NOT NULL DEFAULT 1,
      tags TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT ${ISO_NOW},
      updated_at TEXT NOT NULL DEFAULT ${ISO_NOW}
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT NOT NULL UNIQUE,
      access_token TEXT NOT NULL UNIQUE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      customer_email TEXT,
      fulfillment TEXT NOT NULL DEFAULT 'delivery' CHECK (fulfillment IN ('delivery','pickup')),
      address_line TEXT,
      landmark TEXT,
      city TEXT,
      pincode TEXT,
      notes TEXT,
      subtotal INTEGER NOT NULL,
      discount INTEGER NOT NULL DEFAULT 0,
      delivery_fee INTEGER NOT NULL DEFAULT 0,
      total INTEGER NOT NULL,
      coupon_code TEXT,
      payment_method TEXT NOT NULL CHECK (payment_method IN ('cod','upi')),
      payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid','paid','refunded')),
      upi_ref TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      source TEXT NOT NULL DEFAULT 'website',
      created_at TEXT NOT NULL DEFAULT ${ISO_NOW},
      updated_at TEXT NOT NULL DEFAULT ${ISO_NOW}
    );
    CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
    CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at);
    CREATE INDEX IF NOT EXISTS idx_orders_phone ON orders(customer_phone);
    CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
      name TEXT NOT NULL,
      unit TEXT,
      image TEXT,
      price INTEGER NOT NULL,
      quantity INTEGER NOT NULL CHECK (quantity > 0),
      line_total INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_items_order ON order_items(order_id);

    CREATE TABLE IF NOT EXISTS order_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      status TEXT NOT NULL,
      note TEXT,
      created_at TEXT NOT NULL DEFAULT ${ISO_NOW}
    );

    CREATE TABLE IF NOT EXISTS coupons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE COLLATE NOCASE,
      description TEXT,
      type TEXT NOT NULL CHECK (type IN ('percent','flat')),
      value INTEGER NOT NULL CHECK (value > 0),
      min_order INTEGER NOT NULL DEFAULT 0,
      max_discount INTEGER,
      usage_limit INTEGER,
      used_count INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      expires_at TEXT,
      created_at TEXT NOT NULL DEFAULT ${ISO_NOW}
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    -- Updates shown to customers (bell, order page) and sent as push notifications
    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      kind TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      read_at TEXT,
      created_at TEXT NOT NULL DEFAULT ${ISO_NOW}
    );
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, id);
    CREATE INDEX IF NOT EXISTS idx_notifications_order ON notifications(order_id, id);

    -- Browser push subscriptions, one row per device per order
    CREATE TABLE IF NOT EXISTS push_subscriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      endpoint TEXT NOT NULL,
      p256dh TEXT NOT NULL,
      auth TEXT NOT NULL,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT ${ISO_NOW},
      UNIQUE(endpoint, order_id)
    );
    CREATE INDEX IF NOT EXISTS idx_push_user ON push_subscriptions(user_id);

    -- One-time codes sent by SMS (stored hashed)
    CREATE TABLE IF NOT EXISTS otp_codes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      phone TEXT NOT NULL,
      purpose TEXT NOT NULL,
      code_hash TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT NOT NULL,
      consumed_at TEXT,
      ip TEXT,
      created_at TEXT NOT NULL DEFAULT ${ISO_NOW}
    );
    CREATE INDEX IF NOT EXISTS idx_otp_phone ON otp_codes(phone, purpose, id);
    CREATE INDEX IF NOT EXISTS idx_otp_created ON otp_codes(created_at);
    CREATE INDEX IF NOT EXISTS idx_otp_ip ON otp_codes(ip, created_at);

    -- Coupons a customer saved to their account
    CREATE TABLE IF NOT EXISTS user_coupons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      coupon_id INTEGER NOT NULL REFERENCES coupons(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT ${ISO_NOW},
      UNIQUE(user_id, coupon_id)
    );

    -- Refer & earn: who invited whom, and the coupons it produced
    CREATE TABLE IF NOT EXISTS referrals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      referrer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      referee_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'joined' CHECK (status IN ('joined','rewarded')),
      friend_coupon_id INTEGER REFERENCES coupons(id) ON DELETE SET NULL,
      reward_coupon_id INTEGER REFERENCES coupons(id) ON DELETE SET NULL,
      order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT ${ISO_NOW},
      rewarded_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_referrals_referrer ON referrals(referrer_id);

    -- Refund requests (from customers, or automatic when a paid order is cancelled)
    CREATE TABLE IF NOT EXISTS refund_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      reason TEXT NOT NULL,
      details TEXT,
      amount INTEGER NOT NULL,
      approved_amount INTEGER,
      refund_to TEXT,
      status TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested','approved','rejected','refunded')),
      admin_note TEXT,
      refund_ref TEXT,
      due_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT ${ISO_NOW},
      decided_at TEXT,
      refunded_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_refunds_status ON refund_requests(status);
    CREATE INDEX IF NOT EXISTS idx_refunds_order ON refund_requests(order_id);
  `);

  // Columns added after the first release
  const cols = (table: string) => (d.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).map((c) => c.name);
  const orderCols = cols("orders");
  for (const [name, type] of [
    ["rider_name", "TEXT"],
    ["rider_phone", "TEXT"],
    ["eta_at", "TEXT"],
  ] as const) {
    if (!orderCols.includes(name)) d.exec(`ALTER TABLE orders ADD COLUMN ${name} ${type}`);
  }

  const userCols = cols("users");
  for (const [name, type] of [
    ["phone_verified_at", "TEXT"],
    ["google_sub", "TEXT"],
    ["avatar_url", "TEXT"],
    ["referral_code", "TEXT"],
    ["last_login_at", "TEXT"],
    // Raised to log an account out on every device (see signOutEverywhere)
    ["session_version", "INTEGER NOT NULL DEFAULT 0"],
  ] as const) {
    if (!userCols.includes(name)) d.exec(`ALTER TABLE users ADD COLUMN ${name} ${type}`);
  }
  d.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google ON users(google_sub) WHERE google_sub IS NOT NULL;
    CREATE UNIQUE INDEX IF NOT EXISTS idx_users_refcode ON users(referral_code) WHERE referral_code IS NOT NULL;
    CREATE INDEX IF NOT EXISTS idx_users_phone ON users(phone);
  `);

  const couponCols = cols("coupons");
  const newCouponCols: [string, string][] = [
    // Personal coupons (referral rewards) belong to one customer
    ["user_id", "INTEGER REFERENCES users(id) ON DELETE CASCADE"],
    // Listed on the offers strip at checkout and in "My coupons"
    ["is_public", "INTEGER NOT NULL DEFAULT 1"],
    ["per_user_limit", "INTEGER"],
    ["first_order_only", "INTEGER NOT NULL DEFAULT 0"],
  ];
  for (const [name, type] of newCouponCols) {
    if (!couponCols.includes(name)) d.exec(`ALTER TABLE coupons ADD COLUMN ${name} ${type}`);
  }
  if (!couponCols.includes("first_order_only")) {
    // The built-in welcome coupon was always meant for first orders only
    d.prepare(
      "UPDATE coupons SET first_order_only = 1, per_user_limit = 1 WHERE code = 'WELCOME10' AND description LIKE '%first order%'"
    ).run();
  }
}

export const DEFAULT_SETTINGS: Record<string, string> = {
  store_name: "Anokha Alpahar",
  tagline: "Bihar ka asli swaad, seedha aapke ghar",
  announcement: "Free delivery on orders above ₹499 · Freshly made every morning",
  phone: "+91 98765 43210",
  whatsapp: "919876543210",
  email: "hello@anokhaalpahar.com",
  address: "Boring Road, Patna, Bihar 800001",
  hours: "Every day · 8:00 AM – 10:00 PM",
  delivery_fee: "40",
  free_delivery_above: "499",
  min_order: "99",
  delivery_eta: "45–60 min",
  store_open: "1",
  enable_cod: "1",
  enable_upi: "1",
  enable_pickup: "1",
  upi_id: "anokhaalpahar@upi",
  upi_name: "Anokha Alpahar",
  // Refer & earn
  referral_enabled: "1",
  referral_friend_reward: "50",
  referral_reward: "50",
  referral_min_order: "199",
  // Refunds & cancellations
  fssai_number: "",
  refund_window_hours: "48",
  refund_days: "3",
  customer_cancel: "1",
};

/** The password local development uses when ADMIN_PASSWORD isn't set. Never accepted on the live site. */
export const DEV_ADMIN_PASSWORD = "Admin@123";

/** Why a first-admin password isn't good enough for the live site, or null if it's fine. */
export function adminPasswordProblem(password: string | undefined, email = "") {
  if (!password) return "ADMIN_PASSWORD is not set";
  if (password.length < 10) return "ADMIN_PASSWORD must be at least 10 characters";
  if (password.toLowerCase() === DEV_ADMIN_PASSWORD.toLowerCase() || password.toLowerCase() === email.toLowerCase())
    return "ADMIN_PASSWORD is the example password";
  return null;
}

/** True when the store has no admin account yet (shown on the admin login page). */
export function hasAdmin() {
  return !!db().prepare("SELECT 1 FROM users WHERE role = 'admin' LIMIT 1").get();
}

function seed(d: Database.Database) {
  // Settings: insert any missing keys (keeps admin edits intact).
  const insSetting = d.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)");
  for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) insSetting.run(k, v);
  insSetting.run("auth_secret", crypto.randomBytes(48).toString("base64url"));

  // First admin account
  const admin = d.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").get();
  if (!admin) {
    const email = (process.env.ADMIN_EMAIL || "admin@anokhaalpahar.com").trim().toLowerCase();
    const problem = adminPasswordProblem(process.env.ADMIN_PASSWORD, email);
    if (process.env.NODE_ENV === "production" && problem) {
      // On the live site, never create an admin with a missing or well-known password. The shop still works;
      // the admin account is created on the next start once ADMIN_PASSWORD is set properly.
      console.warn(`[setup] No admin account created: ${problem}. Set ADMIN_EMAIL and ADMIN_PASSWORD, then restart.`);
    } else {
      d.prepare(
        "INSERT OR IGNORE INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'admin')"
      ).run("Admin", email, bcrypt.hashSync(process.env.ADMIN_PASSWORD || DEV_ADMIN_PASSWORD, 10));
    }
  }

  upgradeAssets(d);

  // Catalogue (only on a fresh database)
  const hasCategories = d.prepare("SELECT COUNT(*) AS n FROM categories").get() as { n: number };
  if (hasCategories.n > 0) return;

  const cats = [
    { name: "Litti Chokha", slug: "litti-chokha", description: "Sattu-stuffed, flame-roasted litti with smoky chokha" },
    { name: "Malpua", slug: "malpua", description: "Soft, syrup-soaked festive pancakes" },
    { name: "Thekua", slug: "thekua", description: "Crunchy jaggery & wheat traditional cookies" },
    { name: "Combos", slug: "combos", description: "The best of Bihar on one plate" },
  ];
  const insCat = d.prepare("INSERT INTO categories (name, slug, description, sort_order) VALUES (?, ?, ?, ?)");
  const catId: Record<string, number> = {};
  cats.forEach((c, i) => {
    catId[c.slug] = Number(insCat.run(c.name, c.slug, c.description, i).lastInsertRowid);
  });

  type SeedProduct = {
    name: string; slug: string; cat: string; short: string; desc: string; price: number; mrp?: number;
    unit: string; image: string; featured?: boolean; tags?: string; stock?: number | null;
  };
  const products: SeedProduct[] = [
    {
      name: "Classic Litti Chokha", slug: "classic-litti-chokha", cat: "litti-chokha",
      short: "2 litti with aloo-baingan chokha, chutney & pickle",
      desc: "Whole-wheat litti stuffed with spiced sattu, roasted over coal until crisp outside and soft inside. Served with smoky aloo-baingan chokha, green chutney, onion and achaar.",
      price: 99, mrp: 120, unit: "2 pcs + chokha", image: "/images/photos/classic-litti-sq1000.webp", featured: true, tags: "Bestseller",
    },
    {
      name: "Ghee Litti Chokha", slug: "ghee-litti-chokha", cat: "litti-chokha",
      short: "4 litti dipped in pure desi ghee with chokha",
      desc: "Our signature: four coal-roasted litti generously dunked in pure desi ghee, served with chokha, chutney and pickle. The real Bihari way.",
      price: 179, mrp: 210, unit: "4 pcs + chokha", image: "/images/photos/ghee-litti-sq1000.webp", featured: true, tags: "Bestseller,Chef's special",
    },
    {
      name: "Litti Chokha Family Pack", slug: "litti-chokha-family-pack", cat: "litti-chokha",
      short: "8 ghee litti, large chokha bowl, chutney & salad",
      desc: "Feeds 3–4. Eight ghee-dipped litti, a large bowl of mixed chokha, chutney, onion salad and pickle.",
      price: 329, mrp: 399, unit: "8 pcs + chokha", image: "/images/photos/litti-rustic-sq1000.webp", tags: "Serves 3-4",
    },
    {
      name: "Baingan Chokha Bowl", slug: "baingan-chokha-bowl", cat: "litti-chokha",
      short: "Fire-roasted brinjal, tomato, garlic & mustard oil",
      desc: "A generous bowl of fire-roasted baingan, tomato and potato mashed with garlic, green chilli, coriander and raw mustard oil.",
      price: 59, unit: "250 g", image: "/images/photos/chokha-sq1000.webp",
    },
    {
      name: "Classic Malpua", slug: "classic-malpua", cat: "malpua",
      short: "Soft fennel-scented malpua soaked in sugar syrup",
      desc: "Made from milk, flour and a hint of fennel, fried golden in ghee and soaked in cardamom sugar syrup. Topped with pistachio.",
      price: 79, mrp: 99, unit: "2 pcs", image: "/images/photos/malpua-plate-sq1000.webp", featured: true, tags: "Bestseller",
    },
    {
      name: "Rabri Malpua", slug: "rabri-malpua", cat: "malpua",
      short: "Warm malpua layered with thick saffron rabri",
      desc: "Two warm malpua topped with slow-cooked thick rabri, saffron, almonds and pistachio. Pure festive indulgence.",
      price: 149, mrp: 179, unit: "2 pcs + rabri", image: "/images/photos/malpua-rabri-sq1000.webp", featured: true, tags: "Chef's special",
    },
    {
      name: "Malpua Party Box", slug: "malpua-party-box", cat: "malpua",
      short: "10 malpua packed fresh for celebrations",
      desc: "Ten soft malpua packed in a festive box. Perfect for pujas, parties and family get-togethers.",
      price: 349, mrp: 399, unit: "10 pcs", image: "/images/photos/malpua-kadhai-sq1000.webp", tags: "Festive",
    },
    {
      name: "Gud Thekua", slug: "gud-thekua", cat: "thekua",
      short: "Traditional wheat & jaggery thekua, crunchy and fragrant",
      desc: "Hand-pressed on wooden moulds with whole wheat, jaggery, coconut and fennel, then fried in ghee. Stays fresh for 15 days.",
      price: 149, mrp: 180, unit: "250 g", image: "/images/photos/thekua-golden-sq1000.webp", featured: true, tags: "Bestseller,Long shelf life", stock: 50,
    },
    {
      name: "Chhath Special Thekua", slug: "chhath-special-thekua", cat: "thekua",
      short: "The Chhath prasad recipe, made the traditional way",
      desc: "Prepared exactly like Chhath prasad: wheat, gud, ghee, coconut and elaichi, pressed with traditional sanchas.",
      price: 279, mrp: 320, unit: "500 g", image: "/images/photos/thekua-chhath-sq1000.webp", tags: "Festive", stock: 40,
    },
    {
      name: "Dry Fruit Thekua", slug: "dry-fruit-thekua", cat: "thekua",
      short: "Loaded with cashew, almond & raisins",
      desc: "A rich twist on the classic. Our gud thekua loaded with chopped cashews, almonds, raisins and melon seeds.",
      price: 329, mrp: 380, unit: "500 g", image: "/images/photos/thekua-plate-sq1000.webp", tags: "Premium", stock: 30,
    },
    {
      name: "Bihari Feast Combo", slug: "bihari-feast-combo", cat: "combos",
      short: "Ghee litti chokha + 2 malpua + thekua pack",
      desc: "The complete experience: 4 ghee litti with chokha, 2 classic malpua and a 100 g pack of gud thekua.",
      price: 299, mrp: 360, unit: "Serves 2", image: "/images/photos/combo-sq1000.webp", featured: true, tags: "Best value",
    },
  ];
  const insProd = d.prepare(`
    INSERT INTO products (name, slug, category_id, short_description, description, price, mrp, unit, image, stock, is_featured, tags, sort_order)
    VALUES (@name, @slug, @category_id, @short, @desc, @price, @mrp, @unit, @image, @stock, @featured, @tags, @sort)
  `);
  products.forEach((p, i) =>
    insProd.run({
      name: p.name, slug: p.slug, category_id: catId[p.cat], short: p.short, desc: p.desc,
      price: p.price, mrp: p.mrp ?? null, unit: p.unit, image: p.image, stock: p.stock ?? null,
      featured: p.featured ? 1 : 0, tags: p.tags ?? null, sort: i,
    })
  );

  d.prepare(
    "INSERT INTO coupons (code, description, type, value, min_order, max_discount, per_user_limit, first_order_only) VALUES (?, ?, ?, ?, ?, ?, 1, 1)"
  ).run("WELCOME10", "10% off your first order (up to ₹100)", "percent", 10, 199, 100);
}

/** Built-in illustrations from v1 and the real photos that replaced them. */
const PHOTO_FOR_ILLUSTRATION: Record<string, string> = {
  "litti-chokha": "classic-litti",
  "ghee-litti": "ghee-litti",
  "litti-family": "litti-rustic",
  chokha: "chokha",
  malpua: "malpua-plate",
  "rabri-malpua": "malpua-rabri",
  "malpua-box": "malpua-kadhai",
  thekua: "thekua-golden",
  "thekua-chhath": "thekua-chhath",
  "thekua-dryfruit": "thekua-plate",
  combo: "combo",
};

/** One-time upgrade for databases made before the photo rebrand. Only built-in pictures change; uploads stay. */
function upgradeAssets(d: Database.Database) {
  const row = d.prepare("SELECT value FROM settings WHERE key = 'assets_version'").get() as { value: string } | undefined;
  if (Number(row?.value ?? 0) >= 2) return;
  const upd = d.prepare("UPDATE products SET image = ? WHERE image = ?");
  d.transaction(() => {
    for (const [from, to] of Object.entries(PHOTO_FOR_ILLUSTRATION)) {
      upd.run(`/images/photos/${to}-sq1000.webp`, `/images/products/${from}.svg`);
    }
    d.prepare("INSERT INTO settings (key, value) VALUES ('assets_version', '2') ON CONFLICT(key) DO UPDATE SET value = '2'").run();
  })();
}
