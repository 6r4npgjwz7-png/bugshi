import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Home, BookUser, Package, Mic, Pencil, Settings } from "lucide-react";
import { SettingsSheet } from "./SettingsSheet";
import logo from "@/assets/buqshi_mark.png.asset.json";
import { useStore, setState } from "@/lib/store";
import { Onboarding } from "./Onboarding";
import { VoicePOS } from "./VoicePOS";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useHydrated } from "@tanstack/react-router";

export function AppShell({ children }: { children: ReactNode }) {
  const hydrated = useHydrated();
  const s = useStore();
  const [pos, setPos] = useState(false);
  const [rateOpen, setRateOpen] = useState(false);
  const [rate, setRate] = useState("");
  const [settings, setSettings] = useState(false);
  if (!hydrated) return <div className="min-h-screen bg-background" />;
  if (!s.merchant) return <Onboarding />;
  const m = s.merchant;
  const nav = [
    { to: "/" as const, label: "الرئيسية", icon: Home },
    { to: "/debts" as const, label: "الديون", icon: BookUser },
    { to: "/products" as const, label: "المنتجات", icon: Package },
  ];
  return (
    <div className="mx-auto min-h-screen max-w-md bg-background pb-28">
      <header className="sticky top-0 z-30 border-b bg-background/90 px-4 py-2 backdrop-blur">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <img src={logo.url} alt="بُقشي" className="size-10 shrink-0 object-contain" />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-primary">{m.shop}</p>
              <p className="truncate text-xs text-muted-foreground">{m.region === "north" ? "صنعاء · ريال قديم" : "عدن · ريال جديد"}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
          <button onClick={() => { setRate(String(m.sarRate)); setRateOpen(true); }} className="flex shrink-0 items-center gap-1.5 rounded-full bg-accent px-3 py-1.5 text-xs font-semibold text-accent-foreground">
            <span>1 ر.س = {m.sarRate.toLocaleString("ar-EG")}</span>
            <Pencil className="size-3" />
          </button>
          <button aria-label="الإعدادات" onClick={() => setSettings(true)} className="flex size-9 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"><Settings className="size-5" /></button>
          </div>
        </div>
      </header>
      <main className="px-4 pt-4">{children}</main>

      <button aria-label="تسجيل مبيعة بالصوت" onClick={() => setPos(true)} className="fixed bottom-20 left-1/2 z-40 flex size-16 -translate-x-1/2 items-center justify-center rounded-full bg-brand text-brand-foreground shadow-xl ring-4 ring-background transition active:scale-95">
        <Mic className="size-7" />
      </button>
      <nav className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-md border-t bg-card">
        <div className="grid grid-cols-3">
          {nav.map((n) => (
            <Link key={n.to} to={n.to} className="flex flex-col items-center gap-0.5 py-2.5 text-xs text-muted-foreground" activeProps={{ className: "text-primary font-semibold" }} activeOptions={{ exact: true }}>
              <n.icon className="size-5" />{n.label}
            </Link>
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
