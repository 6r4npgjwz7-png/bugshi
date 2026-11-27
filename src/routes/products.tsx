import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useStore, setState } from "@/lib/store";
import { currency, daysLeft, fmt, needsReorder, uid } from "@/lib/ledger";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/products")({
  head: () => ({ meta: [
    { title: "المنتجات والمخزون — بُقشي" }, { name: "description", content: "أصناف البقالة والكميات والنواقص." },
    { property: "og:title", content: "المنتجات والمخزون — بُقشي" }, { property: "og:description", content: "أصناف البقالة والكميات والنواقص." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Products,
});

function Products() {
  const s = useStore();
  const [tab, setTab] = useState("all");
  const [name, setName] = useState(""); const [price, setPrice] = useState(""); const [stock, setStock] = useState("");
  if (!s.merchant) return null;
  const cur = currency(s.merchant.region);
  const list = tab === "low" ? s.products.filter(needsReorder) : s.products;
  const restock = (id: string, n: number) => setState((st) => ({ ...st, products: st.products.map((p) => (p.id === id ? { ...p, stock: Math.max(0, p.stock + n) } : p)) }));
  return (
    <div className="space-y-4">
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="all">كل المنتجات ({s.products.length})</TabsTrigger>
          <TabsTrigger value="low">النواقص ({s.products.filter(needsReorder).length})</TabsTrigger>
        </TabsList>
      </Tabs>
      <ul className="space-y-2">
        {list.map((p) => {
          const low = needsReorder(p); const d = daysLeft(p);
          return (
            <li key={p.id} className="rounded-2xl bg-card p-3 shadow-sm">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{p.name}</p>
                  <p className="text-xs text-muted-foreground">{fmt(p.price)} {cur} / {p.unit}</p>
                </div>
                {low ? <Badge className="bg-accent text-accent-foreground">{p.stock === 0 ? "نفد" : "يحتاج طلب"}</Badge> : <Badge variant="secondary">متوفر</Badge>}
              </div>
              <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                <p className="text-sm">المخزون: <b>{fmt(p.stock)}</b>{Number.isFinite(d) && <span className="text-xs text-muted-foreground"> · يكفي ~{Math.round(d)} يوم</span>}</p>
                <div className="flex gap-1">
                  <Button size="sm" variant="outline" onClick={() => restock(p.id, -1)}>−</Button>
                  <Button size="sm" variant="outline" onClick={() => restock(p.id, 1)}>+</Button>
                  <Button size="sm" onClick={() => restock(p.id, 10)}>+10</Button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <form className="space-y-2 rounded-2xl border bg-card p-3" onSubmit={(e) => { e.preventDefault(); if (!name.trim() || !(Number(price) > 0)) return; setState((st) => ({ ...st, products: [...st.products, { id: uid(), name: name.trim(), price: Number(price), stock: Number(stock) || 0, minStock: 5, unit: "حبة", sold7d: 0, soldPrev7d: 0 }] })); setName(""); setPrice(""); setStock(""); }}>
        <p className="font-semibold">إضافة صنف</p>
        <Input placeholder="اسم الصنف" value={name} onChange={(e) => setName(e.target.value)} />
        <div className="grid grid-cols-2 gap-2"><Input inputMode="numeric" placeholder="السعر" value={price} onChange={(e) => setPrice(e.target.value)} /><Input inputMode="numeric" placeholder="الكمية" value={stock} onChange={(e) => setStock(e.target.value)} /></div>
        <Button type="submit" className="w-full">إضافة</Button>
      </form>
    </div>
  );
}
