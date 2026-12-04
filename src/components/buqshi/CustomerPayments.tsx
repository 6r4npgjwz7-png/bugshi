import { useEffect, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageCircle, RefreshCw, Check, X, Copy } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { createPaymentLink, reviewPaymentReceipt } from '@/lib/payments.functions';
import { paymentMessage, whatsappPhone } from '@/lib/payment-message';
import { flushShop, acceptCloudVersion } from '@/lib/cloud';
import { setState } from '@/lib/store';
import { applyPayment, fmt, type Customer, type Merchant } from '@/lib/ledger';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { Database } from '@/integrations/supabase/types';
type Submission = Database['public']['Tables']['payment_submissions']['Row'];
export const submissionsOptions = { queryKey: ['payment-submissions'], queryFn: async () => {
 const { data: auth } = await supabase.auth.getSession();
 if (!auth.session) return [];
 const { data, error } = await supabase.from('payment_submissions').select('*').order('created_at',{ ascending: false }).limit(100);
 if (error) throw new Error('تعذر تحميل السندات');
 return data ?? [];
}, refetchInterval: 5000 };

function Review({ item, customer }: { item: Submission; customer: Customer }) {
 const review = useServerFn(reviewPaymentReceipt); const cache = useQueryClient();
 const [image, setImage] = useState(''); const [amount, setAmount] = useState(String(item.amount));
 const [provider, setProvider] = useState(item.provider ?? ''); const [reference, setReference] = useState(item.reference ?? '');
 const [verified, setVerified] = useState(false); const [busy, setBusy] = useState(false);
 useEffect(() => { let live = true; void supabase.storage.from('payment-receipts').createSignedUrl(item.image_path, 600).then(({ data }) => { if (live && data) setImage(data.signedUrl); }); return () => { live = false; }; }, [item.image_path]);
 const act = async (approve: boolean) => {
  setBusy(true);
  try { await flushShop(); const result = await review({ data: { id: item.id, approve, amount: Number(amount), provider: provider.trim(), reference: reference.trim() } }); acceptCloudVersion(result.version); setState(result.state, { local: true }); await cache.invalidateQueries({ queryKey: ['payment-submissions'] }); toast.success(approve ? 'تم اعتماد السداد وخصمه من الدين' : 'تم رفض السند دون تغيير الدين'); }
  catch (e) { toast.error(e instanceof Error ? e.message : 'تعذرت المراجعة'); } finally { setBusy(false); }
 };
 return <article className="space-y-3 rounded-lg border bg-card p-3">
 <div className="flex justify-between gap-2"><b>{item.status === 'pending' ? 'سند بانتظار المراجعة' : item.status === 'approved' ? 'سند معتمد' : 'سند مرفوض'}</b><span>{fmt(item.approved_amount ?? item.amount)}</span></div>
 {image ? <a href={image} target="_blank" rel="noreferrer"><img src={image} alt="سند التحويل" className="max-h-72 w-full object-contain" /></a> : <p className="text-sm text-muted-foreground">جارٍ تحميل الصورة…</p>}
 {item.status === 'pending' && <>
 <label className="block text-sm">المبلغ المعتمد<Input aria-label="المبلغ المعتمد" inputMode="decimal" value={amount} onChange={e => { setAmount(e.target.value); setVerified(false); }} /></label>
 <label className="block text-sm">الشبكة أو الصرافة<Input aria-label="الشبكة أو الصرافة" value={provider} onChange={e => setProvider(e.target.value)} maxLength={100} /></label>
 <label className="block text-sm">رقم العملية<Input aria-label="رقم العملية" value={reference} onChange={e => setReference(e.target.value)} maxLength={100} /></label>
 <p className="text-sm">المتبقي بعد الاعتماد: {fmt(Math.max(0, customer.balance-Number(amount||0)))}</p>
 <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={verified} onChange={e => setVerified(e.target.checked)} />تحققت من وصول التحويل لحسابي وصحة المبلغ والعملة والسند.</label>
 <div className="flex gap-2"><Button disabled={busy || !verified || !provider.trim() || !reference.trim() || !Number.isFinite(Number(amount)) || Number(amount)<=0 || Number(amount)>customer.balance} onClick={() => void act(true)}><Check className="size-4" />اعتماد السداد</Button><Button variant="outline" disabled={busy} onClick={() => void act(false)}><X className="size-4" />رفض</Button></div>
 </>}
 </article>;
}
export function CustomerPayments({ customer, merchant }: { customer: Customer; merchant: Merchant }) {
 const create = useServerFn(createPaymentLink); const { data: items = [], error, refetch } = useQuery(submissionsOptions);
 const [phone, setPhone] = useState(customer.phone ?? ''); const [busy, setBusy] = useState(false); const [message, setMessage] = useState(''); const [demo, setDemo] = useState(0);
 const share = async () => {
  const digits = whatsappPhone(phone); if (digits.length < 12 || digits.length > 15) { toast.error('اكتب رقم واتساب الزبون الصحيح'); return; }
  setBusy(true);
  try { const { data } = await supabase.auth.getSession();
   if (!data.session) { // Demo shop: local only — simulated link and a ready sample receipt for judges.
    setState(st => ({ ...st, customers: st.customers.map(c => c.id === customer.id ? { ...c, phone: phone.trim() } : c) }));
    const text = paymentMessage(customer, merchant, `${window.location.origin} (رابط تجريبي)`); setMessage(text); setDemo(Math.min(customer.balance, Math.max(1000, Math.round(customer.balance / 2 / 1000) * 1000)));
    window.open(`https://wa.me/${digits}?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer'); return;
   }
   setState(st => ({ ...st, customers: st.customers.map(c => c.id === customer.id ? { ...c, phone: phone.trim() } : c) }));
   await flushShop(); const { token } = await create({ data: { customerId: customer.id } });
   const url = `${window.location.origin}/pay/${token}`; const text = paymentMessage(customer, merchant, url); setMessage(text);
   window.open(`https://wa.me/${digits}?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  } catch (e) { toast.error(e instanceof Error ? e.message : 'تعذر إنشاء الرابط'); } finally { setBusy(false); }
 };
 return <section className="space-y-3 border-t pt-4">
 <label className="block text-sm">رقم واتساب الزبون<Input aria-label="رقم واتساب الزبون" dir="ltr" inputMode="tel" value={phone} onChange={e => setPhone(e.target.value)} /></label>
 <Button className="w-full" disabled={busy || customer.balance<=0} onClick={() => void share()}><MessageCircle className="size-4" />إرسال رابط السداد بالواتساب</Button>
 {message && <><textarea aria-label="رسالة السداد" className="w-full rounded-md border bg-background p-2 text-sm" rows={6} value={message} onChange={e => setMessage(e.target.value)} /><div className="flex gap-2"><Button variant="outline" onClick={() => window.open(`https://wa.me/${whatsappPhone(phone)}?text=${encodeURIComponent(message)}`, '_blank','noopener,noreferrer')}><MessageCircle className="size-4" />فتح الرسالة</Button><Button variant="outline" aria-label="نسخ رسالة السداد" onClick={() => void navigator.clipboard.writeText(message).then(() => toast.success('تم النسخ')).catch(() => toast.error('تعذر النسخ'))}><Copy className="size-4" /></Button></div></>}
 <div className="flex items-center justify-between"><h3 className="font-semibold">سندات التحويل</h3><Button size="icon" variant="ghost" aria-label="تحديث السندات" onClick={() => void refetch()}><RefreshCw className="size-4" /></Button></div>
 {error && <p role="alert" className="text-destructive">تعذر تحميل السندات؛ حاول التحديث</p>}
 {demo > 0 && <article className="space-y-3 rounded-lg border-2 border-dashed border-primary bg-card p-3">
 <div className="flex justify-between gap-2"><b>سند تجريبي بانتظار المراجعة</b><span>{fmt(demo)}</span></div>
 <p className="text-sm text-muted-foreground">في النسخة التجريبية نعرض سندًا جاهزًا كأن الزبون رفعه: تحويل عبر الكريمي، رقم العملية TR-DEMO-1.</p>
 <p className="text-sm">المتبقي بعد الاعتماد: {fmt(Math.max(0, customer.balance - demo))}</p>
 <div className="flex gap-2"><Button onClick={() => { try { setState(st => applyPayment(st, customer.id, demo, new Date().toISOString(), { reference: `TR-DEMO-${Date.now()}`, provider: 'الكريمي', currency: 'YER', date: new Date().toISOString().slice(0, 10), sender: customer.name, recipient: merchant.shop })); setDemo(0); toast.success('تم اعتماد السداد وخصمه من الدين'); } catch (e) { toast.error(e instanceof Error ? e.message : 'تعذر الاعتماد'); } }}><Check className="size-4" />اعتماد السداد</Button><Button variant="outline" onClick={() => { setDemo(0); toast.success('تم رفض السند دون تغيير الدين'); }}><X className="size-4" />رفض</Button></div>
 </article>}
 {items.filter(i => i.customer_id === customer.id).map(i => <Review key={i.id} item={i} customer={customer} />)}
 {!demo && !items.some(i => i.customer_id === customer.id) && <p className="text-sm text-muted-foreground">لا توجد سندات لهذا الزبون.</p>}
 </section>;
}
