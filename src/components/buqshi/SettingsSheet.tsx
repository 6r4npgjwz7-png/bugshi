import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useStore, setState } from "@/lib/store";
import { signOutShop } from "@/lib/cloud";
import { demoState, emptyShop, type Region } from "@/lib/ledger";
import { cn } from "@/lib/utils";
import { UsageGuide } from "./UsageGuide";

export function SettingsSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const s = useStore();
  const m = s.merchant;
  const [f, setF] = useState({ name: "", phone: "", shop: "", region: "north" as Region, sarRate: "", transferAccounts: "" });
  useEffect(() => { if (open && m) setF({ name: m.name, phone: m.phone, shop: m.shop, region: m.region, sarRate: String(m.sarRate), transferAccounts: m.transferAccounts ?? "" }); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!m) return null;
  const done = (msg: string) => { toast.success(msg); onOpenChange(false); };
  const save = () => {
    if (!f.name.trim() || !f.shop.trim()) { toast.error("أدخل اسمك واسم البقالة"); return; }
    if (f.phone.replace(/\D/g, "").length < 9) { toast.error("رقم الهاتف لازم يكون ٩ أرقام أو أكثر"); return; }
    let rate = Number(f.sarRate);
    if (f.region !== m.region && rate === (m.region === "north" ? 140 : 425)) rate = f.region === "north" ? 140 : 425;
    setState((st) => ({ ...st, merchant: { ...m, transferAccounts: f.transferAccounts.trim(), name: f.name.trim(), phone: f.phone, shop: f.shop.trim(), region: f.region, sarRate: rate > 0 ? rate : m.sarRate } }));
    done("تم حفظ بيانات المحل");
  };
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" dir="rtl" className="mx-auto max-h-[92vh] max-w-md overflow-y-auto rounded-t-3xl">
        <SheetHeader><SheetTitle className="text-start">الإعدادات</SheetTitle></SheetHeader>
        <div className="space-y-3 px-4 pb-6">
          <h3 className="text-sm font-bold">بيانات المحل</h3>
          <label className="block text-xs">اسم التاجر<Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
          <label className="block text-xs">رقم الهاتف<Input dir="ltr" inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></label>
          <label className="block text-xs">اسم البقالة<Input value={f.shop} onChange={(e) => setF({ ...f, shop: e.target.value })} /></label>
          <div className="grid grid-cols-2 gap-2">
            {([["north", "صنعاء · ريال قديم"], ["south", "عدن · ريال جديد"]] as const).map(([v, t]) => (
              <button key={v} type="button" onClick={() => setF({ ...f, region: v })} className={cn("rounded-xl border-2 p-2 text-xs font-semibold", f.region === v ? "border-primary bg-secondary" : "border-border")}>{t}</button>
            ))}
          </div>
          <label className="block text-xs">سعر الريال السعودي<Input inputMode="numeric" value={f.sarRate} onChange={(e) => setF({ ...f, sarRate: e.target.value })} /></label>
          <label className="block text-xs">حسابات وصرافات التحويل<textarea aria-label="حسابات وصرافات التحويل" rows={4} maxLength={2000} value={f.transferAccounts} onChange={e => setF({ ...f, transferAccounts: e.target.value })} className="mt-2 w-full rounded-md border border-input bg-background p-3 text-sm" /></label>
          <Button className="h-11 w-full" onClick={save}>حفظ</Button>

          <div className="mt-5 space-y-2 border-t pt-4">
            <details className="group rounded-2xl border bg-card">
              <summary className="cursor-pointer list-none p-3 text-sm font-bold text-primary">كيف تستخدم بُقشي؟</summary>
              <div className="px-2.5 pb-2.5"><UsageGuide /></div>
            </details>
            <details className="rounded-2xl border bg-card">
              <summary className="cursor-pointer list-none p-3 text-sm font-bold text-primary">عن بُقشي</summary>
              <div className="space-y-3 px-4 pb-4 text-sm leading-7 text-muted-foreground">
                <p>بُقشي يساعدك تدير بقالتك بسهولة وتتابع مبيعاتك وديون زبائنك ومخزونك من مكان واحد.</p>
                <ul className="list-disc space-y-1 pe-5">
                  <li>تسجيل المبيعات بالصوت أو الكتابة مع مراجعة قبل الحفظ.</li>
                  <li>متابعة سداد الزبائن والرصيد المتبقي على كل واحد.</li>
                  <li>معرفة الكمية المتبقية والأصناف التي قاربت على النفاد.</li>
                </ul>
              </div>
            </details>
          </div>

          <div className="mt-4 space-y-2 rounded-2xl border border-dashed p-3">
            <h3 className="text-sm font-bold">وضع التجربة</h3>
            <p className="text-xs text-muted-foreground">للتجربة والعرض فقط، ويُشال عند نزول التطبيق رسمياً.</p>
            <Button variant="outline" className="h-10 w-full" onClick={() => { if (confirm("سيتم استبدال بيانات المتجر الحالية ببضاعة تجريبية. متابعة؟")) { void signOutShop(); setState(demoState({ ...m, transferAccounts: m.transferAccounts?.trim() || "الكريمي: 3012456789\nالعمقي: 774512369" }), { local: true }); done("تم تحميل البضاعة التجريبية"); } }}>التبديل إلى المتجر التجريبي</Button>
            <Button variant="outline" className="h-10 w-full" onClick={() => { if (confirm("سيتم مسح كل الأصناف والزبائن والديون. متابعة؟")) { setState(emptyShop(m)); done("أصبح المتجر فارغاً"); } }}>التبديل إلى متجر فارغ</Button>
            <Button variant="ghost" className="h-10 w-full text-destructive hover:text-destructive" onClick={() => { if (confirm("سيتم حذف كل البيانات والعودة لشاشة البداية. متابعة؟")) { void signOutShop(); setState(emptyShop(null), { local: true }); onOpenChange(false); } }}>إعادة ضبط التطبيق بالكامل</Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
