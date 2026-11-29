import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Camera, Loader2, ScanText } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { readReceipt } from "@/lib/ai.functions";
import { applyPayment, currency, fmt, paymentError, type Customer, type Receipt } from "@/lib/ledger";
import { setState, useStore } from "@/lib/store";

const blank: Receipt = { reference: "", provider: "", currency: "", date: "", sender: "", recipient: "" };

async function receiptImage(file: File): Promise<string> {
  if (!file.type.startsWith("image/") || file.size > 15_000_000) throw new Error("اختر صورة سند لا تتجاوز ١٥ ميجابايت");
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("تعذر تجهيز الصورة");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.88);
  } finally { URL.revokeObjectURL(url); }
}

export function ReceiptPayment({ customer, onClose }: { customer: Customer; onClose: () => void }) {
  const s = useStore();
  const read = useServerFn(readReceipt);
  const [image, setImage] = useState("");
  const [receipt, setReceipt] = useState<Receipt>(blank);
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [verified, setVerified] = useState(false);
  const cur = currency(s.merchant?.region ?? "north");
  const error = paymentError(s, customer.id, Number(amount), receipt);
  const edit = (patch: Partial<Receipt>) => { setReceipt((r) => ({ ...r, ...patch })); setVerified(false); };

  const analyze = async () => {
    if (!image) return;
    setBusy(true); setVerified(false);
    try {
      const result = await read({ data: { image } });
      if ("error" in result) { toast.error(result.error); return; }
      const { amount: value, ...details } = result.receipt;
      setReceipt(details);
      setAmount(details.currency === "YER" && value !== null ? String(value) : "");
      if (details.currency !== "YER") toast.info("راجع العملة وأدخل مبلغ التسديد بعملة الدين؛ لم نحول المبلغ تلقائياً");
    } catch { toast.error("تعذر قراءة السند؛ يمكنك كتابة بياناته بعد التحقق بنفسك"); }
    finally { setBusy(false); }
  };

  return <div className="space-y-3 rounded-2xl border bg-card p-3">
    <h3 className="font-semibold">تسديد بسند تحويل — {customer.name}</h3>
    <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed p-3 text-sm text-primary">
      <Camera className="size-5" /> تصوير أو اختيار السند
      <input aria-label="صورة سند التحويل" type="file" accept="image/*" className="sr-only" disabled={busy} onChange={async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setBusy(true); setVerified(false); setReceipt(blank); setAmount(""); setImage("");
        try { setImage(await receiptImage(file)); }
        catch (error) { toast.error(error instanceof Error ? error.message : "تعذر فتح الصورة"); }
        finally { setBusy(false); }
      }} />
    </label>
    {image && <img src={image} alt="سند التحويل للمراجعة" className="max-h-64 w-full rounded-xl object-contain" />}
    <p className="text-xs leading-5 text-muted-foreground">عند قراءة السند تُرسل صورته إلى خدمة الذكاء الاصطناعي. لا نحفظ الصورة في دفتر بُقشي؛ نحتفظ ببيانات السداد فقط.</p>
    <Button variant="outline" className="w-full" disabled={!image || busy} onClick={() => void analyze()}>{busy ? <Loader2 className="size-4 animate-spin" /> : <ScanText className="size-4" />} قراءة بيانات السند</Button>
    <div className="grid grid-cols-2 gap-2">
      <label className="text-xs">الشبكة أو البنك<Input value={receipt.provider} onChange={(e) => edit({ provider: e.target.value })} /></label>
      <label className="text-xs">رقم العملية<Input value={receipt.reference} onChange={(e) => edit({ reference: e.target.value })} /></label>
      <label className="text-xs">عملة السند<Input value={receipt.currency} onChange={(e) => edit({ currency: e.target.value })} /></label>
      <label className="text-xs">تاريخ السند<Input value={receipt.date} onChange={(e) => edit({ date: e.target.value })} /></label>
      <label className="text-xs">اسم المرسل<Input value={receipt.sender} onChange={(e) => edit({ sender: e.target.value })} /></label>
      <label className="text-xs">اسم المستلم<Input value={receipt.recipient} onChange={(e) => edit({ recipient: e.target.value })} /></label>
    </div>
    <label className="block text-xs">المبلغ المسدد بعملة الدين ({cur})<Input inputMode="decimal" value={amount} onChange={(e) => { setAmount(e.target.value); setVerified(false); }} /></label>
    {receipt.currency && receipt.currency !== "YER" && <p className="text-xs text-destructive">عملة السند تختلف أو تحتاج مراجعة. أدخل المبلغ الذي تأكدت من وصوله بعملة هذا الدين، دون تحويل تلقائي.</p>}
    <p className="rounded-xl bg-secondary p-3 text-sm">الدين: {fmt(customer.balance)} · المتبقي: {fmt(Math.max(0, customer.balance - Number(amount || 0)))} {cur}</p>
    <label className="flex items-start gap-2 text-sm leading-6"><input type="checkbox" checked={verified} disabled={busy} onChange={(e) => setVerified(e.target.checked)} className="mt-1 size-4 accent-primary" />تحققت من صحة السند ووصول المبلغ لحسابي، ومن العميل والعملة والمبلغ.</label>
    {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
    <Button className="h-11 w-full" disabled={!image || !verified || busy || !!error} onClick={() => {
      try {
        setState((st) => applyPayment(st, customer.id, Number(amount), new Date().toISOString(), receipt));
        toast.success("تم تأكيد السداد وخصم المبلغ من الدين"); onClose();
      } catch (e) { toast.error(e instanceof Error ? e.message : "تعذر تسجيل السداد"); }
    }}>تأكيد وصول المبلغ وتسجيل السداد</Button>
    <Button variant="ghost" className="w-full" disabled={busy} onClick={onClose}>إلغاء</Button>
  </div>;
}