import { customerRoute, fail, ok, readJson } from "@/lib/api";
import { verifyGoogleCredential } from "@/lib/google";
import { findUserByGoogle, linkGoogle } from "@/lib/users";

/** Connect Google from My account (you're already logged in, so no extra code is needed). */
export const POST = customerRoute(async (req, _ctx, user) => {
  const profile = await verifyGoogleCredential(String((await readJson(req)).credential ?? ""));
  if (!profile) return fail("Google sign-in didn't work. Please try again.", 401);
  const other = findUserByGoogle(profile.sub);
  if (other && other.id !== user.id) return fail("This Google account is linked to another account", 409);
  linkGoogle(user.id, profile.sub, profile.picture);
  return ok({ email: profile.email });
});

export const DELETE = customerRoute(async (_req, _ctx, user) => {
  if (!user.phone) return fail("Add a mobile number first, so you can still log in", 400);
  linkGoogle(user.id, null);
  return ok({ ok: true });
});
