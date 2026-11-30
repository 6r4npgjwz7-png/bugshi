import { Fragment, useEffect, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Home, BookUser, Package, Mic, Pencil, Settings, FileText, X } from "lucide-react";
import { Splash } from "./Splash";
import { SettingsSheet } from "./SettingsSheet";
import logo from "@/assets/buqshi_mark.png.asset.json";
import { useStore, setState } from "@/lib/store";
import { Onboarding } from "./Onboarding";
import { Welcome } from "./Welcome";
import { VoicePOS } from "./VoicePOS";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useHydrated } from "@tanstack/react-router";
import { pullShop } from "@/lib/cloud";

export function AppShell({ children }: { children: ReactNode }) {
  const hydrated = useHydrated();
  const s = useStore();
  const [pos, setPos] = useState(false);
  const [rateOpen, setRateOpen] = useState(false);
  const [rate, setRate] = useState("");
  const [settings, setSettings] = useState(false);
  const [splash, setSplash] = useState(true);
  const [showWelcome, setShowWelcome] = useState(true);
  const [homeOpen, setHomeOpen] = useState(false);
  const [tip, setTip] = useState(false);
  useEffect(() => { const t = setTimeout(() => setSplash(false), 3200); return () => clearTimeout(t); }, []);
  useEffect(() => { if (hydrated && s.merchant) setTip(localStorage.getItem("buqshi-mic-tip") !== "1"); }, [hydrated, s.merchant]);
  useEffect(() => { if (hydrated && !s.merchant) setShowWelcome(true); }, [hydrated, s.merchant]);
  useEffect(() => { if (hydrated) void pullShop().then((r) => { if (r.state) setState(r.state, { local: true }); }); }, [hydrated]);
  const closeTip = () => { localStorage.setItem("buqshi-mic-tip", "1"); setTip(false); };
  if (!hydrated) return <Splash />;
  if (!s.merchant) return <>{splash && <Splash />}{showWelcome ? <Welcome onLogin={() => setShowWelcome(false)} /> : <Onboarding onBack={() => setShowWelcome(true)} />}</>;
  if (homeOpen) return <Welcome onLogin={() => setHomeOpen(false)} loginLabel="الرجوع للتطبيق" />;
  const m = s.merchant;
  const nav = [
    { to: "/" as const, label: "الرئيسية", icon: Home },
    { to: "/debts" as const, label: "الديون", icon: BookUser },
    { to: "/products" as const, label: "المنتجات", icon: Package },
    { to: "/reports" as const, label: "التقارير", icon: FileText },
  ];
  return (
    <div className="mx-auto min-h-screen max-w-md bg-background pb-32">
      {splash && <Splash />}
      <header className="sticky top-0 z-30 border-b bg-background/90 px-4 py-2 backdrop-blur">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <img src={logo.url} alt="بُقشي" className="size-10 shrink-0 object-contain mix-blend-multiply" />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-primary">{m.shop}</p>
              <p className="truncate text-xs text-muted-foreground">{m.region === "north" ? "صنعاء · ريال قديم" : "عدن · ريال جديد"}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
          <button aria-label="الصفحة الرئيسية" title="الصفحة الرئيسية" onClick={() => setHomeOpen(true)} className="flex size-9 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"><Home className="size-5" /></button>
          <button onClick={() => { setRate(String(m.sarRate)); setRateOpen(true); }} className="flex shrink-0 items-center gap-1.5 rounded-full bg-accent px-3 py-1.5 text-xs font-semibold text-accent-foreground">
            <span>1 ر.س = {m.sarRate.toLocaleString("ar-EG")}</span>
            <Pencil className="size-3" />
          </button>
          <button aria-label="الإعدادات" onClick={() => setSettings(true)} className="flex size-9 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"><Settings className="size-5" /></button>
          </div>
        </div>
      </header>
      <main className="px-4 pt-4">{children}</main>

      {tip && (
        <div role="status" className="fixed bottom-44 left-1/2 z-40 w-64 rounded-2xl bg-foreground p-3 text-sm text-background shadow-xl" style={{ animation: "tip-bob 2s ease-in-out infinite" }}>
          <button aria-label="إغلاق" onClick={closeTip} className="absolute end-2 top-2 opacity-70"><X className="size-4" /></button>
          <p className="pe-5 font-semibold">سجّل بصوتك من هنا 🎙️</p>
          <p className="mt-1 text-xs opacity-80">اضغط وقل مثلاً: «سجل على أبو صقر كيلو سكر»</p>
          <span className="absolute -bottom-1.5 left-1/2 size-3 -translate-x-1/2 rotate-45 bg-foreground" />
        </div>
      )}
      <span className="pointer-events-none fixed bottom-[9.25rem] left-1/2 z-40 -translate-x-1/2 whitespace-nowrap rounded-full bg-brand/15 px-2.5 py-0.5 text-[11px] font-semibold text-brand">سجّل بصوتك</span>
      <button aria-label="تسجيل بالصوت" onClick={() => { closeTip(); setPos(true); }} className="fixed bottom-20 left-1/2 z-40 flex size-16 -translate-x-1/2 items-center justify-center rounded-full bg-brand text-brand-foreground shadow-xl ring-4 ring-background transition active:scale-95">
        <Mic className="size-7" />
      </button>
      <nav className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-md border-t bg-card">
        <div className="grid grid-cols-[1fr_1fr_4.5rem_1fr_1fr]">
          {nav.map((n, i) => (<Fragment key={n.to}>{i === 2 && <span />}
            <Link to={n.to} className="flex flex-col items-center gap-0.5 py-2.5 text-xs text-muted-foreground" activeProps={{ className: "text-primary font-semibold" }} activeOptions={{ exact: true }}>
              <n.icon className="size-5" />{n.label}
            </Link></Fragment>
          ))}
        </div>
      </nav>
      <VoicePOS open={pos} onOpenChange={setPos} />
      <SettingsSheet open={settings} onOpenChange={setSettings} />
      <Dialog open={rateOpen} onOpenChange={setRateOpen}>
        <DialogContent dir="rtl" className="max-w-xs">
          <DialogHeader><DialogTitle>سعر صرف الريال السعودي</DialogTitle></DialogHeader>
          <Input inputMode="numeric" value={rate} onChange={(e) => setRate(e.target.value)} />
          <Button onClick={() => { const v = Number(rate); if (v > 0) setState((st) => ({ ...st, merchant: { ...m, sarRate: v } })); setRateOpen(false); }}>حفظ السعر</Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
