import { clientIp, fail, ok, publicRoute, readJson } from "@/lib/api";
import { clearFailures, createSession, rateLimit, recordFailure, tooManyFailures, verifyLogin } from "@/lib/auth";

const MAX_FAILURES = 10;
const LOCK_MS = 15 * 60_000;

export const POST = publicRoute(async (req) => {
  if (!rateLimit("login:" + clientIp(req))) return fail("Too many attempts. Please wait a minute.", 429);
  const body = await readJson(req);
  const email = String(body.email ?? "").trim().toLowerCase().slice(0, 120);
  const password = String(body.password ?? "").slice(0, 200);
  if (!email || !password) return fail("Enter your email and password");
  // Wrong passwords are counted per account as well as per address, so guessing from many addresses still gets stopped
  const key = "login-email:" + email;
  if (tooManyFailures(key, MAX_FAILURES)) return fail("Too many wrong passwords for this account. Please wait 15 minutes.", 429);
  const user = await verifyLogin(email, password);
  if (!user) {
    recordFailure(key, LOCK_MS);
    return fail("Incorrect email or password", 401);
  }
  if (body.admin && user.role !== "admin") return fail("This account does not have admin access", 403);
  clearFailures(key);
  await createSession(user);
  return ok({ user: { id: user.id, name: user.name, role: user.role } });
});
