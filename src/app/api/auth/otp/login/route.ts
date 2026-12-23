import { clientIp, fail, ok, publicRoute, readJson } from "@/lib/api";
import { createSession, rateLimit } from "@/lib/auth";
import { normalizePhone } from "@/lib/format";
import { verifyOtp } from "@/lib/otp";
import { findCustomerByPhone, touchLogin } from "@/lib/users";

/** Log in with the code we texted. */
export const POST = publicRoute(async (req) => {
  if (!rateLimit("otp-login:" + clientIp(req), 15)) return fail("Too many attempts. Please wait a minute.", 429);
  const body = await readJson(req);
  const phone = normalizePhone(String(body.phone ?? ""));
  const user = findCustomerByPhone(phone);
  if (!user) return fail("No account uses this number yet", 404);
  const check = verifyOtp(phone, "login", String(body.code ?? ""));
  if (!check.ok) return fail(check.error, 400);
  await createSession(user);
  touchLogin(user.id);
  return ok({ user: { id: user.id, name: user.name, role: user.role } });
});
