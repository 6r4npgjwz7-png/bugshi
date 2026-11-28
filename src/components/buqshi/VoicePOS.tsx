import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Mic, Square, Loader2, Trash2, Sparkles, ShoppingCart, HandCoins, PackagePlus, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { parsePayment, parseRestock, parseSale, transcribeVoice } from "@/lib/ai.functions";
import { useStore, setState } from "@/lib/store";
import { applyPayment, applyRestock, applySale, bagsOf, currency, findProduct, fmt, matchProduct, norm, pickUnit, saleTotal, unitOptions, type Product, type RestockItem, type Sale } from "@/lib/ledger";
import { cn } from "@/lib/utils";

type Mode = "sale" | "payment" | "restock";
type ReviewItem = Sale["items"][number] & { candidates?: Product[] | undefined; priceConfirmed?: boolean | undefined };
type ReviewSale = Omit<Sale, "items"> & { items: ReviewItem[] };
const MODES = [
  { id: "sale" as const, title: "بيع", sub: "كاش أو دين على زبون", icon: ShoppingCart, example: "سجل على أبو صقر 2 كيلو رز الشعلان وخمس علب تونة، دفع 3 آلاف والباقي آجل" },
  { id: "payment" as const, title: "تسديد دين", sub: "زبون سدد من اللي عليه", icon: HandCoins, example: "أبو صقر سدد عشرة آلاف" },
  { id: "restock" as const, title: "إضافة بضاعة", sub: "بضاعة وصلت للمحل", icon: PackagePlus, example: "وصلني قطمتين رز الشعلان وكرتون تونة" },
];

const Num = ({ label, value, onChange }: { label: string; value: number | string; onChange: (v: string) => void }) => (
  <label className="text-xs">{label}<Input inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} /></label>
);

