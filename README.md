# Anokha Alpahar: online store

An online store for **Litti Chokha, Malpua and Thekua**, with a full admin panel.
Built with Next.js 16, React 19, Tailwind CSS 4 and SQLite. No external database is needed.

## Run it

```bash
npm install
npm run dev          # http://localhost:3000
```

For production:

```bash
cp .env.example .env.local   # then set AUTH_SECRET and a strong ADMIN_PASSWORD
npm run build
npm start
```

To check that everything works before you deploy (orders, admin, accepting, cancelling, refunds, logins, coupons…):

```bash
npm run build && npm run test:e2e   # about 250 checks; uses throwaway databases, never your data/ folder
```

The database (`data/store.db`) is created automatically on first start. It comes with the menu,
a `WELCOME10` coupon and the admin account.

| | URL | Login |
|---|---|---|
| Store | `/` | customers can order as guests or create an account (see "Customer login") |
| Admin panel | `/admin` | `admin@anokhaalpahar.com` / `Admin@123` on your own computer only. On the live site the admin is created from `ADMIN_PASSWORD` (see "Going live") |

## What's inside

**Store:** home page with a photo hero, brand film and packaging showcase, "Our story" page, menu with category filters and search, product pages, cart, coupons,
checkout (home delivery or pickup, cash on delivery or UPI), a UPI pay button and QR code,
live order tracking with notifications (see below), "send order on WhatsApp", and customer accounts (see "Customer login").
Privacy Policy (`/privacy`), Return & Refund Policy (`/refund-policy`) and Terms (`/terms`) are linked in the footer.

**Admin panel:**
- **Dashboard:** today's revenue and orders, a 14-day sales chart, orders by status, top sellers, low-stock alerts
- **Orders:** filter and search, one-click "Accept → Preparing → Out for delivery → Delivered",
  cancel (stock is returned), mark paid/refunded, internal notes, print invoice, WhatsApp or call the customer
- **New order:** enter phone, WhatsApp or walk-in orders (returning customers are filled in from their phone number)
- **New-order alert:** the panel beeps and shows a pop-up when a website order arrives
- **Products:** add/edit/delete, photo upload (drag & drop), price/MRP, stock, sold-out and featured switches
- **Refunds:** every refund request with its due date. Approve (full or part amount) or decline with a reason, pay with one tap
  in your UPI app, then mark it sent with the UTR number. The customer is notified at each step.
- **Categories, Customers**
- **Coupons:** for each coupon choose "Show in offers", "Once per customer" and "First order only". Refer & earn coupons are listed separately.
- **Settings:** store name, contact details, FSSAI number, delivery fee, free-delivery limit, minimum order, UPI ID,
  refer & earn amounts, refund window and refund days, turn ordering on or off, payment, pickup and customer-cancel switches,
  admin email and password

## Order tracking and notifications

What the customer sees after placing an order:

| Admin does | Customer is told |
|---|---|
| **Accept order** | "Order accepted. It will be prepared fresh and handed over to our delivery partner soon." |
| **Start preparing** | "Your food is being prepared. We'll hand it over to our delivery partner soon. Expected by 2:40 PM" |
| **Hand over**: rider name, phone and minutes to arrive | "Handed over to delivery partner. Raju Kumar has picked up your order and is on the way. Arriving by 2:25 PM" |
| **Mark delivered** | "Order delivered. Enjoy your meal!" |

- **Tracking page** (`/order/…`, linked after checkout and in the account page): arrival time, a kitchen-to-door progress
  bar, the delivery partner with a Call button, a timeline, and every update. It refreshes by itself every few seconds.
- **Phone/desktop notifications:** the customer taps "Turn on notifications" on the tracking page. Each step then arrives as a
  notification, even when the site is closed. Works in Chrome, Edge, Firefox and Samsung Internet (Android and computers).
  On iPhone it works only after the customer adds the site to the Home Screen (iOS 16.4+). The page explains this.
