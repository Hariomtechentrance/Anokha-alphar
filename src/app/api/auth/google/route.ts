import { clientIp, fail, ok, publicRoute, readJson } from "@/lib/api";
import { createSession, rateLimit } from "@/lib/auth";
import { linkTicket, signupTicket, verifyGoogleCredential } from "@/lib/google";
import { sendOtp } from "@/lib/otp";
import { findUserByEmail, findUserByGoogle, touchLogin } from "@/lib/users";

const hidePhone = (p: string) => `•••••• ${p.slice(-4)}`;

/**
 * "Continue with Google".
 * - Google account already linked: logged in.
 * - An account with the same email exists: we text a code to that account's number once, to link Google safely.
 * - Someone new: a short-lived ticket takes them to sign-up, where they add their mobile number.
 */
export const POST = publicRoute(async (req) => {
  if (!rateLimit("google:" + clientIp(req), 15)) return fail("Too many attempts. Please wait a minute.", 429);
  const body = await readJson(req);
  const profile = await verifyGoogleCredential(String(body.credential ?? ""));
  if (!profile) return fail("Google sign-in didn't work. Please try again or use your mobile number.", 401);

  const linked = findUserByGoogle(profile.sub);
  if (linked) {
    if (linked.role !== "customer") return fail("Admins log in at /admin/login with their password.", 403);
    await createSession(linked);
    touchLogin(linked.id);
    return ok({ user: { id: linked.id, name: linked.name, role: linked.role } });
  }

  const byEmail = findUserByEmail(profile.email);
  if (byEmail) {
    if (byEmail.role !== "customer") return fail("Admins log in at /admin/login with their password.", 403);
    if (!byEmail.phone) return fail("Please log in with your mobile number, then connect Google from My account.", 409);
    const sent = await sendOtp(byEmail.phone, "login", clientIp(req));
    if (!sent.ok && sent.status !== 429) return fail(sent.error, sent.status);
    return ok({
      needsLink: true,
      ticket: await linkTicket(byEmail.id, profile),
      phoneHint: hidePhone(byEmail.phone),
      testCode: sent.ok ? sent.testCode : undefined,
      resendIn: sent.ok ? sent.resendIn : sent.resendIn,
    });
  }

  return ok({ needsSignup: true, ticket: await signupTicket(profile), name: profile.name, email: profile.email });
});
