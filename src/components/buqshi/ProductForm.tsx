import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { Product } from "@/lib/ledger";

export type ProductDraft = Omit<Product, "id" | "sold7d" | "soldPrev7d">;

/** Merchant types the small-unit price and (optionally) the big-unit price himself. Quantities entered in the big unit when one exists. */
export function ProductForm({ initial, submitLabel, onSubmit }: { initial?: Product | undefined; submitLabel: string; onSubmit: (d: ProductDraft) => void }) {
  const [f, setF] = useState({
    name: initial?.name ?? "", unit: initial?.unit ?? "حبة", price: initial ? String(initial.price) : "",
    stock: initial ? String(initial.stock) : "", minStock: initial ? String(initial.minStock) : "",
  });
  const [err, setErr] = useState("");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const price = Number(f.price);
    if (!f.name.trim() || !(price > 0)) { setErr("اكتب اسم الصنف وسعره"); return; }
    setErr("");
    onSubmit({ name: f.name.trim(), unit: f.unit.trim(), price, bulk: undefined, bags: undefined, stock: Number(f.stock) || 0, minStock: Number(f.minStock) || 5 });
  };
  return (
    <form className="space-y-2" onSubmit={submit}>
      <Input placeholder="اسم الصنف كما تبيعه (مثلاً: رز الفايق 10 كيلو)" value={f.name} onChange={set("name")} />
      <label className="block text-xs">السعر<Input inputMode="numeric" value={f.price} onChange={set("price")} /></label>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs">الكمية الموجودة <Input inputMode="decimal" value={f.stock} onChange={set("stock")} /></label>
        <label className="text-xs">نبّهني لما ينزل عن <Input inputMode="decimal" value={f.minStock} onChange={set("minStock")} /></label>
      </div>
      {err && <p className="text-xs text-destructive">{err}</p>}
      <Button type="submit" className="w-full">{submitLabel}</Button>
    </form>
  );
}
