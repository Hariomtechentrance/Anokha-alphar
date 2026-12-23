import { customerRoute, fail, ok, readJson } from "@/lib/api";
import { normalizePhone } from "@/lib/format";
import { verifyOtp } from "@/lib/otp";
import { phoneTaken, PHONE_RE, setPhone } from "@/lib/users";

/** Change the mobile number on the account, confirmed with a code sent to the new number. */
export const POST = customerRoute(async (req, _ctx, user) => {
  const body = await readJson(req);
  const phone = normalizePhone(String(body.phone ?? ""));
  if (!PHONE_RE.test(phone)) return fail("Please enter a valid 10-digit mobile number");
  if (phoneTaken(phone, user.id)) return fail("This number is used by another account", 409);
  const check = verifyOtp(phone, "change_phone", String(body.code ?? ""));
  if (!check.ok) return fail(check.error);
  setPhone(user.id, phone);
  return ok({ ok: true });
});
