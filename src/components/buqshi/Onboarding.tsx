import { useState } from "react";
import logo from "@/assets/buqshi_mark.png.asset.json";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { setState } from "@/lib/store";
import { demoState, type Merchant, type Region } from "@/lib/ledger";
import { cn } from "@/lib/utils";

export function Onboarding() {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [shop, setShop] = useState("");
  const [region, setRegion] = useState<Region>("north");
  const [err, setErr] = useState("");
  const build = (): Merchant | null => {
    if (!name.trim() || !shop.trim()) { setErr("أدخل اسمك واسم البقالة"); return null; }
    if (!/^(\+?967)?7[0-9]{8}$/.test(phone.replace(/\s/g, ""))) { setErr("رقم يمني غير صحيح (مثال: 777123456)"); return null; }
    return { name: name.trim(), phone, shop: shop.trim(), region, sarRate: region === "north" ? 140 : 425 };
  };
  const start = (demo: boolean) => {
    const m = build(); if (!m) return;
    setState(demo ? demoState(m) : { merchant: m, products: [], customers: [], cashToday: 0, salesToday: 0, salesYesterday: 0 });
  };
  return (
    <div className="mx-auto min-h-screen max-w-md px-5 pb-10">
      <div className="-mx-5 mb-6 rounded-b-[2.5rem] bg-linear-to-b from-secondary to-card px-5 pb-6 pt-10 shadow-sm">
        <div className="mx-auto flex size-32 items-center justify-center rounded-[2rem] bg-card p-3 shadow-md ring-1 ring-border">
          <img src={logo.url} alt="شعار بُقشي" className="size-full object-contain" />
        </div>
        <h1 className="mt-4 text-center text-2xl font-bold">أهلاً بك في <span className="text-primary">بُقشي</span></h1>
      <p className="mt-1 text-center text-sm text-muted-foreground">دفترك الذكي: بِع وسجّل الديون بصوتك</p>
      </div>
      <div className="space-y-4">
        <div className="space-y-1.5"><Label htmlFor="n">اسم التاجر</Label><Input id="n" placeholder="محمد" value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div className="space-y-1.5"><Label htmlFor="p">رقم الهاتف</Label><Input id="p" dir="ltr" inputMode="tel" placeholder="777123456" value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
        <div className="space-y-1.5"><Label htmlFor="s">اسم البقالة</Label><Input id="s" placeholder="بقالة البركة" value={shop} onChange={(e) => setShop(e.target.value)} /></div>
        <div className="space-y-1.5">
          <Label>النطاق والعملة</Label>
          <div className="grid grid-cols-2 gap-2">
            {([["north", "صنعاء والمحافظات الشمالية", "ريال قديم"], ["south", "عدن والمحافظات الجنوبية", "ريال جديد"]] as const).map(([v, t, c]) => (
              <button key={v} type="button" onClick={() => setRegion(v)} className={cn("rounded-2xl border-2 p-3 text-start transition", region === v ? "border-primary bg-secondary" : "border-border bg-card")}>
                <p className="text-sm font-semibold">{t}</p><p className="mt-1 text-xs text-muted-foreground">{c}</p>
              </button>
            ))}
          </div>
        </div>
        {err && <p className="text-sm text-destructive">{err}</p>}
        <Button size="lg" className="h-12 w-full bg-brand text-base text-brand-foreground hover:bg-brand/90" onClick={() => start(true)}>ابدأ ببضاعة تجريبية جاهزة</Button>
        <Button size="lg" variant="outline" className="h-12 w-full" onClick={() => start(false)}>ابدأ بدفتر فارغ</Button>
      </div>
    </div>
  );
}
