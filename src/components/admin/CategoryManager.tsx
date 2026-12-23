"use client";

import { Check, Loader2, Pencil, Plus, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/components/ui/api-client";
import { useToast } from "@/components/ui/Toast";
import type { Category } from "@/lib/types";
import { DeleteButton } from "./ProductRowControls";
import { Panel } from "./ui";

export function CategoryManager({ categories }: { categories: Category[] }) {
  const router = useRouter();
  const toast = useToast();
  const [editing, setEditing] = useState<number | null>(null);
  const [draft, setDraft] = useState({ name: "", description: "", sort_order: "0" });
  const [form, setForm] = useState({ name: "", description: "", sort_order: String(categories.length) });
  const [busy, setBusy] = useState(false);

  async function save(id?: number) {
    setBusy(true);
    try {
      if (id) await api(`/api/admin/categories/${id}`, { method: "PUT", body: draft });
      else await api("/api/admin/categories", { body: form });
      toast(id ? "Category updated" : "Category added");
      setEditing(null);
      if (!id) setForm({ name: "", description: "", sort_order: String(categories.length + 1) });
      router.refresh();
    } catch (err) {
      toast((err as Error).message, { kind: "error" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
      <Panel bodyClassName="">
        <ul className="divide-y divide-line/60">
          {categories.map((c) =>
            editing === c.id ? (
              <li key={c.id} className="grid gap-3 bg-brand-50/40 p-4 sm:grid-cols-[1fr_1.5fr_80px_auto] sm:items-center">
                <input className="input" value={draft.name} onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))} aria-label="Name" />
                <input
                  className="input"
                  value={draft.description}
                  onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
                  aria-label="Description"
                  placeholder="Description"
                />
                <input
                  className="input"
                  type="number"
                  value={draft.sort_order}
                  onChange={(e) => setDraft((d) => ({ ...d, sort_order: e.target.value }))}
                  aria-label="Sort order"
                />
                <div className="flex gap-1">
                  <button className="btn btn-primary btn-sm px-2.5" onClick={() => save(c.id)} disabled={busy} aria-label="Save">
                    {busy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                  </button>
                  <button className="btn btn-ghost btn-sm px-2.5" onClick={() => setEditing(null)} aria-label="Cancel">
                    <X className="size-4" />
                  </button>
                </div>
              </li>
            ) : (
              <li key={c.id} className="flex items-center gap-4 px-5 py-4">
                <span className="grid size-9 place-items-center rounded-xl bg-sand text-sm font-bold text-ink-soft">{c.sort_order}</span>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">{c.name}</div>
                  <div className="truncate text-sm text-ink-soft">{c.description || "No description"}</div>
                </div>
                <Link href={`/admin/products?category=${c.slug}`} className="text-sm text-ink-soft hover:text-brand-700">
                  {c.product_count} product{c.product_count === 1 ? "" : "s"}
                </Link>
                <button
                  className="btn btn-ghost btn-sm px-2"
                  title="Edit"
                  onClick={() => {
                    setEditing(c.id);
                    setDraft({ name: c.name, description: c.description ?? "", sort_order: String(c.sort_order) });
                  }}
                >
                  <Pencil className="size-4" />
                </button>
                <DeleteButton url={`/api/admin/categories/${c.id}`} name={c.name} what="category" />
              </li>
            )
          )}
          {categories.length === 0 && <li className="p-6 text-sm text-ink-soft">No categories yet. Add one on the right.</li>}
        </ul>
      </Panel>

      <Panel title="Add category">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <label className="block">
            <span className="label">Name *</span>
            <input className="input" required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. Sweets" />
          </label>
          <label className="block">
            <span className="label">Description</span>
            <input className="input" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
          </label>
          <label className="block">
            <span className="label">Sort order</span>
            <input className="input" type="number" value={form.sort_order} onChange={(e) => setForm((f) => ({ ...f, sort_order: e.target.value }))} />
          </label>
          <button className="btn btn-primary w-full" disabled={busy}>
            <Plus className="size-4" /> Add category
          </button>
          <p className="text-xs text-ink-soft">Deleting a category keeps its products; they just become uncategorised.</p>
        </form>
      </Panel>
    </div>
  );
}
