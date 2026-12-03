import { createFileRoute } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Upload, Send, CheckCircle } from 'lucide-react';
import { paymentPage, sendPaymentReceipt } from '@/lib/payments.functions';
import { currency, fmt } from '@/lib/ledger';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import logo from '@/assets/buqshi_mark.png.asset.json';
const options = (token: string) => queryOptions({ queryKey: ['payment-page', token], queryFn: () => paymentPage({ data: token }) });
export const Route = createFileRoute('/pay/$token')({
 loader: ({ context, params }) => context.queryClient.ensureQueryData(options(params.token)),
 head: () => ({ meta: [{ title: 'إرسال سند التحويل — بُقشي' },{ name: 'description', content: 'أرسل سند التحويل لبقالتك لمراجعته واعتماد السداد.' },{ property: 'og:title', content: 'إرسال سند التحويل — بُقشي' },{ property: 'og:description', content: 'إرفاق سند التحويل ومتابعة السداد مع البقالة.' },{ property: 'og:type', content: 'website' },{ name: 'twitter:card', content: 'summary_large_image' },{ name: 'robots', content: 'noindex, nofollow' },{ name: 'referrer', content: 'no-referrer' }] }), component: Payment,
});
function Payment() {
 const { token } = Route.useParams(); const { data } = useSuspenseQuery(options(token)); const send = useServerFn(sendPaymentReceipt);
 const [image, setImage] = useState(''); const [mime, setMime] = useState<'image/jpeg'|'image/png'|'image/webp'>('image/jpeg'); const [amount,setAmount] = useState(''); const [error,setError] = useState(''); const [busy,setBusy] = useState(false); const [sent,setSent] = useState(false);
 return <main dir="rtl" className="mx-auto min-h-screen max-w-md space-y-5 bg-background px-5 py-8">
 <img src={logo.url} alt="بُقشي" className="mx-auto size-20 object-contain" />
 {'error' in data ? <p role="alert" className="text-center text-destructive">{data.error}</p> : <>
 <header className="space-y-2 text-center"><h1 className="text-2xl font-bold text-primary">{data.shop}</h1><p>حياك الله يا {data.customer}</p><p className="text-sm text-muted-foreground">الرصيد المستحق</p><p className="text-3xl font-bold">{fmt(data.balance)} <span className="text-sm">{currency(data.region)}</span></p></header>
 {sent ? <div role="status" className="space-y-3 border-t pt-6 text-center"><CheckCircle className="mx-auto size-10 text-primary" /><h2 className="text-xl font-bold">تم إرسال السند</h2><p>بانتظار مراجعة البقالة؛ لم يُخصم المبلغ بعد.</p></div> : <>
 {data.accounts && <section className="space-y-2 border-y py-4"><h2 className="font-semibold">حسابات التحويل</h2><p className="whitespace-pre-wrap break-words text-sm leading-7">{data.accounts}</p></section>}
 {data.balance<=0 ? <p className="text-center text-primary">لا يوجد دين مستحق عليك.</p> : <form className="space-y-4" onSubmit={async e => { e.preventDefault();setBusy(true);setError('');try { await send({ data: { token, amount: Number(amount), image: image.split(',')[1] ?? '', mime } });setSent(true); } catch(e) { setError(e instanceof Error ? e.message : 'تعذر إرسال السند'); } finally {setBusy(false);} }}>
 <label className="block space-y-2 text-sm"><span>المبلغ المحوّل ({currency(data.region)})</span><Input aria-label="المبلغ المحوّل" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} /></label>
 <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed p-5 text-primary"><Upload className="size-5" />صوّر أو أرفق سند التحويل<input aria-label="صورة سند التحويل" type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={busy} onChange={e => { const f=e.target.files?.[0];if(!f)return;setError('');if(f.size>3_000_000 || !['image/jpeg','image/png','image/webp'].includes(f.type)){setError('اختر صورة بصيغة مناسبة أصغر من ٣ ميجابايت');return;}setMime(f.type as typeof mime);const reader=new FileReader();reader.onload=()=>{if(typeof reader.result==='string')setImage(reader.result);};reader.onerror=()=>setError('تعذر فتح الصورة');reader.readAsDataURL(f); }} /></label>
 {image && <img src={image} alt="معاينة سند التحويل" className="max-h-72 w-full object-contain" />}
 {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
 <Button className="h-12 w-full" disabled={busy || !image || !Number.isFinite(Number(amount)) || Number(amount)<=0 || Number(amount)>data.balance}><Send className="size-4" />{busy ? 'جارٍ الإرسال…' : 'إرسال السند للبقالة'}</Button>
 </form>}
 </>}
 </>}
 </main>;
}
