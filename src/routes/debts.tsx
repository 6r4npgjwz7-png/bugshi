import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Copy, MessageCircle } from "lucide-react";
import { useStore, setState } from "@/lib/store";
import { applyPayment, currency, customerStatement, fmt, paymentError } from "@/lib/ledger";
import { CustomerPayments, submissionsOptions } from "@/components/buqshi/CustomerPayments";
import { useQuery } from "@tanstack/react-query";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/debts")({
  head: () => ({ meta: [
    { title: "دفتر الديون — بُقشي" }, { name: "description", content: "أرصدة الزبائن وتفاصيل عملياتهم." },
    { property: "og:title", content: "دفتر الديون — بُقشي" }, { property: "og:description", content: "أرصدة الزبائن وتفاصيل عملياتهم." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Debts,
});

function Debts() {
  const s = useStore();
  const [openId, setOpenId] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const { data: submissions = [] } = useQuery(submissionsOptions);
  if (!s.merchant) return null;
  const cur = currency(s.merchant.region);
  const list = [...s.customers].sort((a, b) => b.balance - a.balance);
  const c = s.customers.find((x) => x.id === openId);
  const total = list.reduce((a, x) => a + x.balance, 0);
  const statement = c ? customerStatement(c, s.merchant.shop, s.merchant.region) : "";
  const copyStatement = async () => {
    try { await navigator.clipboard.writeText(statement); toast.success("تم نسخ كشف الحساب"); }
    catch { toast.error("تعذر النسخ، جرّب زر واتساب"); }
  };
  return (
    <div className="space-y-4">
      <div className="rounded-3xl bg-primary p-5 text-primary-foreground">
        <p className="text-sm opacity-80">إجمالي الديون بالسوق</p>
        <p className="mt-1 text-3xl font-bold">{fmt(total)} <span className="text-base font-normal">{cur}</span></p>
        <p className="mt-1 text-xs opacity-80">{list.filter((x) => x.balance > 0).length} زبائن عليهم ديون</p>
      </div>
      {list.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">لا يوجد زبائن بعد. سجّل أول مبيعة آجلة بالمايكروفون.</p>}
      <ul className="space-y-2">
        {list.map((x) => (
          <li key={x.id}>
            <button onClick={() => { setOpenId(x.id); setAmount(""); }} className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl bg-card p-3 text-start shadow-sm">
              <span className="flex size-10 items-center justify-center rounded-full bg-secondary font-bold text-secondary-foreground">{x.name.charAt(0)}</span>
              <span className="min-w-0"><span className="block truncate font-semibold">{x.name}</span><span className="text-xs text-muted-foreground">{x.txns.length} عمليات{submissions.some(i => i.customer_id === x.id && i.status === "pending") && <span className="ms-2 font-bold text-primary">سند بانتظار المراجعة</span>}</span></span>
              <span className={x.balance > 0 ? "font-bold text-accent-foreground" : "text-sm text-success"}>{x.balance > 0 ? fmt(x.balance) : "مسدد"}</span>
            </button>
          </li>
        ))}
      </ul>
      <Sheet open={!!c} onOpenChange={(o) => !o && setOpenId(null)}>
        <SheetContent side="bottom" dir="rtl" className="mx-auto max-h-[90vh] max-w-md overflow-y-auto rounded-t-3xl">
          {c && (<>
            <SheetHeader><SheetTitle className="text-start">{c.name}</SheetTitle></SheetHeader>
            <div className="space-y-4 px-4 pb-6">
              <div className="rounded-2xl bg-accent p-4 text-accent-foreground"><p className="text-xs">الرصيد المستحق</p><p className="text-2xl font-bold">{fmt(c.balance)} {cur}</p></div>
              <div className="grid grid-cols-2 gap-2">
                <Button type="button" variant="outline" className="h-11" onClick={() => void copyStatement()}><Copy className="size-4" /> نسخ الكشف</Button>
                <Button type="button" className="h-11" onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(statement)}`, "_blank", "noopener,noreferrer")}><MessageCircle className="size-4" /> إرسال واتساب</Button>
              </div>
              <p className="-mt-2 text-center text-[11px] leading-5 text-muted-foreground">يشمل الكشف كل العمليات والرصيد المتبقي، ويمكنك نسخه أو فتحه في واتساب.</p>
              <form className="flex gap-2" onSubmit={(e) => {
                e.preventDefault();
                try { setState((st) => applyPayment(st, c.id, Number(amount))); setAmount(""); toast.success("تم تسجيل السداد"); }
                catch (error) { toast.error(error instanceof Error ? error.message : "تعذر تسجيل السداد"); }
              }}>
                <Input inputMode="numeric" placeholder="مبلغ السداد" value={amount} onChange={(e) => setAmount(e.target.value)} />
                <Button type="submit" disabled={!!paymentError(s, c.id, Number(amount))}>تأكيد السداد</Button>
              </form>
              {(amount || c.balance <= 0) && paymentError(s, c.id, Number(amount)) && <p role="alert" className="text-xs text-destructive">{paymentError(s, c.id, Number(amount))}</p>}
              <CustomerPayments key={c.id} customer={c} merchant={s.merchant} />
              <h3 className="font-semibold">العمليات</h3>
              {c.txns.length === 0 && <p className="text-sm text-muted-foreground">رصيد سابق بدون تفاصيل.</p>}
              <ul className="space-y-2">
                {c.txns.map((t) => (
                  <li key={t.id} className="rounded-2xl border p-3 text-sm">
                    <div className="flex justify-between"><span className="font-semibold">{t.kind === "sale" ? "مبيعة" : "سداد"}</span><span className="text-xs text-muted-foreground">{new Date(t.date).toLocaleDateString("ar-EG")}</span></div>
                    {t.items.map((i, k) => <p key={k} className="text-muted-foreground">{i.qty} {i.unit ?? "×"} {i.name} — {fmt(i.qty * i.price)}</p>)}
                    <p className="mt-1">{t.kind === "sale" ? <>كاش {fmt(t.paid)} · <span className="font-semibold text-accent-foreground">آجل {fmt(t.debt)}</span></> : <span className="font-semibold text-success">دفع {fmt(t.paid)}</span>}</p>
                    {t.receipt && <p className="mt-1 text-xs text-muted-foreground">سند تحويل: {t.receipt.provider} · رقم العملية {t.receipt.reference}</p>}
                  </li>
                ))}
              </ul>
            </div>
          </>)}
        </SheetContent>
      </Sheet>
    </div>
  );
}
