"use client";

import { ImagePlus, Loader2, Save, UploadCloud } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { api } from "@/components/ui/api-client";
import { ProductImage, VegMark } from "@/components/ui/bits";
import { useToast } from "@/components/ui/Toast";
import { discountPercent, inr, slugify } from "@/lib/format";
import type { Category, Product } from "@/lib/types";
import { Toggle } from "./ProductRowControls";
import { Panel } from "./ui";

const BUILT_IN_IMAGES = [
  "classic-litti",
  "ghee-litti",
  "litti-rustic",
  "litti-leaf",
  "litti-coal",
  "chokha",
  "malpua-plate",
  "malpua-rabri",
  "malpua-kadhai",
  "malpua-mawa",
  "malpua-almond",
  "malpua-syrup",
  "thekua-golden",
  "thekua-chhath",
  "thekua-plate",
  "thekua-pattern",
  "combo",
].map((n) => `/images/photos/${n}-sq1000.webp`);

export function ProductForm({ product, categories }: { product?: Product; categories: Category[] }) {
  const router = useRouter();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [slugTouched, setSlugTouched] = useState(!!product);
  const [f, setF] = useState({
    name: product?.name ?? "",
    slug: product?.slug ?? "",
    category_id: product?.category_id?.toString() ?? categories[0]?.id.toString() ?? "",
    short_description: product?.short_description ?? "",
    description: product?.description ?? "",
    price: product?.price?.toString() ?? "",
    mrp: product?.mrp?.toString() ?? "",
    unit: product?.unit ?? "",
    image: product?.image ?? "",
    stock: product?.stock?.toString() ?? "",
    tags: product?.tags ?? "",
    sort_order: product?.sort_order?.toString() ?? "0",
    is_available: product ? !!product.is_available : true,
    is_featured: product ? !!product.is_featured : false,
    is_veg: product ? !!product.is_veg : true,
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setF((s) => ({ ...s, [k]: e.target.value, ...(k === "name" && !slugTouched ? { slug: slugify(e.target.value) } : {}) }));

  async function upload(file: File) {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const { url } = await api<{ url: string }>("/api/admin/upload", { body: fd });
      setF((s) => ({ ...s, image: url }));
      toast("Image uploaded");
    } catch (err) {
      toast((err as Error).message, { kind: "error" });
    } finally {
      setUploading(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const body = { ...f };
      if (product) await api(`/api/admin/products/${product.id}`, { method: "PUT", body });
      else await api("/api/admin/products", { body });
      toast(product ? "Product saved" : "Product added");
      router.push("/admin/products");
      router.refresh();
    } catch (err) {
      toast((err as Error).message, { kind: "error" });
      setBusy(false);
    }
  }

  const price = Number(f.price) || 0;
  const off = discountPercent(price, Number(f.mrp) || null);

  return (
    <form onSubmit={submit} className="grid gap-6 xl:grid-cols-[1fr_340px]">
      <div className="space-y-6">
        <Panel title="Basic details">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block sm:col-span-2">
              <span className="label">Product name *</span>
              <input className="input" required value={f.name} onChange={set("name")} placeholder="e.g. Ghee Litti Chokha" />
            </label>
            <label className="block">
              <span className="label">Category</span>
              <select className="input" value={f.category_id} onChange={set("category_id")}>
                <option value="">No category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="label">Pack size / unit</span>
              <input className="input" value={f.unit} onChange={set("unit")} placeholder="2 pcs, 250 g, Serves 2…" />
            </label>
            <label className="block sm:col-span-2">
              <span className="label">Short description</span>
              <input className="input" maxLength={200} value={f.short_description} onChange={set("short_description")} placeholder="Shown on product cards" />
            </label>
            <label className="block sm:col-span-2">
              <span className="label">Full description</span>
              <textarea className="input min-h-28" value={f.description} onChange={set("description")} placeholder="Ingredients, taste, how it's made…" />
            </label>
            <label className="block sm:col-span-2">
              <span className="label">URL slug</span>
              <div className="flex items-center rounded-xl border border-line bg-sand/50 pl-3 text-sm text-ink-soft focus-within:border-brand-400">
                /product/
                <input
                  className="w-full bg-transparent py-2.5 pr-3 text-ink outline-none"
                  value={f.slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setF((s) => ({ ...s, slug: slugify(e.target.value) }));
                  }}
                />
              </div>
            </label>
          </div>
        </Panel>

        <Panel title="Pricing & stock">
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block">
              <span className="label">Selling price (₹) *</span>
              <input className="input" required type="number" min={0} value={f.price} onChange={set("price")} />
            </label>
            <label className="block">
              <span className="label">MRP (₹)</span>
              <input className="input" type="number" min={0} value={f.mrp} onChange={set("mrp")} placeholder="Optional" />
              {off > 0 && <span className="mt-1 block text-xs font-semibold text-leaf-600">Shows {off}% OFF</span>}
            </label>
            <label className="block">
              <span className="label">Stock</span>
              <input className="input" type="number" min={0} value={f.stock} onChange={set("stock")} placeholder="Unlimited" />
              <span className="mt-1 block text-xs text-ink-soft">Leave empty for made-to-order items</span>
            </label>
            <label className="block sm:col-span-2">
              <span className="label">Tags</span>
              <input className="input" value={f.tags} onChange={set("tags")} placeholder="Bestseller, Festive (comma separated)" />
            </label>
            <label className="block">
              <span className="label">Sort order</span>
              <input className="input" type="number" value={f.sort_order} onChange={set("sort_order")} />
            </label>
          </div>
        </Panel>

        <Panel title="Image">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              const file = e.dataTransfer.files?.[0];
              if (file) upload(file);
            }}
            className={`flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-8 text-center transition ${
              dragging ? "border-brand-500 bg-brand-50" : "border-line"
            }`}
          >
            {uploading ? <Loader2 className="size-8 animate-spin text-brand-600" /> : <UploadCloud className="size-8 text-brand-600" />}
            <p className="text-sm font-medium">Drag a photo here, or</p>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => fileRef.current?.click()} disabled={uploading}>
              <ImagePlus className="size-4" /> Choose photo
            </button>
            <p className="text-xs text-ink-soft">JPG, PNG or WebP up to 5 MB. Square photos look best.</p>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) upload(file);
                e.target.value = "";
              }}
            />
          </div>
          <div className="mt-5">
            <span className="label">…or use a built-in photo</span>
            <div className="grid grid-cols-6 gap-2 sm:grid-cols-9">
              {BUILT_IN_IMAGES.map((src) => (
                <button
                  type="button"
                  key={src}
                  onClick={() => setF((s) => ({ ...s, image: src }))}
                  className={`aspect-square overflow-hidden rounded-xl ring-2 transition ${f.image === src ? "ring-brand-600" : "ring-transparent hover:ring-brand-200"}`}
                  aria-label={`Use photo ${src.split("/").pop()?.replace("-sq1000.webp", "")}`}
                >
                  <ProductImage src={src} alt="" sizes="80px" />
                </button>
              ))}
            </div>
          </div>
          <label className="mt-4 block">
            <span className="label">Image URL</span>
            <input className="input" value={f.image} onChange={set("image")} placeholder="/uploads/… or https://…" />
          </label>
        </Panel>
      </div>

      <aside className="space-y-6 xl:sticky xl:top-8 xl:self-start">
        <Panel title="Visibility">
          <div className="space-y-4 text-sm">
            {(
              [
                ["is_available", "Available to order", "Turn off when sold out for the day"],
                ["is_featured", "Featured / bestseller", "Shown on the home page"],
                ["is_veg", "Vegetarian", "Shows the green veg mark"],
              ] as const
            ).map(([k, label, hint]) => (
              <div key={k} className="flex items-center justify-between gap-3">
                <div>
                  <div className="font-medium">{label}</div>
                  <div className="text-xs text-ink-soft">{hint}</div>
                </div>
                <Toggle checked={f[k]} label={label} onChange={(v) => setF((s) => ({ ...s, [k]: v }))} />
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="Preview" bodyClassName="p-4">
          <div className="overflow-hidden rounded-2xl border border-line/70 bg-white">
            <div className="relative aspect-[4/3.4] bg-sand">
              <ProductImage src={f.image || null} alt="" />
              {off > 0 && <span className="absolute top-3 right-3 rounded-full bg-leaf-600 px-2.5 py-1 text-[11px] font-bold text-white">{off}% OFF</span>}
            </div>
            <div className="p-4">
              <div className="flex items-center gap-2 text-xs text-ink-soft">
                <VegMark veg={f.is_veg} /> {f.unit || "unit"}
              </div>
              <div className="mt-1.5 font-display text-lg font-semibold">{f.name || "Product name"}</div>
              <div className="line-clamp-2 text-sm text-ink-soft">{f.short_description || "Short description"}</div>
              <div className="mt-3 text-xl font-bold">{inr(price)}</div>
            </div>
          </div>
        </Panel>

        <button className="btn btn-primary btn-lg w-full" disabled={busy || uploading}>
          {busy ? <Loader2 className="size-5 animate-spin" /> : <Save className="size-5" />}
          {product ? "Save changes" : "Add product"}
        </button>
      </aside>
    </form>
  );
}
