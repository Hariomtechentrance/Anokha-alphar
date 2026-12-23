import { adminRoute, fail, ok, readJson } from "@/lib/api";
import { checkPassword, clearFailures, createSession, hashPassword, recordFailure, signOutEverywhere, tooManyFailures } from "@/lib/auth";
import { db, DEV_ADMIN_PASSWORD } from "@/lib/db";

export const POST = adminRoute(async (req, _ctx, admin) => {
  const key = "admin-password:" + admin.id;
  if (tooManyFailures(key, 5)) return fail("Too many wrong passwords. Please wait 15 minutes.", 429);
  const body = await readJson(req);
  const current = String(body.current ?? "");
  const next = String(body.next ?? "");
  const email = String(body.email ?? "").trim().toLowerCase();
  if (!(await checkPassword(admin.id, current))) {
    recordFailure(key, 15 * 60_000);
    return fail("Current password is incorrect", 403);
  }
  clearFailures(key);
  if (next && next.length < 10) return fail("New password must be at least 10 characters");
  if (next && next.toLowerCase() === DEV_ADMIN_PASSWORD.toLowerCase()) return fail("Please pick a password other than the example one");
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("Enter a valid email");
  if (email && email !== admin.email.toLowerCase()) {
    if (db().prepare("SELECT 1 FROM users WHERE email = ? AND id != ?").get(email, admin.id)) return fail("That email is already in use", 409);
    db().prepare("UPDATE users SET email = ? WHERE id = ?").run(email, admin.id);
  }
  if (next) {
    db().prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(hashPassword(next), admin.id);
    // Anyone else logged in with the old password is logged out; this device stays logged in
    signOutEverywhere(admin.id);
    await createSession(admin);
  }
  return ok({ ok: true });
});
