import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { Product } from "@/lib/ledger";

export type ProductDraft = Omit<Product, "id" | "sold7d" | "soldPrev7d">;

/** Merchant types the small-unit price and (optionally) the big-unit price himself. Quantities entered in the big unit when one exists. */
export function ProductForm({ initial, submitLabel, onSubmit }: { initial?: Product | undefined; submitLabel: string; onSubmit: (d: ProductDraft) => void }) {
  const size0 = initial?.bulk?.size ?? 0;
  const [f, setF] = useState({
    name: initial?.name ?? "", unit: initial?.unit ?? "كيلو", price: initial ? String(initial.price) : "",
    hasBulk: !!initial?.bulk, bulkUnit: initial?.bulk?.unit ?? "قطمة", bulkPrice: initial?.bulk ? String(initial.bulk.price) : "", size: size0 ? String(size0) : "",
    stock: initial ? String(initial.stock) : "", minStock: initial ? String(initial.minStock) : "",
  });
  const [bags, setBags] = useState((initial?.bags ?? []).map((b) => ({ unit: b.unit, price: String(b.price), size: String(b.size) })));
  const [err, setErr] = useState("");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const price = Number(f.price), bulkPrice = Number(f.bulkPrice), size = Number(f.size);
    if (!f.name.trim() || !f.unit.trim() || !(price > 0)) { setErr("اكتب اسم الصنف ووحدته وسعرها"); return; }
    if (f.hasBulk && (!f.bulkUnit.trim() || !(bulkPrice > 0) || !(size > 0))) { setErr("اكتب الوحدة الكبيرة وسعرها وكم فيها"); return; }
    const extra = f.hasBulk ? bags.filter((b) => b.price || b.size).map((b) => ({ unit: b.unit.trim() || f.bulkUnit.trim(), price: Number(b.price), size: Number(b.size) })) : [];
    if (extra.some((b) => !(b.price > 0) || !(b.size > 0))) { setErr("اكتب سعر وحجم كل كيس"); return; }
    setErr("");
    onSubmit({ name: f.name.trim(), unit: f.unit.trim(), price, bulk: f.hasBulk ? { unit: f.bulkUnit.trim(), price: bulkPrice, size } : undefined, bags: extra.length ? extra : undefined, stock: Number(f.stock) || 0, minStock: Number(f.minStock) || (f.hasBulk ? size : 5) });
  };
  return (
    <form className="space-y-2" onSubmit={submit}>
      <Input placeholder="اسم الصنف (مثلاً: رز الشعلان)" value={f.name} onChange={set("name")} />
      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs">الوحدة الصغيرة<Input placeholder="كيلو / حبة / لتر" value={f.unit} onChange={set("unit")} /></label>
        <label className="text-xs">سعر ال{f.unit || "وحدة"}<Input inputMode="numeric" value={f.price} onChange={set("price")} /></label>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.hasBulk} onChange={(e) => setF({ ...f, hasBulk: e.target.checked })} className="size-4 accent-[var(--color-primary)]" /> يُباع كمان بوحدة كبيرة (قطمة، كيس، كرتون)</label>
      {f.hasBulk && (
        <div className="grid grid-cols-3 gap-2">
          <label className="text-xs">الوحدة الكبيرة<Input value={f.bulkUnit} onChange={set("bulkUnit")} /></label>
          <label className="text-xs">سعر ال{f.bulkUnit || "كبيرة"}<Input inputMode="numeric" value={f.bulkPrice} onChange={set("bulkPrice")} /></label>
          <label className="text-xs">كم {f.unit} فيها<Input inputMode="decimal" value={f.size} onChange={set("size")} /></label>
        </div>
      )}
      {f.hasBulk && bags.map((b, i) => {
        const up = (k: "unit" | "price" | "size") => (e: React.ChangeEvent<HTMLInputElement>) => setBags(bags.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)));
        return (
          <div key={i} className="grid grid-cols-[1fr_1fr_1fr_auto] items-end gap-2">
            <label className="text-xs">حجم آخر<Input value={b.unit} onChange={up("unit")} placeholder={f.bulkUnit} /></label>
            <label className="text-xs">سعره<Input inputMode="numeric" value={b.price} onChange={up("price")} /></label>
            <label className="text-xs">كم {f.unit} فيه<Input inputMode="decimal" value={b.size} onChange={up("size")} /></label>
            <button type="button" aria-label="حذف الحجم" className="pb-2 text-xs text-destructive" onClick={() => setBags(bags.filter((_, j) => j !== i))}>حذف</button>
          </div>
        );
      })}
      {f.hasBulk && <button type="button" className="text-xs text-primary underline" onClick={() => setBags([...bags, { unit: f.bulkUnit, price: "", size: "" }])}>+ حجم كيس ثاني (مثلاً 5 أو 10 أو 20 {f.unit})</button>}
      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs">الكمية الموجودة (بال{f.unit})<Input inputMode="decimal" value={f.stock} onChange={set("stock")} /></label>
        <label className="text-xs">نبّهني لما ينزل عن (بال{f.unit})<Input inputMode="decimal" value={f.minStock} onChange={set("minStock")} /></label>
      </div>
      {err && <p className="text-xs text-destructive">{err}</p>}
      <Button type="submit" className="w-full">{submitLabel}</Button>
    </form>
  );
}
