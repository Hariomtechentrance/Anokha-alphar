import { customerRoute, fail, ok, readJson } from "@/lib/api";
import { destroySession } from "@/lib/auth";
import { deleteCustomer, EMAIL_RE, findUserByEmail, updateProfile } from "@/lib/users";

export const PATCH = customerRoute(async (req, _ctx, user) => {
  const body = await readJson(req);
  const name = String(body.name ?? "").trim().replace(/\s+/g, " ").slice(0, 80);
  const email = String(body.email ?? "").trim().toLowerCase().slice(0, 120);
  if (name.length < 2) return fail("Please enter your name");
  if (!EMAIL_RE.test(email)) return fail("Please enter a valid email");
  const other = findUserByEmail(email);
  if (other && other.id !== user.id) return fail("Another account uses this email", 409);
  updateProfile(user.id, { name, email });
  return ok({ ok: true });
});

/** Delete my account (Privacy policy: right to erasure). */
export const DELETE = customerRoute(async (req, _ctx, user) => {
  if (user.role !== "customer") return fail("Admin accounts can't be deleted here", 403);
  if (String((await readJson(req)).confirm ?? "").trim().toUpperCase() !== "DELETE") return fail('Type DELETE to confirm');
  deleteCustomer(user.id);
  await destroySession();
  return ok({ ok: true });
});
