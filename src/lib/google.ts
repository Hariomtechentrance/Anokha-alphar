import "server-only";
import { createRemoteJWKSet, jwtVerify, SignJWT } from "jose";
import { getAuthSecret } from "./settings";

// "Continue with Google" uses Google Identity Services: the browser gets a signed ID token from Google,
// and we check its signature, audience (our client ID) and that the email is verified.

export function googleClientId() {
  return process.env.GOOGLE_CLIENT_ID?.trim() || null;
}

// GOOGLE_CERTS_URL only exists so automated tests can use their own signing keys
const certsUrl = process.env.GOOGLE_CERTS_URL || "https://www.googleapis.com/oauth2/v3/certs";
let jwks: ReturnType<typeof createRemoteJWKSet> | null = null;

export type GoogleProfile = { sub: string; email: string; name: string; picture: string | null };

export async function verifyGoogleCredential(credential: string): Promise<GoogleProfile | null> {
  const clientId = googleClientId();
  if (!clientId || !credential) return null;
  jwks ??= createRemoteJWKSet(new URL(certsUrl));
  try {
    const { payload } = await jwtVerify(credential, jwks, {
      issuer: ["https://accounts.google.com", "accounts.google.com"],
      audience: clientId,
    });
    const email = typeof payload.email === "string" ? payload.email.toLowerCase() : "";
    if (!payload.sub || !email || payload.email_verified !== true) return null;
    return {
      sub: payload.sub,
      email,
      name: typeof payload.name === "string" && payload.name.trim() ? payload.name.trim().slice(0, 80) : email.split("@")[0],
      picture: typeof payload.picture === "string" && payload.picture.startsWith("https://") ? payload.picture : null,
    };
  } catch (e) {
    console.warn("[google] sign-in token rejected:", (e as Error).message);
    return null;
  }
}

/** A short-lived pass that carries a verified Google profile to the sign-up form (they still add a mobile number). */
export async function signupTicket(p: GoogleProfile) {
  return new SignJWT({ typ: "google-signup", email: p.email, name: p.name, picture: p.picture })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(p.sub)
    .setIssuedAt()
    .setExpirationTime("20m")
    .sign(getAuthSecret());
}

/**
 * Linking Google to an account that already exists (same email). Our emails aren't verified, so the first link is
 * confirmed with a code sent to the account's mobile number; after that Google logs in with one tap.
 */
export async function linkTicket(userId: number, p: GoogleProfile) {
  return new SignJWT({ typ: "google-link", account: userId, picture: p.picture })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(p.sub)
    .setIssuedAt()
    .setExpirationTime("15m")
    .sign(getAuthSecret());
}

export async function readLinkTicket(ticket: string): Promise<{ uid: number; sub: string; picture: string | null } | null> {
  try {
    const { payload } = await jwtVerify(ticket, getAuthSecret());
    if (payload.typ !== "google-link" || !payload.sub || typeof payload.account !== "number") return null;
    return { uid: payload.account, sub: payload.sub, picture: typeof payload.picture === "string" ? payload.picture : null };
  } catch {
    return null;
  }
}

export async function readSignupTicket(ticket: string): Promise<GoogleProfile | null> {
  try {
    const { payload } = await jwtVerify(ticket, getAuthSecret());
    if (payload.typ !== "google-signup" || !payload.sub || typeof payload.email !== "string") return null;
    return {
      sub: payload.sub,
      email: payload.email,
      name: String(payload.name ?? ""),
      picture: typeof payload.picture === "string" ? payload.picture : null,
    };
  } catch {
    return null;
  }
}