- **Logged-in customers** also get a bell in the header with all their updates, and a "track your order" bar at the bottom of every page.
- **Admin:** each order shows whether the customer has notifications on. A "Send this update on WhatsApp" button sends the same
  message with the tracking link, for customers who didn't turn notifications on.

Notifications need **https** on the live site (on `localhost` they work over http). The signing keys are created automatically and
saved in the database. To set your own, run `npx web-push generate-vapid-keys` and set `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY`.
Don't change them after launch, or customers will need to turn notifications on again.

The arrival time is an estimate from Admin → Settings → "Delivery time shown" and the minutes you enter at hand-over. There is no live
GPS map of the rider, because that needs a delivery-partner app on the rider's phone.

## Customer login

**Sign up (first time):** name, email and mobile number. A 6-digit code is sent to the mobile by SMS to confirm it.
Customers can also start with **"Sign up with Google"**: name and email are filled in from Google, and they confirm the mobile number.

**Log in afterwards:** **Continue with Google** (one tap), or **mobile number + OTP**. There are no passwords.
Earlier guest orders placed with the same mobile number are added to the new account automatically.

**My account** (`/account`):

| Tab | What's there |
|---|---|
| Overview | orders on the way, coupon and referral totals, recent orders |
| Orders | full order history with photos, "Track", "View details" and "Order again" (puts the same items back in the cart) |
| Coupons | add a code you were given, see every coupon you can use, "Use now" applies it to the cart |
| Refer & earn | personal code and link (`/r/CODE`), share on WhatsApp, list of friends who joined |
| Profile | change name and email, change mobile (with a new OTP), connect or disconnect Google, delete account |

**Refer & earn:** a friend who signs up with the code or link gets ₹50 off their first order. When that first order is delivered,
the person who invited them gets a ₹50 coupon. It only works for mobile numbers that have never ordered before, and each friend counts once.
Change the amounts, the minimum order (₹199), or turn it off in Admin → Settings.

**Cancel and refund (from the order page):**
- The customer can cancel for free until you accept the order (turn this off in Settings → "Customers can cancel").
- After delivery they have **48 hours** to tap "Request a refund": reason, amount, details and the UPI ID to send the money to.
- They're promised the money **within 3 days of asking**. The request shows up in Admin → Refunds with its due date.
- If you cancel an order that was already paid, a full refund is created automatically.

### Sending the OTP by SMS

Codes are sent through an SMS provider. Pick one and set its keys (see `.env.example`):

| `SMS_PROVIDER` | Keys | Notes |
|---|---|---|
| `msg91` (recommended for India) | `MSG91_AUTH_KEY`, `MSG91_TEMPLATE_ID` | Create an OTP template in MSG91 that contains `##OTP##` |
| `fast2sms` | `FAST2SMS_API_KEY` | Uses Fast2SMS's OTP route |
| `twilio` | `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM` | `TWILIO_FROM` can be a number or a Messaging Service SID (`MG…`) |
| `webhook` | `SMS_WEBHOOK_URL`, optional `SMS_WEBHOOK_SECRET` | We POST `{to, phone, code, message}` as JSON to your own sender |

SMS in India must use a sender ID and template registered on **DLT**. MSG91 and Fast2SMS help you do this from their dashboards,
and it can take a few days, so start early.

**Testing without SMS:** when no provider is set and the site runs locally (`npm run dev`), the code is shown on the screen
with a "Fill in" button. On a live server this only happens if you set `OTP_TEST_MODE=1`. **Never set that on the real site:**
anyone could log in to any number.

Limits: a code works for 10 minutes and for 5 tries. A new code can be sent every 30 seconds, at most 5 times an hour per number.

### Google sign-in

