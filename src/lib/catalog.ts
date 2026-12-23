import "server-only";
import { db, nowISO } from "./db";
import { slugify } from "./format";
import type { Category, Product } from "./types";

const PRODUCT_SELECT = `
  SELECT p.*, c.name AS category_name, c.slug AS category_slug
  FROM products p LEFT JOIN categories c ON c.id = p.category_id
`;

export function listCategories(): Category[] {
  return db()
    .prepare(
      `SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id) AS product_count
       FROM categories c ORDER BY c.sort_order, c.name`
    )
    .all() as Category[];
}

export function listProducts(opts: { category?: string; q?: string; onlyAvailable?: boolean; featured?: boolean } = {}) {
  const where: string[] = [];
  const params: unknown[] = [];
  if (opts.category) {
    where.push("c.slug = ?");
    params.push(opts.category);
  }
  if (opts.q) {
    where.push("(p.name LIKE ? OR p.short_description LIKE ? OR p.tags LIKE ?)");
    const like = `%${opts.q}%`;
    params.push(like, like, like);
  }
  if (opts.onlyAvailable) where.push("p.is_available = 1");
  if (opts.featured) where.push("p.is_featured = 1");
  const sql = `${PRODUCT_SELECT} ${where.length ? "WHERE " + where.join(" AND ") : ""}
    ORDER BY c.sort_order, p.sort_order, p.name`;
  return db().prepare(sql).all(...params) as Product[];
}

export function getProductBySlug(slug: string) {
  return db().prepare(`${PRODUCT_SELECT} WHERE p.slug = ?`).get(slug) as Product | undefined;
}

export function getProductById(id: number) {
  return db().prepare(`${PRODUCT_SELECT} WHERE p.id = ?`).get(id) as Product | undefined;
}

export function relatedProducts(product: Product, limit = 4) {
  return db()
    .prepare(
      `${PRODUCT_SELECT} WHERE p.id != ? AND p.is_available = 1
       ORDER BY (p.category_id = ?) DESC, p.is_featured DESC, p.sort_order LIMIT ?`
    )
    .all(product.id, product.category_id ?? -1, limit) as Product[];
}

export { isInStock } from "./format";

// --- Mutations (admin) ---------------------------------------------------------------

export type ProductInput = {
  name: string;
  slug?: string;
  category_id: number | null;
  short_description?: string | null;
  description?: string | null;
  price: number;
  mrp?: number | null;
  unit?: string | null;
  image?: string | null;
  stock?: number | null;
  is_available?: boolean;
  is_featured?: boolean;
  is_veg?: boolean;
  tags?: string | null;
  sort_order?: number;
};

function uniqueSlug(table: "products" | "categories", base: string, excludeId?: number) {
  const root = slugify(base) || "item";
  let slug = root;
  let i = 2;
  while (
    db()
      .prepare(`SELECT 1 FROM ${table} WHERE slug = ? AND id != ?`)
      .get(slug, excludeId ?? -1)
  ) {
    slug = `${root}-${i++}`;
  }
  return slug;
}

export function validateProductInput(body: Record<string, unknown>): { data?: ProductInput; error?: string } {
  const name = String(body.name ?? "").trim();
  if (!name) return { error: "Product name is required" };
  const price = Number(body.price);
  if (!Number.isFinite(price) || price < 0) return { error: "Enter a valid price" };
  const mrp = body.mrp === "" || body.mrp == null ? null : Number(body.mrp);
  if (mrp !== null && (!Number.isFinite(mrp) || mrp < 0)) return { error: "Enter a valid MRP" };
  const stock = body.stock === "" || body.stock == null ? null : Number(body.stock);
  if (stock !== null && (!Number.isInteger(stock) || stock < 0)) return { error: "Stock must be a whole number" };
  const categoryId = body.category_id === "" || body.category_id == null ? null : Number(body.category_id);
  const str = (v: unknown, max = 2000) => (v == null || String(v).trim() === "" ? null : String(v).trim().slice(0, max));
  return {
    data: {
      name: name.slice(0, 120),
      slug: str(body.slug, 140) ?? undefined,
      category_id: categoryId,
      short_description: str(body.short_description, 200),
      description: str(body.description),
      price: Math.round(price),
      mrp: mrp === null ? null : Math.round(mrp),
      unit: str(body.unit, 60),
      image: str(body.image, 500),
      stock,
      is_available: body.is_available !== false,
      is_featured: !!body.is_featured,
      is_veg: body.is_veg !== false,
      tags: str(body.tags, 200),
      sort_order: Number(body.sort_order) || 0,
    },
  };
}

