import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Download, Loader2, MessageCircle } from "lucide-react";
import { useStore } from "@/lib/store";
import { currency, dayKey, dayReport, fmt, needsReorder, qfmt, stockLabel } from "@/lib/ledger";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import logo from "@/assets/buqshi_mark.png.asset.json";

export const Route = createFileRoute("/reports")({
  head: () => ({ meta: [
    { title: "التقارير — بُقشي" }, { name: "description", content: "تقرير يومي جاهز لمبيعات البقالة والديون والمخزون." },
    { property: "og:title", content: "التقارير — بُقشي" }, { property: "og:description", content: "تقرير يومي جاهز لمبيعات البقالة والديون والمخزون." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Reports,
});

const KIND = { sale: "مبيعة", payment: "سداد دين", restock: "بضاعة واصلة" } as const;

function Reports() {
  const s = useStore();
  const [day, setDay] = useState(() => dayKey(new Date()));
  const [busy, setBusy] = useState<"" | "pdf" | "share">("");
  const ref = useRef<HTMLDivElement>(null);
  if (!s.merchant) return null;
  const m = s.merchant;
  const cur = currency(m.region);
  const r = dayReport(s.log ?? [], day);
  const low = s.products.filter(needsReorder);
  const debts = s.customers.reduce((a, c) => a + c.balance, 0);
  const dateLabel = new Date(`${day}T12:00:00`).toLocaleDateString("ar-EG", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const fileName = `تقرير-${m.shop}-${day}.pdf`;

  const makePdf = async () => {
    const el = ref.current; if (!el) throw new Error("no report");
    const [{ toPng }, { jsPDF }] = await Promise.all([import("html-to-image"), import("jspdf")]);
    const png = await toPng(el, { pixelRatio: 2, backgroundColor: "#ffffff", skipFonts: true });
    const w = el.offsetWidth, h = el.offsetHeight;
    const pdf = new jsPDF({ unit: "px", format: [w, h], orientation: h > w ? "portrait" : "landscape", hotfixes: ["px_scaling"] });
    pdf.addImage(png, "PNG", 0, 0, w, h);
    return pdf;
  };
  const download = async () => {
    setBusy("pdf");
    try { (await makePdf()).save(fileName); toast.success("تم تحميل التقرير"); } catch (e) { console.error("pdf failed", e); toast.error("تعذر إنشاء ملف PDF"); } finally { setBusy(""); }
  };
  const summary = `تقرير ${m.shop} — ${dateLabel}\nالمبيعات: ${fmt(r.sales)} ${cur}\nكاش: ${fmt(r.cash)} · آجل: ${fmt(r.credit)}\nسداد ديون: ${fmt(r.collected)}\nمن السداد: تحويل ${fmt(r.transfers)} · نقد ${fmt(r.cashCollected)}\nإجمالي الديون بالسوق: ${fmt(debts)}\nأصناف تحتاج طلب: ${low.map((p) => p.name).join("، ") || "لا يوجد"}`;
  const share = async () => {
    setBusy("share");
    try {
      const file = new File([(await makePdf()).output("blob")], fileName, { type: "application/pdf" });
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: fileName, text: summary }); return; }
    } catch (e) { if ((e as Error).name === "AbortError") return; } finally { setBusy(""); }
    window.open(`https://wa.me/?text=${encodeURIComponent(summary)}`, "_blank", "noopener");
  };

  const Box = ({ label, value, tone }: { label: string; value: number; tone?: string }) => (
    <div className="rounded-2xl bg-secondary p-3"><p className="text-xs text-muted-foreground">{label}</p><p className={`mt-1 text-lg font-bold ${tone ?? ""}`}>{fmt(value)}</p></div>
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <h1 className="text-xl font-bold">تقرير اليوم</h1>
        <Input type="date" aria-label="اختر اليوم" value={day} max={dayKey(new Date())} onChange={(e) => e.target.value && setDay(e.target.value)} className="w-40" />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button className="h-11" onClick={() => void download()} disabled={!!busy}>{busy === "pdf" ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />} تحميل PDF</Button>
        <Button className="h-11 bg-[#25D366] text-white hover:bg-[#1fb457]" onClick={() => void share()} disabled={!!busy}>{busy === "share" ? <Loader2 className="size-4 animate-spin" /> : <MessageCircle className="size-4" />} إرسال بالواتساب</Button>
      </div>

      <div ref={ref} dir="rtl" className="space-y-4 rounded-3xl border bg-white p-4 text-foreground">
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 border-b pb-3">
          <img src={logo.url} alt="" className="size-12 object-contain" />
          <div className="min-w-0"><p className="truncate font-bold text-primary">{m.shop}</p><p className="text-xs text-muted-foreground">{dateLabel} · {cur}</p></div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Box label="مجموع المبيعات" value={r.sales} />
          <Box label="منها كاش" value={r.cash} tone="text-primary" />
          <Box label="منها آجل (دين)" value={r.credit} tone="text-accent-foreground" />
          <Box label="ديون تسددت" value={r.collected} tone="text-success" />
          <Box label="منها تحويلات" value={r.transfers} />
          <Box label="منها سداد نقدي" value={r.cashCollected} />
        </div>
        <div className="rounded-2xl bg-primary p-3 text-primary-foreground">
          <p className="text-xs opacity-80">الكاش اللي المفروض في الصندوق من عمليات اليوم</p>
          <p className="text-2xl font-bold">{fmt(r.cash + r.cashCollected)} {cur}</p>
        </div>
        <section>
          <h2 className="mb-1 text-sm font-bold">أكثر الأصناف بيعاً</h2>
          {r.top.length === 0 ? <p className="text-xs text-muted-foreground">ما في مبيعات مسجلة في هذا اليوم.</p> : (
            <ul className="divide-y text-sm">{r.top.map((t) => <li key={t.name + t.unit} className="flex justify-between py-1.5"><span>{t.name} · {qfmt(t.qty)} {t.unit}</span><b>{fmt(t.total)}</b></li>)}</ul>
          )}
        </section>
        <section>
          <h2 className="mb-1 text-sm font-bold">أصناف قربت تخلص ({low.length})</h2>
          {low.length === 0 ? <p className="text-xs text-muted-foreground">المخزون تمام.</p> : (
            <ul className="divide-y text-sm">{low.map((p) => <li key={p.id} className="flex justify-between py-1.5"><span>{p.name}</span><span className="text-muted-foreground">{stockLabel(p)}</span></li>)}</ul>
          )}
        </section>
        <section>
          <h2 className="mb-1 text-sm font-bold">عمليات اليوم ({r.entries.length})</h2>
          {r.entries.length === 0 ? <p className="text-xs text-muted-foreground">لا توجد عمليات.</p> : (
            <ul className="space-y-1.5 text-xs">{r.entries.map((e) => (
              <li key={e.id} className="rounded-xl border p-2">
                <div className="flex justify-between"><b>{KIND[e.kind]}{e.customer && ` · ${e.customer}`}</b><span className="text-muted-foreground">{new Date(e.date).toLocaleTimeString("ar-EG", { hour: "numeric", minute: "2-digit" })}</span></div>
                {e.items.length > 0 && <p className="mt-0.5 text-muted-foreground">{e.items.map((i) => `${qfmt(i.qty)} ${i.unit ?? ""} ${i.name}`).join("، ")}</p>}
                {e.kind !== "restock" && <p className="mt-0.5">{e.kind === "sale" ? `${fmt(e.total)} · كاش ${fmt(e.paid)} · آجل ${fmt(e.debt)}` : `${e.receipt ? "تحويل" : "دفع نقدي"} ${fmt(e.paid)}`}</p>}
              </li>
            ))}</ul>
          )}
        </section>
        <p className="border-t pt-2 text-center text-[10px] text-muted-foreground">إجمالي الديون بالسوق: {fmt(debts)} {cur} · بُقشي</p>
      </div>
    </div>
  );
}
