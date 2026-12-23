import { cookies } from "next/headers";
import { clientIp, fail, ok, publicRoute, readJson } from "@/lib/api";
import { createSession, rateLimit } from "@/lib/auth";
import { normalizePhone } from "@/lib/format";
import { readSignupTicket } from "@/lib/google";
import { verifyOtp } from "@/lib/otp";
import { createCustomer, EMAIL_RE, findUserByEmail, findUserByGoogle, phoneTaken, PHONE_RE } from "@/lib/users";

/**
 * First-time sign-up: name, email and mobile number, with the number confirmed by an SMS code.
 * Coming from "Continue with Google", the email comes from Google (already verified) and the account is linked.
 */
export const POST = publicRoute(async (req) => {
  if (!rateLimit("register:" + clientIp(req), 8)) return fail("Too many attempts. Please wait a minute.", 429);
  const body = await readJson(req);
  const google = body.ticket ? await readSignupTicket(String(body.ticket)) : null;
  if (body.ticket && !google) return fail("Your Google sign-in timed out. Please tap Continue with Google again.", 400);

  const name = String(body.name ?? "").trim().replace(/\s+/g, " ").slice(0, 80);
  const email = (google?.email ?? String(body.email ?? "")).trim().toLowerCase().slice(0, 120);
  const phone = normalizePhone(String(body.phone ?? ""));
  if (name.length < 2) return fail("Please enter your name");
  if (!EMAIL_RE.test(email)) return fail("Please enter a valid email");
  if (!PHONE_RE.test(phone)) return fail("Please enter a valid 10-digit mobile number");
  if (findUserByEmail(email)) return fail("An account with this email already exists. Please log in.", 409);
  if (phoneTaken(phone)) return fail("This number already has an account. Please log in instead.", 409);
  if (google && findUserByGoogle(google.sub)) return fail("This Google account is already linked. Please log in.", 409);

  const check = verifyOtp(phone, "register", String(body.code ?? ""));
  if (!check.ok) return fail(check.error, 400);

  const jar = await cookies();
  const referralCode = String(body.ref ?? "").trim() || jar.get("aa_ref")?.value || null;
  const { id, welcome } = createCustomer({
    name,
    email,
    phone,
    googleSub: google?.sub ?? null,
    avatarUrl: google?.picture ?? null,
    referralCode,
  });
  jar.delete("aa_ref");
  await createSession({ id, role: "customer" });
  return ok({ user: { id, name, role: "customer" }, welcome });
});
