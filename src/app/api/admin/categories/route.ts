import { adminRoute, fail, ok, readJson } from "@/lib/api";
import { createCategory } from "@/lib/catalog";

export const POST = adminRoute(async (req) => {
  const body = await readJson(req);
  const name = String(body.name ?? "").trim().slice(0, 60);
  if (!name) return fail("Category name is required");
  const description = body.description ? String(body.description).trim().slice(0, 200) : null;
  return ok({ id: createCategory(name, description, Number(body.sort_order) || 0) });
});
