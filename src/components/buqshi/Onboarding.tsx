import { useState, type ReactNode } from "react";
import { User, Phone, Store, ArrowRight, LockKeyhole } from "lucide-react";
import logo from "@/assets/buqshi_mark.png.asset.json";
import { Button } from "@/components/ui/button";
import { setState } from "@/lib/store";
import { signInShop, signOutShop, signUpShop } from "@/lib/cloud";
import { demoState, emptyShop, type Merchant, type Region } from "@/lib/ledger";
import { cn } from "@/lib/utils";

function Field({ label, icon, children }: { label: string; icon: ReactNode; children: ReactNode }) {
  return (
    <label className="relative block rounded-2xl border bg-card px-4 pb-2 pt-5 shadow-xs focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20">
      <span className="absolute start-4 top-1.5 text-[11px] font-semibold text-muted-foreground">{label}</span>
      <span className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3"><span className="text-muted-foreground">{icon}</span>{children}</span>
    </label>
  );
}
const inputCls = "w-full bg-transparent py-1 text-base outline-hidden placeholder:text-muted-foreground/70";

export function Onboarding({ onBack }: { onBack: () => void }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [shop, setShop] = useState("");
  const [region, setRegion] = useState<Region>("north");
  const [pin, setPin] = useState("");
  const [login, setLogin] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const pinOk = /^\d{4}$/.test(pin);
  const build = (): Merchant | null => {
    if (!name.trim() || !shop.trim()) { setErr("أدخل اسمك واسم البقالة"); return null; }
    if (phone.replace(/\D/g, "").length < 9) { setErr("رقم الهاتف لازم يكون ٩ أرقام أو أكثر"); return null; }
    return { name: name.trim(), phone: phone.trim(), shop: shop.trim(), region, sarRate: region === "north" ? 140 : 425 };
  };
  const start = async () => {
    const m = build(); if (!m) return;
    if (!pinOk) { setErr("الرمز السري لازم يكون ٤ أرقام"); return; }
    setBusy(true); setErr("");
    const st = emptyShop(m);
    const e = await signUpShop(phone, pin, st);
    setBusy(false);
    if (e) { setErr(e); return; }
    setState(st, { local: true });
  };
  const enter = async () => {
    if (phone.replace(/\D/g, "").length < 9 || !pinOk) { setErr("أدخل رقم الهاتف والرمز السري (٤ أرقام)"); return; }
    setBusy(true); setErr("");
    const r = await signInShop(phone, pin);
    setBusy(false);
    if (!r.state) { setErr(r.error ?? "ما قدرنا ندخل، حاول مرة ثانية."); return; }
    setState(r.state, { local: true });
  };
  // Demo shop stays on this device only: end any cloud session so it never overwrites a real shop.
  const demo = async () => { await signOutShop(); setState(demoState({ name: "محمد", phone: "777123456", shop: "بقالة البركة", region, sarRate: region === "north" ? 140 : 425, transferAccounts: "الكريمي: 3012456789\nالعمقي: 774512369" }), { local: true }); };
  const pinField = (
    <Field label="الرمز السري (٤ أرقام)" icon={<LockKeyhole className="size-5" />}>
      <input className={inputCls} type="password" dir="ltr" inputMode="numeric" maxLength={4} autoComplete={login ? "current-password" : "new-password"} placeholder="٤ أرقام (مثال: 1234)" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))} />
    </Field>
  );
  const phoneField = <Field label="رقم الهاتف" icon={<Phone className="size-5" />}><input className={inputCls} dir="ltr" inputMode="tel" placeholder="مثال: 777123456" value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>;
  const btn = "h-14 w-full rounded-2xl bg-linear-to-l from-primary to-primary/80 text-lg font-bold shadow-lg shadow-primary/25";
  return (
    <div className="min-h-screen bg-linear-to-b from-secondary via-background to-secondary/60">
      <div className="mx-auto max-w-md px-5 pb-10 pt-5">
        <button type="button" onClick={onBack} className="mb-4 flex items-center gap-1.5 rounded-full px-2 py-1 text-sm font-semibold text-primary">
          <ArrowRight className="size-4" /> ارجع للصفحة الرئيسية
        </button>
        <div className="relative mx-auto flex flex-col items-center">
          <div aria-hidden className="absolute inset-x-6 top-4 h-36 rounded-full bg-primary/15 blur-3xl" />
          <img src={logo.url} alt="شعار بُقشي" className="relative size-40 object-contain mix-blend-multiply" />
          <p className="relative mt-2 text-base font-semibold text-primary">بُقشي إدارة ذكية لبقالتك</p>
        </div>
        {login ? (
          <div className="mt-8 space-y-3 rounded-3xl bg-card p-5 shadow-xl shadow-primary/10">
            <p className="text-base font-bold">دخول واسترجاع بقالتك</p>
            {phoneField}
            {pinField}
            {err && <p className="text-sm text-destructive">{err}</p>}
            <Button size="lg" className={btn} disabled={busy} onClick={() => void enter()}>{busy ? "جاري الدخول..." : "دخول"}</Button>
            <button type="button" className="mx-auto block text-sm font-semibold text-primary" onClick={() => { setLogin(false); setErr(""); }}>بقالة جديدة؟ سجّل من هنا</button>
          </div>
        ) : (
          <div className="mt-8 space-y-3 rounded-3xl bg-card p-5 shadow-xl shadow-primary/10">
            <Field label="اسم التاجر" icon={<User className="size-5" />}><input className={inputCls} placeholder="مثال: محمد" value={name} onChange={(e) => setName(e.target.value)} /></Field>
            {phoneField}
            {pinField}
            <Field label="اسم البقالة" icon={<Store className="size-5" />}><input className={inputCls} placeholder="مثال: بقالة البركة" value={shop} onChange={(e) => setShop(e.target.value)} /></Field>
            <div className="grid grid-cols-2 gap-2 pt-1">
              {([["north", "صنعاء والشمال", "ريال قديم"], ["south", "عدن والجنوب", "ريال جديد"]] as const).map(([v, t, c]) => (
                <button key={v} type="button" onClick={() => setRegion(v)} className={cn("rounded-2xl border-2 p-3 text-start transition", region === v ? "border-primary bg-secondary" : "border-border bg-card")}>
                  <p className="text-sm font-semibold">{t}</p><p className="mt-0.5 text-xs text-muted-foreground">{c}</p>
                </button>
              ))}
            </div>
            {err && <p className="text-sm text-destructive">{err}</p>}
            <Button size="lg" className={btn} disabled={busy} onClick={() => void start()}>{busy ? "جاري الحفظ..." : "ابدأ"}</Button>
            <button type="button" className="mx-auto block text-sm font-semibold text-primary" onClick={() => { setLogin(true); setErr(""); }}>عندك بقالة سابقة؟ ادخل هنا</button>
          </div>
        )}
        <button type="button" className="mx-auto mt-6 block text-base font-semibold text-brand underline underline-offset-4" onClick={() => void demo()}>جرّب التطبيق بنسخة تجريبية</button>
      </div>
    </div>
  );
}
