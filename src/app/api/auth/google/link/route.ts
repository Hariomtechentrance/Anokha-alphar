import { clientIp, fail, ok, publicRoute, readJson } from "@/lib/api";
import { createSession, rateLimit } from "@/lib/auth";
import { readLinkTicket } from "@/lib/google";
import { verifyOtp } from "@/lib/otp";
import { getUser, linkGoogle, touchLogin } from "@/lib/users";

/** Second step of linking Google to an existing account: the code we texted to the account's number. */
export const POST = publicRoute(async (req) => {
  if (!rateLimit("google-link:" + clientIp(req), 15)) return fail("Too many attempts. Please wait a minute.", 429);
  const body = await readJson(req);
  const t = await readLinkTicket(String(body.ticket ?? ""));
  if (!t) return fail("This step timed out. Please tap Continue with Google again.", 400);
  const user = getUser(t.uid);
  if (!user || user.role !== "customer" || !user.phone) return fail("Account not found", 404);
  const check = verifyOtp(user.phone, "login", String(body.code ?? ""));
  if (!check.ok) return fail(check.error, 400);
  linkGoogle(user.id, t.sub, t.picture);
  await createSession(user);
  touchLogin(user.id);
  return ok({ user: { id: user.id, name: user.name, role: user.role } });
});
