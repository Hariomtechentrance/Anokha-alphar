import "server-only";
import { NextResponse } from "next/server";
import { getAdmin, getCurrentUser } from "./auth";
import type { User } from "./types";

export function ok<T>(data: T, init?: ResponseInit) {
  return NextResponse.json(data, init);
}

export function fail(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export async function readJson(req: Request): Promise<Record<string, unknown>> {
  try {
    const body = await req.json();
    return body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** Blocks cross-site form posts: the request must come from our own origin. */
function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return true; // same-origin fetches from older browsers / server tools
  let host: string;
  try {
    host = new URL(origin).host;
  } catch {
    return false;
  }
  // The address the visitor used: the Host header, or what the proxy in front says it was
  const allowed = [req.headers.get("host"), req.headers.get("x-forwarded-host")?.split(",")[0].trim()];
  if (process.env.SITE_URL) {
    try {
      allowed.push(new URL(process.env.SITE_URL).host);
    } catch {}
  }
  return allowed.includes(host);
}

type Handler<C> = (req: Request, ctx: C, admin: User) => Promise<Response>;

/** Wraps an admin-only route handler: checks the session and origin, and turns thrown errors into JSON. */
export function adminRoute<C>(handler: Handler<C>) {
  return async (req: Request, ctx: C) => {
    if (req.method !== "GET" && !sameOrigin(req)) return fail("Bad origin", 403);
    const admin = await getAdmin();
    if (!admin) return fail("Please log in as admin", 401);
    try {
      return await handler(req, ctx, admin);
    } catch (e) {
      return handleError(e);
    }
  };
}

/** Wraps a route for logged-in customers (their own account data). */
export function customerRoute<C>(handler: Handler<C>) {
  return async (req: Request, ctx: C) => {
    if (req.method !== "GET" && !sameOrigin(req)) return fail("Bad origin", 403);
    const user = await getCurrentUser();
    if (!user) return fail("Please log in first", 401);
    try {
      return await handler(req, ctx, user);
    } catch (e) {
      return handleError(e);
    }
  };
}

export function publicRoute<C>(handler: (req: Request, ctx: C) => Promise<Response>) {
  return async (req: Request, ctx: C) => {
    if (req.method !== "GET" && !sameOrigin(req)) return fail("Bad origin", 403);
    try {
      return await handler(req, ctx);
    } catch (e) {
      return handleError(e);
    }
  };
}

function handleError(e: unknown) {
  const err = e as { name?: string; message?: string; code?: string };
  if (err?.name === "OrderError") return fail(err.message ?? "Could not place order", 400);
  if (err?.code === "SQLITE_CONSTRAINT_UNIQUE") return fail("That already exists. Use a different name/code.", 409);
  console.error(e);
  return fail("Something went wrong. Please try again.", 500);
}

/**
 * The visitor's IP address, for rate limits.
 * Each proxy in front of the site (Nginx, Caddy, Render, Railway, Cloudflare...) adds the address it saw to the END of
 * X-Forwarded-For. Anything before that can be typed in by the visitor, so we count from the right:
 * TRUSTED_PROXIES is how many proxies you run in front of the app (default 1; e.g. 2 for Cloudflare in front of Render).
 */
export function clientIp(req: Request) {
  const hops = Math.max(1, Math.floor(Number(process.env.TRUSTED_PROXIES)) || 1);
  const chain = (req.headers.get("x-forwarded-for") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (chain.length) return chain[Math.max(0, chain.length - hops)].slice(0, 64);
  return req.headers.get("x-real-ip")?.trim().slice(0, 64) || "local";
}
