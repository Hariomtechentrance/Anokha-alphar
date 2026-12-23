import "server-only";

// Sends login codes by SMS. Pick a provider with SMS_PROVIDER and fill in its keys (see .env.example).
// Indian SMS needs a DLT-registered sender and template; MSG91 and Fast2SMS handle that from their dashboards.

export type SmsProvider = "msg91" | "fast2sms" | "twilio" | "webhook";

const env = (k: string) => process.env[k]?.trim() || "";

/** The configured provider, or null when SMS isn't set up (or its keys are missing). */
export function smsProvider(): SmsProvider | null {
  switch (env("SMS_PROVIDER").toLowerCase()) {
    case "msg91":
      return env("MSG91_AUTH_KEY") && env("MSG91_TEMPLATE_ID") ? "msg91" : null;
    case "fast2sms":
      return env("FAST2SMS_API_KEY") ? "fast2sms" : null;
    case "twilio":
      return env("TWILIO_ACCOUNT_SID") && env("TWILIO_AUTH_TOKEN") && env("TWILIO_FROM") ? "twilio" : null;
    case "webhook":
      return env("SMS_WEBHOOK_URL") ? "webhook" : null;
    default:
      return null;
  }
}

/** Sends a one-time code to a 10-digit Indian mobile number. Throws if the provider refuses it. */
export async function sendOtpSms(phone: string, code: string, message: string) {
  const provider = smsProvider();
  const signal = AbortSignal.timeout(10_000);
  if (provider === "msg91") {
    // SendOTP v5: the template (set up in MSG91) contains ##OTP##, which MSG91 replaces with our code
    const url = new URL("https://control.msg91.com/api/v5/otp");
    url.searchParams.set("template_id", env("MSG91_TEMPLATE_ID"));
    url.searchParams.set("mobile", `91${phone}`);
    url.searchParams.set("otp", code);
    url.searchParams.set("otp_expiry", "10");
    const res = await fetch(url, {
      method: "POST",
      headers: { authkey: env("MSG91_AUTH_KEY"), "Content-Type": "application/json" },
      body: "{}",
      signal,
    });
    const data = (await res.json().catch(() => null)) as { type?: string; message?: string } | null;
    if (!res.ok || data?.type !== "success") throw new Error(`MSG91: ${data?.message ?? res.status}`);
    return;
  }
  if (provider === "fast2sms") {
    // OTP route: Fast2SMS sends its approved template "Your OTP: <code>"
    const res = await fetch("https://www.fast2sms.com/dev/bulkV2", {
      method: "POST",
      headers: { authorization: env("FAST2SMS_API_KEY"), "Content-Type": "application/json" },
      body: JSON.stringify({ route: "otp", variables_values: code, numbers: phone }),
      signal,
    });
    const data = (await res.json().catch(() => null)) as { return?: boolean; message?: unknown } | null;
    if (!res.ok || data?.return !== true) throw new Error(`Fast2SMS: ${JSON.stringify(data?.message ?? res.status)}`);
    return;
  }
  if (provider === "twilio") {
    const sid = env("TWILIO_ACCOUNT_SID");
    const from = env("TWILIO_FROM");
    const form = new URLSearchParams({ To: `+91${phone}`, Body: message });
    form.set(from.startsWith("MG") ? "MessagingServiceSid" : "From", from);
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: "POST",
      headers: {
        Authorization: "Basic " + Buffer.from(`${sid}:${env("TWILIO_AUTH_TOKEN")}`).toString("base64"),
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: form,
      signal,
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => null)) as { message?: string } | null;
      throw new Error(`Twilio: ${data?.message ?? res.status}`);
    }
    return;
  }
  if (provider === "webhook") {
    // Your own sender (e.g. a WhatsApp/SMS service): we POST the number, code and message as JSON
    const secret = env("SMS_WEBHOOK_SECRET");
    const res = await fetch(env("SMS_WEBHOOK_URL"), {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(secret ? { Authorization: `Bearer ${secret}` } : {}) },
      body: JSON.stringify({ to: `+91${phone}`, phone, code, message }),
      signal,
    });
    if (!res.ok) throw new Error(`SMS webhook: ${res.status}`);
    return;
  }
  throw new Error("SMS is not set up");
}
