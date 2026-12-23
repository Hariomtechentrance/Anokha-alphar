import { adminRoute, fail, ok, readJson } from "@/lib/api";
import { deleteProduct, getProductById, patchProductFlags, updateProduct, validateProductInput } from "@/lib/catalog";

type Ctx = { params: Promise<{ id: string }> };

export const PUT = adminRoute<Ctx>(async (req, { params }) => {
  const id = Number((await params).id);
  if (!getProductById(id)) return fail("Product not found", 404);
  const { data, error } = validateProductInput(await readJson(req));
  if (!data) return fail(error!);
  updateProduct(id, data);
  return ok({ id });
});

export const PATCH = adminRoute<Ctx>(async (req, { params }) => {
  const id = Number((await params).id);
  const body = await readJson(req);
  patchProductFlags(id, {
    is_available: typeof body.is_available === "boolean" ? body.is_available : undefined,
    is_featured: typeof body.is_featured === "boolean" ? body.is_featured : undefined,
  });
  return ok({ id });
});

export const DELETE = adminRoute<Ctx>(async (_req, { params }) => {
  const id = Number((await params).id);
  if (!deleteProduct(id)) return fail("Product not found", 404);
  return ok({ ok: true });
});
