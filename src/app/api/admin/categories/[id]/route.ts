import { adminRoute, fail, ok, readJson } from "@/lib/api";
import { deleteCategory, updateCategory } from "@/lib/catalog";

type Ctx = { params: Promise<{ id: string }> };

export const PUT = adminRoute<Ctx>(async (req, { params }) => {
  const id = Number((await params).id);
  const body = await readJson(req);
  const name = String(body.name ?? "").trim().slice(0, 60);
  if (!name) return fail("Category name is required");
  const description = body.description ? String(body.description).trim().slice(0, 200) : null;
  updateCategory(id, name, description, Number(body.sort_order) || 0);
  return ok({ id });
});

export const DELETE = adminRoute<Ctx>(async (_req, { params }) => {
  if (!deleteCategory(Number((await params).id))) return fail("Category not found", 404);
  return ok({ ok: true });
});
