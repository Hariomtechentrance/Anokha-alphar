import "server-only";
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "./db";
import { getAuthSecret } from "./settings";
import type { Role, User } from "./types";

const COOKIE = "aa_session";
const MAX_AGE = 60 * 60 * 24 * 30; // 30 days

type SessionPayload = { uid: number; role: Role; sv: number };

function sessionVersion(userId: number) {
  const row = db().prepare("SELECT session_version FROM users WHERE id = ?").get(userId) as { session_version: number } | undefined;
  return row?.session_version ?? 0;
}

export async function createSession(user: { id: number; role: Role }) {
  // sv: bumped by signOutEverywhere(), which makes every older login cookie stop working
  const token = await new SignJWT({ typ: "session", uid: user.id, role: user.role, sv: sessionVersion(user.id) })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(getAuthSecret());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIES !== "1",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function destroySession() {
  (await cookies()).delete(COOKIE);
}

async function readSession(): Promise<SessionPayload | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getAuthSecret());
    // Other signed tickets (Google sign-up / link) use the same secret: never accept them as a login
    if (payload.typ !== undefined && payload.typ !== "session") return null;
    if (typeof payload.uid !== "number") return null;
    return { uid: payload.uid, role: payload.role as Role, sv: typeof payload.sv === "number" ? payload.sv : 0 };
  } catch {
    return null;
  }
}

/**
 * The logged-in user, freshly loaded from the database (so deleted users, role changes and "signed out everywhere"
 * apply at once). Cached for the length of one request, so the layout and the page share one lookup.
 */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const s = await readSession();
  if (!s) return null;
  const row = db()
    .prepare(
      "SELECT id, name, email, phone, role, created_at, phone_verified_at, google_sub, avatar_url, referral_code, session_version FROM users WHERE id = ?"
    )
    .get(s.uid) as (User & { session_version: number }) | undefined;
  if (!row || (row.session_version ?? 0) !== s.sv) return null;
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { session_version, ...user } = row;
  return user as User;
});

/** Logs this account out on every device (e.g. after a password change). Call createSession() after it to stay logged in here. */
export function signOutEverywhere(userId: number) {
  db().prepare("UPDATE users SET session_version = session_version + 1 WHERE id = ?").run(userId);
}

/** For customer pages: redirects to the login page (and back here afterwards) when logged out. */
export async function requireCustomerPage(next: string): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

/** For admin pages: redirects to the admin login when not an admin. */
export async function requireAdminPage(): Promise<User> {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") redirect("/admin/login");
  return user;
}

/** For admin API routes: returns the admin, or null (caller responds 401). */
export async function getAdmin(): Promise<User | null> {
  const user = await getCurrentUser();
  return user && user.role === "admin" ? user : null;
}

// Compared against when the email is unknown, so a wrong email takes as long as a wrong password
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 10);

export async function verifyLogin(email: string, password: string) {
  const row = db()
    .prepare("SELECT id, name, email, phone, role, created_at, password_hash FROM users WHERE email = ? COLLATE NOCASE")
    .get(email.trim()) as (User & { password_hash: string }) | undefined;
  // Customers who signed up with OTP / Google have no password
  const hash = row && row.password_hash.startsWith("$2") ? row.password_hash : DUMMY_HASH;
  const match = await bcrypt.compare(password, hash);
  if (!row || hash === DUMMY_HASH || !match) return null;
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { password_hash, ...user } = row;
  return user as User;
}

export function hashPassword(password: string) {
  return bcrypt.hashSync(password, 10);
}

export async function checkPassword(userId: number, password: string) {
  const row = db().prepare("SELECT password_hash FROM users WHERE id = ?").get(userId) as
    | { password_hash: string }
    | undefined;
  return !!row && row.password_hash.startsWith("$2") && (await bcrypt.compare(password, row.password_hash));
}

// --- Tiny in-memory rate limiter for login / register ---------------------------------
const attempts = new Map<string, { count: number; reset: number }>();
export function rateLimit(key: string, limit = 8, windowMs = 60_000) {
  const now = Date.now();
  // Forget finished windows now and then, so the map can't grow forever
  if (attempts.size > 5000) for (const [k, v] of attempts) if (v.reset < now) attempts.delete(k);
  const entry = attempts.get(key);
  if (!entry || entry.reset < now) {
    attempts.set(key, { count: 1, reset: now + windowMs });
    return true;
  }
  entry.count += 1;
  return entry.count <= limit;
}

// --- Failed-login counter: only wrong passwords count, so logging in normally never locks anyone out ---------
const failures = new Map<string, { count: number; reset: number }>();
export function tooManyFailures(key: string, limit: number) {
  const entry = failures.get(key);
  return !!entry && entry.reset > Date.now() && entry.count >= limit;
}
export function recordFailure(key: string, windowMs: number) {
  const now = Date.now();
  if (failures.size > 5000) for (const [k, v] of failures) if (v.reset < now) failures.delete(k);
  const entry = failures.get(key);
  if (!entry || entry.reset < now) failures.set(key, { count: 1, reset: now + windowMs });
  else entry.count += 1;
}
export function clearFailures(key: string) {
  failures.delete(key);
}
