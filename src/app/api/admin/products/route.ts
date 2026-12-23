import { adminRoute, fail, ok, readJson } from "@/lib/api";
import { createProduct, validateProductInput } from "@/lib/catalog";

export const POST = adminRoute(async (req) => {
  const { data, error } = validateProductInput(await readJson(req));
  if (!data) return fail(error!);
  return ok({ id: createProduct(data) });
});
