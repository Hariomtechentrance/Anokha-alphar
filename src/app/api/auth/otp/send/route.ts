import { clientIp, fail, ok, publicRoute, readJson } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { normalizePhone } from "@/lib/format";
import { sendOtp, type OtpPurpose } from "@/lib/otp";
import { findCustomerByPhone, phoneTaken, PHONE_RE } from "@/lib/users";

/** Sends a 6-digit code by SMS: to log in, to sign up, or to change the number on an account. */
export const POST = publicRoute(async (req) => {
  const body = await readJson(req);
  const phone = normalizePhone(String(body.phone ?? ""));
  const purpose = (["login", "register", "change_phone"].includes(String(body.purpose)) ? body.purpose : "login") as OtpPurpose;
  if (!PHONE_RE.test(phone)) return fail("Please enter a valid 10-digit mobile number");

  if (purpose === "login") {
    const user = findCustomerByPhone(phone);
    if (!user) return fail("No account uses this number yet. Create one in a few seconds.", 404);
  } else if (purpose === "register") {
    if (phoneTaken(phone)) return fail("This number already has an account. Please log in instead.", 409);
  } else {
    const me = await getCurrentUser();
    if (!me) return fail("Please log in first", 401);
    if (me.phone === phone) return fail("That's already your number");
    if (phoneTaken(phone, me.id)) return fail("This number is used by another account", 409);
  }

  const res = await sendOtp(phone, purpose, clientIp(req));
  if (!res.ok) return Response.json({ error: res.error, resendIn: res.resendIn }, { status: res.status });
  return ok({ sent: true, resendIn: res.resendIn, testCode: res.testCode });
});