export function VoicePOS({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const s = useStore();
  const parse = useServerFn(parseSale);
  const parsePay = useServerFn(parsePayment);
  const parseStock = useServerFn(parseRestock);
  const transcribe = useServerFn(transcribeVoice);
  const [mode, setMode] = useState<Mode | null>(null);
  const [text, setText] = useState("");
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [sale, setSale] = useState<ReviewSale | null>(null);
  const [pay, setPay] = useState<{ customerId: string; amount: number } | null>(null);
  const [stock, setStock] = useState<RestockItem[] | null>(null);
  const rec = useRef<MediaRecorder | null>(null);

  const reset = () => { setSale(null); setPay(null); setStock(null); setText(""); };
  useEffect(() => { if (!open) { if (rec.current?.state === "recording") rec.current.stop(); reset(); setMode(null); } }, [open]);

  const toggleMic = async () => {
    if (rec.current?.state === "recording") { rec.current.stop(); return; }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") { toast.error("المتصفح لا يدعم التسجيل الصوتي، اكتب الجملة بدلاً من ذلك"); return; }
    let stream: MediaStream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch { toast.error("اسمح للتطبيق باستخدام المايكروفون. إن كنت في المعاينة افتح التطبيق في نافذة مستقلة."); return; }
    const mime = ["audio/webm", "audio/mp4", "audio/ogg"].find((m) => MediaRecorder.isTypeSupported(m)) ?? "";
    const r = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
    const chunks: Blob[] = [];
    r.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    r.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      setListening(false);
      const type = r.mimeType || "audio/webm";
      const blob = new Blob(chunks, { type });
      if (blob.size < 4000) { toast.error("التسجيل قصير جداً"); return; }
      const fd = new FormData();
      fd.append("audio", new File([blob], `voice.${type.includes("mp4") ? "mp4" : type.includes("ogg") ? "ogg" : "webm"}`, { type: type.split(";")[0] ?? type }));
      setTranscribing(true);
      try { const res = await transcribe({ data: fd }); if ("error" in res && res.error) toast.error(res.error); else if ("text" in res) setText((t) => (t ? t + " " : "") + res.text); }
      catch { toast.error("تعذر تحويل الصوت إلى نص"); } finally { setTranscribing(false); }
    };
    rec.current = r; r.start(); setListening(true);
  };

  const productsCtx = s.products.map((p) => ({ name: p.name, unit: p.unit, price: p.price, ...(p.bulk ? { bulkUnit: p.bulk.unit, bulkPrice: p.bulk.price } : {}), bags: bagsOf(p).map((b) => `${b.unit} ${b.size} ${p.unit} بسعر ${b.price}`) }));

  const analyze = async () => {
    if (!text.trim() || !mode) return;
    setBusy(true);
    try {
      if (mode === "sale") {
        const res = await parse({ data: { text, products: productsCtx, customers: s.customers.map((c) => c.name) } });
        if ("error" in res) { toast.error(res.error); return; }
        setSale({ customer: res.sale.customer, paid: res.sale.paid, items: res.sale.items.map((i): ReviewItem => {
          const match = matchProduct(s.products, i.name);
          const p = match.product;
          if (!p) return { name: i.name, qty: i.qty, price: i.price, unit: i.unit || "حبة", size: 1, candidates: match.candidates, priceConfirmed: true };
          const u = pickUnit(p, i.unit);
          const price = i.price || u.price;
          return { name: p.name, qty: i.qty, price, unit: u.unit, size: u.size, productId: p.id, priceConfirmed: price === u.price };
        }) });
      } else if (mode === "payment") {
        const res = await parsePay({ data: { text, customers: s.customers.map((c) => c.name) } });
        if ("error" in res) { toast.error(res.error); return; }
        const c = s.customers.find((x) => norm(x.name) === norm(res.payment.customer)) ?? s.customers.find((x) => norm(x.name).includes(norm(res.payment.customer)) && res.payment.customer.trim());
        setPay({ customerId: c?.id ?? "", amount: res.payment.amount });
      } else {
        const res = await parseStock({ data: { text, products: productsCtx } });
        if ("error" in res) { toast.error(res.error); return; }
        const merged: RestockItem[] = [];
        for (const r of res.items.map((i): RestockItem => {
          const p = findProduct(s.products, i.name);
          if (p) { const u = pickUnit(p, i.unit); return { name: p.name, qty: i.qty, inBulk: u.size > 1, size: u.size, productId: p.id, unit: p.unit, price: i.price > 0 ? i.price : p.price }; }
          return { name: i.name, qty: i.qty, inBulk: false, unit: "حبة", price: i.price > 0 ? i.price : 0 };
        })) {
          const same = merged.find((m) => norm(m.name) === norm(r.name) && m.inBulk === r.inBulk && (m.size ?? 0) === (r.size ?? 0));
          if (same) same.qty += r.qty; else merged.push(r);
        }
        setStock(merged);
      }
    } catch { toast.error("تعذر التحليل، حاول مرة أخرى"); } finally { setBusy(false); }
  };

  const done = (msg: string) => { toast.success(msg); onOpenChange(false); };
  const cur = s.merchant ? currency(s.merchant.region) : "";

  const unitToggle = (p: Product, active: string, pick: (u: { unit: string; price: number; size: number }) => void) => unitOptions(p).length > 1 && (
    <div className="flex gap-1">
      {unitOptions(p).map((o) => (
        <button key={o.unit} type="button" onClick={() => pick(o)} className={cn("rounded-full border px-3 py-1 text-xs", active === o.unit ? "border-primary bg-primary text-primary-foreground" : "bg-card")}>{o.unit}</button>
      ))}
    </div>
  );

  const body = () => {
    if (!mode) return (
      <div className="space-y-3 px-4 pb-6">
        <p className="text-sm text-muted-foreground">أيش تبغى تسجّل؟</p>
        {MODES.map((m) => { const locked = m.id === "sale" && s.products.length === 0; return (
          <button key={m.id} disabled={locked} onClick={() => setMode(m.id)} className="grid w-full grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-2xl border-2 bg-card p-4 text-start transition active:scale-[0.98] hover:border-primary disabled:opacity-50 disabled:hover:border-border">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-secondary text-primary"><m.icon className="size-6" /></span>
            <span className="min-w-0"><span className="block font-bold">{m.title}</span><span className="block text-xs text-muted-foreground">{locked ? "أضف بضاعتك أول عشان تقدر تبيع" : m.sub}</span></span>
          </button>
        ); })}
      </div>
    );

    if (sale) {
      const total = saleTotal(sale); const debt = Math.max(0, total - sale.paid);
      const upd = (i: number, patch: Partial<ReviewItem>) => setSale({ ...sale, items: sale.items.map((it, j) => (j === i ? { ...it, ...patch } : it)) });
      const storedPrice = (it: ReviewItem) => {
        const p = it.productId ? s.products.find((x) => x.id === it.productId) : undefined;
        return p ? (unitOptions(p).find((o) => o.unit === it.unit && o.size === it.size)?.price ?? p.price) : undefined;
      };
      const invalid = sale.items.some((it) => !it.productId && !it.createNew || it.qty <= 0 || it.price <= 0 || (storedPrice(it) !== undefined && storedPrice(it) !== it.price && !it.priceConfirmed));
      const confirm = () => {
        if (invalid) { toast.error("حدد المنتج والكمية والسعر، وأكد أي سعر مختلف"); return; }
        setState((st) => applySale(st, sale)); done("تم قيد المبيعة وتحديث المخزون");
      };
      return (
        <div className="space-y-4 px-4 pb-6">
          <div className="space-y-1.5"><label className="text-xs text-muted-foreground">الزبون (اتركه فارغاً للبيع النقدي)</label><Input value={sale.customer} onChange={(e) => setSale({ ...sale, customer: e.target.value })} /></div>
          {sale.items.map((it, i) => {
            const p = it.productId ? s.products.find((x) => x.id === it.productId) : undefined;
            const listed = storedPrice(it);
            const differentPrice = listed !== undefined && listed !== it.price;
            const options = it.candidates?.length ? it.candidates : s.products;
            return (
              <div key={i} className="space-y-2 rounded-2xl border bg-card p-3">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                  <p className="truncate font-semibold">{it.name} {it.createNew && <Badge className="ms-1 bg-accent text-accent-foreground">منتج جديد</Badge>}</p>
                  <button aria-label="حذف" onClick={() => setSale({ ...sale, items: sale.items.filter((_, j) => j !== i) })}><Trash2 className="size-4 text-muted-foreground" /></button>
                </div>
                {!p && !it.createNew && (
                  <div className="space-y-2 rounded-xl bg-secondary p-3">
                    <p className="text-xs leading-5">{it.candidates?.length ? "الاسم غير محدد. اختر المنتج المقصود ولم يتم اختيار أي نوع تلقائياً:" : "لم أجد تطابقاً واضحاً. اختر منتجاً موجوداً أو أضفه كمنتج جديد:"}</p>
                    <select aria-label={`اختر المنتج للصنف ${it.name}`} className="h-10 w-full rounded-md border bg-background px-3 text-sm" value="" onChange={(e) => {
                      const chosen = s.products.find((x) => x.id === e.target.value);
                      if (!chosen) return;
                      const u = pickUnit(chosen, it.unit);
                      upd(i, { name: chosen.name, productId: chosen.id, unit: u.unit, size: u.size, price: it.price > 0 ? it.price : u.price, priceConfirmed: it.price <= 0 || it.price === u.price, candidates: [], createNew: false });
                    }}>
                      <option value="">اختر المنتج</option>
                      {options.map((x) => <option key={x.id} value={x.id}>{x.name} — {fmt(x.price)}</option>)}
                    </select>
                    <Button type="button" variant="outline" size="sm" className="w-full" onClick={() => upd(i, { createNew: true, candidates: [], priceConfirmed: true })}>إضافة «{it.name}» كمنتج جديد</Button>
                  </div>
                )}
                {it.createNew && <button type="button" className="text-xs text-primary underline" onClick={() => upd(i, { createNew: false, candidates: matchProduct(s.products, it.name).candidates })}>اختيار منتج موجود بدلاً منه</button>}
                {p && unitToggle(p, it.unit, (o) => upd(i, { unit: o.unit, price: o.price, size: o.size, priceConfirmed: true }))}
                <div className="grid grid-cols-3 gap-2">
                  <Num label={`الكمية (${it.unit})`} value={it.qty} onChange={(v) => upd(i, { qty: Number(v) || 0 })} />
                  <Num label={`سعر ال${it.unit}`} value={it.price} onChange={(v) => upd(i, { price: Number(v) || 0, priceConfirmed: listed !== undefined && Number(v) === listed })} />
                  <div className="flex flex-col justify-end text-xs"><span className="text-muted-foreground">المجموع</span><span className="py-2 font-bold">{fmt(it.qty * it.price)}</span></div>
                </div>
                {(it.qty <= 0 || it.price <= 0) && <p className="text-xs text-destructive">الكمية والسعر يجب أن يكونا أكبر من صفر</p>}
                {differentPrice && (
                  <div className="space-y-2 rounded-xl border border-accent bg-accent/10 p-3 text-xs leading-5">
                    <p>السعر المسجل هو <b>{fmt(listed)} {cur}</b>، والمذكور لهذه العملية <b>{fmt(it.price)} {cur}</b>. لن يتغير سعر المنتج في المخزون.</p>
                    {it.priceConfirmed ? <p className="font-semibold text-primary">تم تأكيد سعر هذه العملية فقط.</p> : (
                      <div className="flex flex-wrap gap-2">
                        <Button type="button" size="sm" onClick={() => upd(i, { priceConfirmed: true })}>تأكيد {fmt(it.price)} لهذه العملية</Button>
                        <Button type="button" size="sm" variant="outline" onClick={() => upd(i, { price: listed, priceConfirmed: true })}>استخدام السعر المسجل</Button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
          <div className="grid grid-cols-3 gap-2 rounded-2xl bg-secondary p-3 text-center">
            <div><p className="text-xs text-muted-foreground">الإجمالي</p><p className="font-bold">{fmt(total)}</p></div>
            <div><p className="text-xs text-muted-foreground">كاش</p><Input className="h-8 text-center" inputMode="numeric" value={sale.paid} onChange={(e) => setSale({ ...sale, paid: Number(e.target.value) || 0 })} /></div>
            <div><p className="text-xs text-muted-foreground">آجل (دين)</p><p className="font-bold text-accent-foreground">{fmt(debt)}</p></div>
          </div>
          {debt > 0 && !sale.customer.trim() && <p className="text-xs text-destructive">حدد اسم الزبون لقيد الدين</p>}
          {invalid && <p className="text-xs text-destructive">راجع كل صنف: حدد المنتج والكمية والسعر وأكد اختلاف السعر إن وجد.</p>}
          <Button className="h-12 w-full text-base" disabled={sale.items.length === 0 || invalid || (debt > 0 && !sale.customer.trim())} onClick={confirm}>تأكيد وقيد المبيعة · {fmt(total)} {cur}</Button>
          <Button variant="ghost" className="w-full" onClick={() => setSale(null)}>رجوع للتعديل</Button>
        </div>
      );
    }

    if (pay) {
      const c = s.customers.find((x) => x.id === pay.customerId);
      return (
        <div className="space-y-4 px-4 pb-6">
          <label className="block space-y-1.5 text-xs text-muted-foreground">الزبون
            <select className="block h-10 w-full rounded-md border bg-background px-3 text-sm text-foreground" value={pay.customerId} onChange={(e) => setPay({ ...pay, customerId: e.target.value })}>
              <option value="">اختر الزبون</option>
              {s.customers.map((x) => <option key={x.id} value={x.id}>{x.name} — عليه {fmt(x.balance)}</option>)}
            </select>
          </label>
          <Num label="المبلغ المسدد" value={pay.amount} onChange={(v) => setPay({ ...pay, amount: Number(v) || 0 })} />
          {c && <p className="rounded-2xl bg-secondary p-3 text-sm">الباقي على {c.name} بعد السداد: <b>{fmt(Math.max(0, c.balance - pay.amount))} {cur}</b></p>}
          <Button className="h-12 w-full text-base" disabled={!c || pay.amount <= 0} onClick={() => { setState((st) => applyPayment(st, pay.customerId, pay.amount)); done("تم تسجيل السداد"); }}>تأكيد السداد · {fmt(pay.amount)} {cur}</Button>
          <Button variant="ghost" className="w-full" onClick={() => setPay(null)}>رجوع للتعديل</Button>
        </div>
      );
    }

    if (stock) {
      const upd = (i: number, patch: Partial<RestockItem>) => setStock(stock.map((it, j) => (j === i ? { ...it, ...patch } : it)));
      const invalid = stock.some((i) => !i.productId && (i.price <= 0 || (i.bulk && (i.bulk.price <= 0 || i.bulk.size <= 0))));
      return (
        <div className="space-y-3 px-4 pb-6">
          {stock.map((it, i) => {
            const p = it.productId ? s.products.find((x) => x.id === it.productId) : undefined;
            const shown = p ? (unitOptions(p).find((o) => o.size === (it.size ?? (it.inBulk ? p.bulk?.size : 1)))?.unit ?? p.unit) : it.inBulk ? (it.bulk?.unit ?? "") : it.unit;
            return (
              <div key={i} className="space-y-2 rounded-2xl border bg-card p-3">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                  <p className="truncate font-semibold">{it.name} {!p && <Badge className="ms-1 bg-accent text-accent-foreground">صنف جديد</Badge>}</p>
                  <button aria-label="حذف" onClick={() => setStock(stock.filter((_, j) => j !== i))}><Trash2 className="size-4 text-muted-foreground" /></button>
                </div>
                {p ? unitToggle(p, shown, (o) => upd(i, { inBulk: o.size > 1, size: o.size })) : null}
                {!p && (
                  <div className="space-y-2 rounded-xl bg-muted p-2">
                    <p className="text-xs text-muted-foreground">منتج جديد، حدد سعره وكميته ويتسجل في المخزون</p>
                    <Num label="السعر" value={it.price} onChange={(v) => upd(i, { price: Number(v) || 0 })} />
                  </div>
                )}
                <Num label="الكمية الواصلة" value={it.qty} onChange={(v) => upd(i, { qty: Number(v) || 0 })} />
              </div>
            );
          })}
          {invalid && <p className="text-xs text-destructive">اكتب أسعار الأصناف الجديدة</p>}
          <Button className="h-12 w-full text-base" disabled={stock.length === 0 || invalid} onClick={() => { setState((st) => applyRestock(st, stock)); done("تمت إضافة البضاعة للمخزون"); }}>تأكيد وإضافة للمخزون</Button>
          <Button variant="ghost" className="w-full" onClick={() => setStock(null)}>رجوع للتعديل</Button>
        </div>
      );
    }

    const m = MODES.find((x) => x.id === mode)!;
    return (
      <div className="space-y-4 px-4 pb-6">
        <button className="flex items-center gap-1 text-xs text-muted-foreground" onClick={() => { setMode(null); setText(""); }}><ArrowRight className="size-3" /> تغيير نوع العملية</button>
        <div className="flex flex-col items-center gap-2 py-2">
          <button onClick={() => void toggleMic()} disabled={transcribing} aria-label={listening ? "إيقاف التسجيل" : "ابدأ التسجيل"} className={cn("flex size-24 items-center justify-center rounded-full bg-brand text-brand-foreground shadow-lg transition", listening && "animate-pulse ring-8 ring-brand/30")}>
            {transcribing ? <Loader2 className="size-10 animate-spin" /> : listening ? <Square className="size-9" /> : <Mic className="size-10" />}
          </button>
          <p className="text-sm text-muted-foreground">{transcribing ? "جاري تحويل صوتك إلى كلام..." : listening ? "أسمعك... تكلم بطبيعتك ثم اضغط للإيقاف" : "اضغط وتكلم، أو اكتب الجملة"}</p>
        </div>
        <div className="rounded-2xl bg-secondary p-3 text-sm"><p className="text-xs text-muted-foreground">قل مثلاً:</p><p className="mt-1">«{m.example}»</p></div>
        <Textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="الكلام يظهر هنا، وتقدر تكتب بنفسك" />
        {!text && <button className="text-xs text-primary underline" onClick={() => setText(m.example)}>جرّب المثال</button>}
        <Button className="h-12 w-full text-base" disabled={!text.trim() || busy} onClick={analyze}>
          {busy ? <Loader2 className="size-5 animate-spin" /> : <Sparkles className="size-5" />} حلّل الجملة
        </Button>
      </div>
    );
  };

  const title = mode ? `${MODES.find((x) => x.id === mode)!.title} بالصوت` : "المحاسب الصوتي";
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" dir="rtl" className="mx-auto max-h-[92vh] max-w-md overflow-y-auto rounded-t-3xl">
        <SheetHeader><SheetTitle className="text-start">{title}</SheetTitle></SheetHeader>
        {body()}
      </SheetContent>
    </Sheet>
  );
}
