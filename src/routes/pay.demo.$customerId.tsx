import { createFileRoute, Link } from '@tanstack/react-router';
import { useState } from 'react';
import { Upload, Send, CheckCircle, FileImage } from 'lucide-react';
import { useStore } from '@/lib/store';
import { currency, fmt } from '@/lib/ledger';
import { readDemoReceipts, writeDemoReceipts, sampleReceipt } from '@/lib/demo-receipts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import logo from '@/assets/buqshi_mark.png.asset.json';

export const Route = createFileRoute('/pay/demo/$customerId')({
 head: () => ({ meta: [{ title: 'إرسال سند التحويل (تجربة) — بُقشي' }, { name: 'description', content: 'صفحة الزبون التجريبية لإرسال سند التحويل.' }, { name: 'robots', content: 'noindex, nofollow' }] }),
 component: DemoPayment,
});

function DemoPayment() {
 const { customerId } = Route.useParams(); const s = useStore();
 const customer = s.customers.find(c => c.id === customerId);
 const [image, setImage] = useState(''); const [amount, setAmount] = useState(''); const [error, setError] = useState(''); const [sent, setSent] = useState(false);
 if (!s.merchant || !customer) return <main dir="rtl" className="mx-auto max-w-md p-8 text-center"><p role="alert" className="text-destructive">افتح الرابط من نفس الجهاز الذي فيه البقالة التجريبية.</p></main>;
 const n = Number(amount); const ok = Number.isFinite(n) && n > 0 && n <= customer.balance;
 return <main dir="rtl" className="mx-auto min-h-screen max-w-md space-y-5 bg-background px-5 py-8">
 <p className="rounded-md bg-accent p-2 text-center text-sm">تجربة: هذه الصفحة التي يفتحها الزبون من رابط الواتساب</p>
 <img src={logo.url} alt="بُقشي" className="mx-auto size-20 object-contain" />
 <header className="space-y-2 text-center"><h1 className="text-2xl font-bold text-primary">{s.merchant.shop}</h1><p>حياك الله يا {customer.name}</p><p className="text-sm text-muted-foreground">الرصيد المستحق</p><p className="text-3xl font-bold">{fmt(customer.balance)} <span className="text-sm">{currency(s.merchant.region)}</span></p></header>
 {sent ? <div role="status" className="space-y-3 border-t pt-6 text-center"><CheckCircle className="mx-auto size-10 text-primary" /><h2 className="text-xl font-bold">تم إرسال السند</h2><p>بانتظار مراجعة البقالة؛ لم يُخصم المبلغ بعد.</p><Link to="/debts" className="block font-semibold text-primary underline">ارجع لشاشة البقالة لمراجعة السند واعتماده</Link></div> : <>
 {s.merchant.transferAccounts && <section className="space-y-2 border-y py-4"><h2 className="font-semibold">حسابات التحويل</h2><p className="whitespace-pre-wrap break-words text-sm leading-7">{s.merchant.transferAccounts}</p></section>}
 <form className="space-y-4" onSubmit={e => { e.preventDefault(); if (!ok || !image) return; try { writeDemoReceipts([{ id: crypto.randomUUID(), customerId, amount: n, image }, ...readDemoReceipts()]); setSent(true); } catch { setError('الصورة كبيرة؛ استخدم السند التجريبي الجاهز'); } }}>
 <label className="block space-y-2 text-sm"><span>المبلغ المحوّل ({currency(s.merchant.region)})</span><Input aria-label="المبلغ المحوّل" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} /></label>
 <Button type="button" variant="outline" className="w-full" disabled={!ok} onClick={() => setImage(sampleReceipt(s.merchant!.shop, customer.name, n))}><FileImage className="size-4" />استخدم سند تجريبي جاهز</Button>
 <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed p-5 text-primary"><Upload className="size-5" />أو صوّر وأرفق أي صورة سند<input aria-label="صورة سند التحويل" type="file" accept="image/*" className="sr-only" onChange={e => { const f = e.target.files?.[0]; if (!f) return; if (f.size > 1_500_000) { setError('اختر صورة أصغر أو استخدم السند الجاهز'); return; } const r = new FileReader(); r.onload = () => typeof r.result === 'string' && setImage(r.result); r.readAsDataURL(f); }} /></label>
 {!ok && amount && <p className="text-sm text-destructive">المبلغ يجب أن يكون أقل من أو يساوي الدين</p>}
 {image && <img src={image} alt="معاينة سند التحويل" className="max-h-72 w-full object-contain" />}
 {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
 <Button className="h-12 w-full" disabled={!image || !ok}><Send className="size-4" />إرسال السند للبقالة</Button>
 </form></>}
 </main>;
}
