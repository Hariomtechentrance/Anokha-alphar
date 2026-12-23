import { after } from "next/server";
import { adminRoute, fail, ok, readJson } from "@/lib/api";
import { notifyRefund } from "@/lib/notify";
import { decideRefund } from "@/lib/refunds";

type Ctx = { params: Promise<{ id: string }> };

/** Approve, decline, or mark a refund as sent. The customer is notified each time. */
export const PATCH = adminRoute<Ctx>(async (req, { params }) => {
  const id = Number((await params).id);
  const body = await readJson(req);
  const action = String(body.action);
  if (action !== "approve" && action !== "reject" && action !== "refunded") return fail("Unknown action");
  const r = decideRefund(id, action, {
    amount: body.amount === undefined ? undefined : Number(body.amount),
    note: body.note ? String(body.note) : null,
    ref: body.ref ? String(body.ref) : null,
    refundTo: body.refund_to ? String(body.refund_to) : null,
  });
  after(notifyRefund(r.id));
  return ok({ status: r.status });
});
