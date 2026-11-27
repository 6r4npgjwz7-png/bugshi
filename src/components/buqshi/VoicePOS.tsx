import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Mic, Square, Loader2, Trash2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { parseSale, transcribeVoice } from "@/lib/ai.functions";
import { useStore, setState } from "@/lib/store";
import { applySale, findProduct, fmt, saleTotal, type Sale } from "@/lib/ledger";
import { cn } from "@/lib/utils";

const EXAMPLE = "سجل على أبو صقر قطمة رز الشعلان بـ 32 ألف وخمس علب تونة، دفع 20 ألف كاش والباقي آجل";


export function VoicePOS({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const s = useStore();
  const parse = useServerFn(parseSale);
  const [text, setText] = useState("");
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sale, setSale] = useState<Sale | null>(null);
  const transcribe = useServerFn(transcribeVoice);
  const [transcribing, setTranscribing] = useState(false);
  const rec = useRef<MediaRecorder | null>(null);

  useEffect(() => { if (!open) { if (rec.current?.state === "recording") rec.current.stop(); setSale(null); setText(""); } }, [open]);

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

  const analyze = async () => {
    if (!text.trim()) return;
    setBusy(true);
    try {
      const res = await parse({ data: { text, products: s.products.map((p) => ({ name: p.name, price: p.price })), customers: s.customers.map((c) => c.name) } });
      if ("error" in res) { toast.error(res.error); return; }
      setSale({ customer: res.sale.customer, paid: res.sale.paid, items: res.sale.items.map((i) => { const p = findProduct(s.products, i.name); return { name: p?.name ?? i.name, qty: i.qty, price: i.price || p?.price || 0, productId: p?.id }; }) });
    } catch { toast.error("تعذر التحليل، حاول مرة أخرى"); } finally { setBusy(false); }
  };

  const confirm = () => {
    if (!sale) return;
    if (sale.items.some((i) => !i.productId && i.price <= 0)) { toast.error("حدد سعر الأصناف الجديدة"); return; }
    setState((st) => applySale(st, sale));
    toast.success("تم قيد المبيعة وتحديث المخزون");
    onOpenChange(false);
  };

  const cur = s.merchant?.region === "south" ? "ر.ي" : "ر.ي";
  const total = sale ? saleTotal(sale) : 0;
  const debt = Math.max(0, total - (sale?.paid ?? 0));
  const upd = (i: number, k: "qty" | "price", v: number) => sale && setSale({ ...sale, items: sale.items.map((it, j) => (j === i ? { ...it, [k]: v } : it)) });

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" dir="rtl" className="mx-auto max-h-[92vh] max-w-md overflow-y-auto rounded-t-3xl">
        <SheetHeader><SheetTitle className="text-start">المحاسب الصوتي</SheetTitle></SheetHeader>
        {!sale ? (
          <div className="space-y-4 px-4 pb-6">
            <div className="flex flex-col items-center gap-2 py-2">
              <button onClick={() => void toggleMic()} disabled={transcribing} aria-label={listening ? "إيقاف التسجيل" : "ابدأ التسجيل"} className={cn("flex size-24 items-center justify-center rounded-full bg-brand text-brand-foreground shadow-lg transition", listening && "animate-pulse ring-8 ring-brand/30")}>
                {transcribing ? <Loader2 className="size-10 animate-spin" /> : listening ? <Square className="size-9" /> : <Mic className="size-10" />}
              </button>
              <p className="text-sm text-muted-foreground">{transcribing ? "جاري تحويل صوتك إلى كلام..." : listening ? "أسمعك... تكلم بطبيعتك ثم اضغط للإيقاف" : "اضغط وتكلم، أو اكتب الجملة"}</p>
            </div>
            <Textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder={EXAMPLE} />
            {!text && <button className="text-xs text-primary underline" onClick={() => setText(EXAMPLE)}>جرّب المثال</button>}
            <Button className="h-12 w-full text-base" disabled={!text.trim() || busy} onClick={analyze}>
              {busy ? <Loader2 className="size-5 animate-spin" /> : <Sparkles className="size-5" />} حلّل الجملة
            </Button>
          </div>
        ) : (
          <div className="space-y-4 px-4 pb-6">
            <div className="space-y-1.5"><label className="text-xs text-muted-foreground">الزبون (اتركه فارغاً للبيع النقدي)</label><Input value={sale.customer} onChange={(e) => setSale({ ...sale, customer: e.target.value })} /></div>
            <div className="space-y-2">
              {sale.items.map((it, i) => (
                <div key={i} className="rounded-2xl border bg-card p-3">
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                    <p className="truncate font-semibold">{it.name} {!it.productId && <Badge className="ms-1 bg-accent text-accent-foreground">صنف جديد</Badge>}</p>
                    <button aria-label="حذف" onClick={() => setSale({ ...sale, items: sale.items.filter((_, j) => j !== i) })}><Trash2 className="size-4 text-muted-foreground" /></button>
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
                    <label>الكمية<Input inputMode="numeric" value={it.qty} onChange={(e) => upd(i, "qty", Number(e.target.value) || 0)} /></label>
                    <label>سعر الوحدة<Input inputMode="numeric" value={it.price} onChange={(e) => upd(i, "price", Number(e.target.value) || 0)} /></label>
                    <div className="flex flex-col justify-end"><span className="text-muted-foreground">المجموع</span><span className="py-2 font-bold">{fmt(it.qty * it.price)}</span></div>
                  </div>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-2 rounded-2xl bg-secondary p-3 text-center">
              <div><p className="text-xs text-muted-foreground">الإجمالي</p><p className="font-bold">{fmt(total)}</p></div>
              <div><p className="text-xs text-muted-foreground">كاش</p><Input className="h-8 text-center" inputMode="numeric" value={sale.paid} onChange={(e) => setSale({ ...sale, paid: Number(e.target.value) || 0 })} /></div>
              <div><p className="text-xs text-muted-foreground">آجل (دين)</p><p className="font-bold text-accent-foreground">{fmt(debt)}</p></div>
            </div>
            {debt > 0 && !sale.customer.trim() && <p className="text-xs text-destructive">حدد اسم الزبون لقيد الدين</p>}
            <Button className="h-12 w-full text-base" disabled={sale.items.length === 0 || (debt > 0 && !sale.customer.trim())} onClick={confirm}>تأكيد وقيد المبيعة · {fmt(total)} {cur}</Button>
            <Button variant="ghost" className="w-full" onClick={() => setSale(null)}>رجوع للتعديل</Button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
