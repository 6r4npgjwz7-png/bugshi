import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Pencil } from "lucide-react";
import { useStore, setState } from "@/lib/store";
import { bagsOf, currency, daysLeft, fmt, needsReorder, stockLabel, uid } from "@/lib/ledger";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ProductForm } from "@/components/buqshi/ProductForm";

export const Route = createFileRoute("/products")({
  validateSearch: (s: Record<string, unknown>): { tab?: "low" } => (s["tab"] === "low" ? { tab: "low" } : {}),
  head: () => ({ meta: [
    { title: "المنتجات والمخزون — بُقشي" }, { name: "description", content: "أصناف البقالة والكميات والنواقص." },
    { property: "og:title", content: "المنتجات والمخزون — بُقشي" }, { property: "og:description", content: "أصناف البقالة والكميات والنواقص." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Products,
});

function Products() {
  const s = useStore();
  const { tab } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [editId, setEditId] = useState<string | null>(null);
  if (!s.merchant) return null;
  const cur = currency(s.merchant.region);
  const list = tab === "low" ? s.products.filter(needsReorder) : s.products;
  const restock = (id: string, n: number) => setState((st) => ({ ...st, products: st.products.map((p) => (p.id === id ? { ...p, stock: Math.max(0, p.stock + n) } : p)) }));
  const editing = s.products.find((p) => p.id === editId);
  return (
    <div className="space-y-4">
      <Tabs value={tab ?? "all"} onValueChange={(v) => void navigate({ search: v === "low" ? { tab: "low" } : {} })}>
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="all">كل المنتجات ({s.products.length})</TabsTrigger>
          <TabsTrigger value="low">النواقص ({s.products.filter(needsReorder).length})</TabsTrigger>
        </TabsList>
      </Tabs>
      {list.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">{tab === "low" ? "ما في نواقص الحين 👍" : "ما في أصناف بعد. أضف أول صنف تحت أو بالمايك."}</p>}
      <ul className="space-y-2">
        {list.map((p) => {
          const low = needsReorder(p); const d = daysLeft(p);
          return (
            <li key={p.id} className="rounded-2xl bg-card p-3 shadow-sm">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{p.name}</p>
                  <p className="text-xs text-muted-foreground">ال{p.unit}: {fmt(p.price)} {cur}{bagsOf(p).map((b, i) => <span key={i}> · {b.unit} {b.size} {p.unit}: {fmt(b.price)}</span>)}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {low ? <Badge className="bg-accent text-accent-foreground">{p.stock === 0 ? "نفد" : "يحتاج طلب"}</Badge> : <Badge variant="secondary">متوفر</Badge>}
                  <button aria-label={`تعديل ${p.name}`} onClick={() => setEditId(p.id)} className="rounded-full p-1.5 text-muted-foreground hover:bg-muted"><Pencil className="size-4" /></button>
                </div>
              </div>
              <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                <p className="min-w-0 text-sm">المخزون: <b>{stockLabel(p)}</b>{Number.isFinite(d) && <span className="text-xs text-muted-foreground"> · يكفي ~{Math.round(d)} يوم</span>}</p>
                <div className="flex shrink-0 gap-1">
                  <Button size="sm" variant="outline" onClick={() => restock(p.id, -1)}>−</Button>
                  <Button size="sm" variant="outline" onClick={() => restock(p.id, 1)}>+</Button>
                  {bagsOf(p).length ? bagsOf(p).map((b, i) => <Button key={i} size="sm" onClick={() => restock(p.id, b.size)}>+{b.unit}{bagsOf(p).length > 1 ? ` ${b.size}` : ""}</Button>) : <Button size="sm" onClick={() => restock(p.id, 10)}>+10</Button>}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="rounded-2xl border bg-card p-3">
        <p className="mb-2 font-semibold">إضافة صنف</p>
        <ProductForm key={s.products.length} submitLabel="إضافة" onSubmit={(d) => { setState((st) => ({ ...st, products: [...st.products, { ...d, id: uid(), sold7d: 0, soldPrev7d: 0 }] })); toast.success("تمت إضافة الصنف"); }} />
      </div>
      <Sheet open={!!editing} onOpenChange={(o) => !o && setEditId(null)}>
        <SheetContent side="bottom" dir="rtl" className="mx-auto max-h-[92vh] max-w-md overflow-y-auto rounded-t-3xl">
          <SheetHeader><SheetTitle className="text-start">تعديل {editing?.name}</SheetTitle></SheetHeader>
          <div className="px-4 pb-6">
            {editing && <ProductForm initial={editing} submitLabel="حفظ التعديل" onSubmit={(d) => { setState((st) => ({ ...st, products: st.products.map((p) => (p.id === editing.id ? { ...p, ...d } : p)) })); setEditId(null); toast.success("تم الحفظ"); }} />}
            {editing && <Button variant="ghost" className="mt-2 w-full text-destructive hover:text-destructive" onClick={() => { if (confirm(`حذف ${editing.name}؟`)) { setState((st) => ({ ...st, products: st.products.filter((p) => p.id !== editing.id) })); setEditId(null); } }}>حذف الصنف</Button>}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
