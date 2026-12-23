import { NextResponse } from "next/server";

type Ctx = { params: Promise<{ code: string }> };

/** Referral links (/r/PRIYA7K2Q): remember the code for 30 days and open the sign-up page. */
export async function GET(req: Request, { params }: Ctx) {
  const code = (await params).code.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20);
  const res = NextResponse.redirect(new URL(`/register${code ? `?ref=${code}` : ""}`, req.url));
  if (code)
    res.cookies.set("aa_ref", code, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIES !== "1",
      path: "/",
      maxAge: 30 * 86400,
    });
  return res;
}