1. Go to [Google Cloud Console → APIs & Services → Credentials](https://console.cloud.google.com/apis/credentials).
2. Set up the OAuth consent screen (app name "Anokha Alpahar", your support email, logo).
3. **Create credentials → OAuth client ID → Web application.**
4. Under **Authorised JavaScript origins**, add your site, e.g. `https://anokhaalpahar.com` (and `http://localhost:3000` for testing).
   No redirect URI is needed.
5. Copy the client ID (`….apps.googleusercontent.com`) into `GOOGLE_CLIENT_ID` and restart the site.

Without `GOOGLE_CLIENT_ID` the Google buttons are hidden on the live site, and customers use mobile OTP.

If someone signs in with Google using an email that already has an account, we send a code to that account's mobile first,
so nobody can take over an account just by creating a Google account with the same email.

### Policies

The Privacy, Refund and Terms pages are written for a small food business in India (including the DPDP Act 2023), and use the
store name, address, phone, email and FSSAI number from Admin → Settings. They're a solid starting point, not legal advice.
Read them and, if you can, have a lawyer check them before launch. Edit them in `src/app/(shop)/privacy`, `refund-policy` and `terms`.

## Brand assets

| What | Where |
|---|---|
| Logo (horizontal, stacked, emblem; SVG + PNG; light versions for dark backgrounds) | `public/brand/` |
| Social share image (1200×630) | `public/brand/og.jpg` |
| Packaging designs (gift box, meal box, malpua box, pouch, carry bag, group scene) | `public/images/packaging/` |
| Brand film (20 s, 720p MP4) and its poster | `public/video/` |
| Food photos (2 sizes each, plus square crops) | `public/images/photos/` |

The food photos are real photos by Wikimedia Commons photographers, used under Creative Commons licences.
They are credited on `/credits` (data in `src/lib/photo-credits.ts`). Keep that page linked while you use them.
When you have photos of your own food, upload them in Admin → Products and remove the matching credit.

## Going live

The admin dashboard shows a **"Before you go live"** list until everything below is done.

1. In Admin → Settings: set your real **phone, WhatsApp number, address, email and UPI ID**, and **change the admin password**.
2. Set these environment variables on the server (see `.env.example`):
   - `SITE_URL`: your web address, e.g. `https://anokhaalpahar.com`
   - `AUTH_SECRET`: a long random string (`openssl rand -base64 32`)
   - `ADMIN_EMAIL` / `ADMIN_PASSWORD`: used once, to create the first admin on a new database. The password must be
     at least 10 characters and not the example one, or **no admin account is created** (the shop still works, and
     the admin login page tells you what to fix). Set it and restart.
   - `CLIENT_IP_HEADER` / `TRUSTED_PROXIES`: tell the app which address is the visitor's, for the login and order limits.
     On Render, `render.yaml` sets `CLIENT_IP_HEADER=true-client-ip`. With Cloudflare in front of your own server use
     `cf-connecting-ip`. Behind one Nginx/Caddy or on Railway, leave both out. If every visitor looks the same, the
     admin dashboard warns you.
   - `SMS_PROVIDER` and its keys, so customers can sign up and log in with OTP (see "Customer login")
   - `GOOGLE_CLIENT_ID` (optional), for "Continue with Google"
   - In Admin → Settings, add your **FSSAI licence number** (shown in the footer and policies)
3. Serve it over **https** (logins and notifications only work over https in production).
4. Back up the data folder (`data/`, or `/data` in Docker) regularly. It holds the database and uploaded photos.
   Keep backups private: they contain your customers' names, phone numbers and addresses.

## Security

What the app already does, so you don't have to:

- **Secrets stay on the server.** SMS keys, `AUTH_SECRET` and the notification signing key are never sent to the
  browser. `.env*` files and the `data/` folder are excluded from git and from the Docker image.
- **Admin pages and APIs** check the admin login on every request. Changing the admin password logs out every other
  device.
- **Logins:** session cookies are `HttpOnly` and `SameSite=Lax`, and `Secure` over https. OTP codes are stored only as
  hashes, work once, for 10 minutes, with 5 tries. Admin passwords are hashed with bcrypt.
- **Limits** on logins, OTP codes (per number, per address, and 300 an hour for the whole store, `OTP_MAX_PER_HOUR`),
  orders and tracking, so nobody can guess passwords, flood the kitchen with fake orders or run up your SMS bill.
- **Customers' data:** someone else's order can't be opened without its private link, and refunds can only be asked
  for by the account that ordered (or, for guest orders, someone who knows the order's mobile number).
- **Browser protections:** Content-Security-Policy, HSTS, no framing by other sites, no caching of personal pages, and
  cross-site form posts are refused.

What you need to do:

- Use https, a long random `AUTH_SECRET`, and a strong admin password. Never set `OTP_TEST_MODE` or `INSECURE_COOKIES`
  on the live site (the admin dashboard warns you if they are on).
- Never commit or share your `.env` / `.env.production` file. If a key leaks, create a new one at the provider.
- Keep the server updated, and run `npm audit` from time to time.

**Where to host:** SQLite needs a disk that is kept between deploys, so use a VPS or a host with a persistent
volume (Railway, Render with a disk, Fly.io, DigitalOcean, Hostinger VPS, etc.). Serverless hosts like
Vercel or Netlify will lose your orders.

### Option A: Render (set up by `render.yaml`)

1. Push this repository to GitHub.
2. In Render, choose **New → Blueprint** and pick the repository. Render reads `render.yaml` and creates one web
   service (Node runtime, Singapore region) with a 1 GB disk at `/var/data` for the database and uploaded photos.
3. Fill in what it asks for:
   - `SITE_URL`: `https://<service-name>.onrender.com` for now. Change it when your own domain is connected.
   - `ADMIN_EMAIL` and `ADMIN_PASSWORD`: your admin login. The password needs 10+ characters.
4. Click **Apply** and wait until the service shows **Live**. Open `/admin`, log in, and work through
   "Before you go live" on the dashboard.
5. When your SMS account is ready, add `SMS_PROVIDER` and its keys under the service's **Environment**. Render redeploys.

Good to know:
- A disk needs a paid instance. The Blueprint uses Render's smallest paid one. Keep it at **one** instance.
- Every push to `main` deploys again. Each deploy has a few seconds of downtime: with a disk, Render stops the old
  instance before it starts the new one.
- Render takes a snapshot of the disk every day and keeps it for 7 days.
- Use the Blueprint on Render, not the Dockerfile. The Docker image runs as a normal user, and Render's disks may not
  let it write. Also don't set `NODE_ENV` yourself: the build needs the dev packages that `npm ci` would then skip.
- Your own domain: in the service, **Settings → Custom Domains**. Render adds https by itself. Then update `SITE_URL`
  (and the Google sign-in origins, if you use it).

### Option B: Docker (any VPS, Railway, Fly.io)

```bash
cp .env.example .env.production     # fill in SITE_URL, AUTH_SECRET, ADMIN_PASSWORD
docker compose up -d --build        # runs on port 3000, data kept in the "anokha-data" volume
```

On Railway, deploy from the repo (it detects the `Dockerfile`), add a volume mounted at `/data`,
and add the environment variables. The health check is `/api/health`. The image runs as the `node` user: if the logs
say "Can't open the database", the volume isn't writable by that user (see your host's docs on volume permissions).

### Option C: plain Node.js on a VPS

```bash
npm ci
npm run build
SITE_URL=https://your-domain AUTH_SECRET=... npm start      # port 3000 (set PORT to change)
```

Keep it running with `pm2 start npm --name anokha -- start` and put Nginx or Caddy in front for https.
Node.js 20.9 or newer is required.

## Project layout

```
src/app/(shop)/      storefront pages
src/app/admin/       admin panel pages
src/app/api/         JSON API (public + /api/admin/*)
src/lib/             database, auth, orders, products, coupons, settings
src/components/      UI (shop/, admin/, ui/)
public/brand/        logo files and share image
public/images/       food photos, packaging renders, old illustrations
public/video/        brand film
data/                SQLite database + uploaded photos (created at runtime, not in git)
```
