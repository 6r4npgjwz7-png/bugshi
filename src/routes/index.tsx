import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { TrendingUp, TrendingDown, Box, Wallet, HandCoins, AlertTriangle, Lightbulb, Send, Loader2 } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { useStore } from "@/lib/store";
import { daysLeft, fmt, needsReorder, currency, stockLabel } from "@/lib/ledger";
import { askAssistant } from "@/lib/ai.functions";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import ogShare from "@/assets/og-share.jpg.asset.json";

export const Route = createFileRoute("/")({
  head: () => {
    const t = "بُقشي إدارة ذكية لبقالتك";
    const d = "منصة ذكية تساعدك على إدارة بقالتك بمساعدة الذكاء الاصطناعي";
    const img = `https://bugshi.lovable.app${ogShare.url}`;
    return {
      meta: [
        { title: t },
        { name: "description", content: d },
        { property: "og:title", content: t },
        { property: "og:description", content: d },
        { property: "og:type", content: "website" },
        { property: "og:url", content: "https://bugshi.lovable.app/" },
        { property: "og:image", content: img },
        { property: "og:image:width", content: "1200" },
        { property: "og:image:height", content: "630" },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: t },
        { name: "twitter:description", content: d },
        { name: "twitter:image", content: img },
      ],
      links: [{ rel: "canonical", href: "https://bugshi.lovable.app/" }],
    };
  },
  component: Dashboard,
});

const SUGGESTIONS = ["ما أكثر المنتجات مبيعاً هذا الأسبوع؟", "من أكثر زبون عليه دين؟", "ماذا أطلب من المورد؟"];

function Dashboard() {
  const s = useStore();
  const ask = useServerFn(askAssistant);
  const [q, setQ] = useState("");
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  if (!s.merchant) return null;
  const growth = s.salesYesterday > 0 ? Math.round(((s.salesToday - s.salesYesterday) / s.salesYesterday) * 100) : 0;
  const reorder = s.products.filter(needsReorder);
  const debts = s.customers.reduce((a, c) => a + c.balance, 0);
  const cur = currency(s.merchant.region);
  const urgent = [...s.products].filter((p) => p.sold7d > 0).sort((a, b) => daysLeft(a) - daysLeft(b))[0];
  const stale = [...s.products].filter((p) => p.soldPrev7d > 0).sort((a, b) => a.sold7d / a.soldPrev7d - b.sold7d / b.soldPrev7d)[0];

  const send = async (question: string) => {
    if (!question.trim()) return;
    setQ(question); setBusy(true); setAnswer("");
    const snapshot = JSON.stringify({ عملة: cur, مبيعات_اليوم: s.salesToday, كاش_اليوم: s.cashToday, منتجات: s.products.map((p) => ({ الاسم: p.name, الوحدة: p.unit, السعر: p.price, ...(p.bulk ? { الوحدة_الكبيرة: p.bulk.unit, سعرها: p.bulk.price, فيها: p.bulk.size } : {}), المخزون: p.stock, مبيع_7أيام: p.sold7d, مبيع_الأسبوع_السابق: p.soldPrev7d })), زبائن: s.customers.map((c) => ({ الاسم: c.name, الدين: c.balance })) });
    try { const r = await ask({ data: { question, snapshot: snapshot.slice(0, 8000) } }); setAnswer("answer" in r && r.answer ? r.answer : r.error ?? ""); }
    catch { setAnswer("تعذر الاتصال بالمساعد"); } finally { setBusy(false); }
  };

  const Stat = ({ icon: I, value, label, tone }: { icon: typeof Box; value: string; label: string; tone?: string }) => (
    <div className="h-full rounded-3xl bg-card p-4 shadow-sm transition active:scale-[0.97] hover:ring-2 hover:ring-primary/30">
      <I className={`size-5 ${tone ?? "text-muted-foreground"}`} />
      <p className={`mt-2 text-2xl font-bold ${tone ?? ""}`}>{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{label}</p>
    </div>
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">مرحباً، {s.merchant.name} 👋</h1>
        <p className="mt-1 text-sm text-muted-foreground">إليك ملخصاً ذكياً لأداء {s.merchant.shop}</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Link to="/reports"><Stat icon={growth >= 0 ? TrendingUp : TrendingDown} value={`${growth >= 0 ? "↑" : "↓"} ${Math.abs(growth)}%`} label="المبيعات مقارنة بالأمس" tone={growth >= 0 ? "text-success" : "text-destructive"} /></Link>
        <Link to="/products" search={{ tab: "low" }}><Stat icon={Box} value={`${reorder.length} منتجات`} label="تحتاج إلى إعادة طلب" /></Link>
        <Link to="/debts"><Stat icon={HandCoins} value={fmt(debts)} label={`إجمالي الديون بالسوق · ${cur}`} tone="text-accent-foreground" /></Link>
        <Link to="/reports"><Stat icon={Wallet} value={fmt(s.cashToday)} label={`كاش اليوم · ${cur}`} tone="text-primary" /></Link>
      </div>
      <section className="space-y-3">
        <h2 className="font-bold">توصيات المساعد</h2>
        {urgent && (
          <div className="rounded-3xl border bg-card p-4">
            <p className="flex items-center gap-2 font-semibold"><AlertTriangle className="size-4 text-brand" />{urgent.name}</p>
            <p className="mt-2 text-sm leading-7">قد تنفد الكمية خلال {Math.max(1, Math.round(daysLeft(urgent)))} أيام بناءً على معدل السحب ({fmt(urgent.sold7d)} {urgent.unit} أسبوعياً، المتبقي {stockLabel(urgent)}). اطلب من المورد الآن.</p>
          </div>
        )}
        {stale && stale.sold7d < stale.soldPrev7d && (
          <div className="rounded-3xl border bg-card p-4">
            <p className="flex items-center gap-2 font-semibold"><Lightbulb className="size-4 text-primary" />فرصة لتحسين المبيعات</p>
            <p className="mt-2 text-sm leading-7">انخفضت مبيعات {stale.name} بنسبة {Math.round((1 - stale.sold7d / stale.soldPrev7d) * 100)}% مقارنة بالأسبوع السابق. جرّب عرضاً أو ضعه في مكان ظاهر.</p>
          </div>
        )}
      </section>
      <section className="rounded-3xl border bg-card p-4">
        <h2 className="font-bold">اسأل المساعد عن بقالتك</h2>
        <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); void send(q); }}>
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="مثلاً: ما أكثر المنتجات مبيعاً هذا الأسبوع؟" />
          <Button type="submit" size="icon" aria-label="إرسال" disabled={busy}>{busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4 -scale-x-100" />}</Button>
        </form>
        <div className="mt-3 flex flex-wrap gap-2">
          {SUGGESTIONS.map((x) => <button key={x} onClick={() => void send(x)} className="rounded-full bg-secondary px-3 py-1.5 text-xs text-secondary-foreground">{x}</button>)}
        </div>
        {answer && <div className="prose prose-sm mt-4 max-w-none rounded-2xl bg-muted p-3 text-sm leading-7"><ReactMarkdown>{answer}</ReactMarkdown></div>}
      </section>
    </div>
  );
}