export function createProduct(input: ProductInput) {
  const slug = uniqueSlug("products", input.slug || input.name);
  const info = db()
    .prepare(
      `INSERT INTO products (name, slug, category_id, short_description, description, price, mrp, unit, image, stock,
        is_available, is_featured, is_veg, tags, sort_order)
       VALUES (@name, @slug, @category_id, @short_description, @description, @price, @mrp, @unit, @image, @stock,
        @is_available, @is_featured, @is_veg, @tags, @sort_order)`
    )
    .run(toRow({ ...input, slug }));
  return Number(info.lastInsertRowid);
}

export function updateProduct(id: number, input: ProductInput) {
  const slug = uniqueSlug("products", input.slug || input.name, id);
  db()
    .prepare(
      `UPDATE products SET name=@name, slug=@slug, category_id=@category_id, short_description=@short_description,
        description=@description, price=@price, mrp=@mrp, unit=@unit, image=@image, stock=@stock,
        is_available=@is_available, is_featured=@is_featured, is_veg=@is_veg, tags=@tags, sort_order=@sort_order,
        updated_at=@updated_at
       WHERE id=@id`
    )
    .run({ ...toRow({ ...input, slug }), id, updated_at: nowISO() });
}

export function patchProductFlags(id: number, flags: { is_available?: boolean; is_featured?: boolean }) {
  if (flags.is_available !== undefined)
    db().prepare("UPDATE products SET is_available = ?, updated_at = ? WHERE id = ?").run(flags.is_available ? 1 : 0, nowISO(), id);
  if (flags.is_featured !== undefined)
    db().prepare("UPDATE products SET is_featured = ?, updated_at = ? WHERE id = ?").run(flags.is_featured ? 1 : 0, nowISO(), id);
}

export function deleteProduct(id: number) {
  return db().prepare("DELETE FROM products WHERE id = ?").run(id).changes > 0;
}

function toRow(p: ProductInput & { slug: string }) {
  return {
    name: p.name,
    slug: p.slug,
    category_id: p.category_id,
    short_description: p.short_description ?? null,
    description: p.description ?? null,
    price: p.price,
    mrp: p.mrp ?? null,
    unit: p.unit ?? null,
    image: p.image ?? null,
    stock: p.stock ?? null,
    is_available: p.is_available === false ? 0 : 1,
    is_featured: p.is_featured ? 1 : 0,
    is_veg: p.is_veg === false ? 0 : 1,
    tags: p.tags ?? null,
    sort_order: p.sort_order ?? 0,
  };
}

export function createCategory(name: string, description: string | null, sortOrder = 0) {
  const slug = uniqueSlug("categories", name);
  return Number(
    db()
      .prepare("INSERT INTO categories (name, slug, description, sort_order) VALUES (?, ?, ?, ?)")
      .run(name, slug, description, sortOrder).lastInsertRowid
  );
}

export function updateCategory(id: number, name: string, description: string | null, sortOrder = 0) {
  const slug = uniqueSlug("categories", name, id);
  db()
    .prepare("UPDATE categories SET name = ?, slug = ?, description = ?, sort_order = ? WHERE id = ?")
    .run(name, slug, description, sortOrder, id);
}

export function deleteCategory(id: number) {
  return db().prepare("DELETE FROM categories WHERE id = ?").run(id).changes > 0;
}
