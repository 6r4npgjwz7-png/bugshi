import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import type { State } from './ledger';

const tokenSchema = z.string().regex(/^[a-f0-9]{64}$/);
const hash = async (value: string | Uint8Array) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', typeof value === 'string' ? new TextEncoder().encode(value) : value as Uint8Array<ArrayBuffer>))).map(v => v.toString(16).padStart(2, '0')).join('');

export const createPaymentLink = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
.inputValidator(d => z.object({ customerId: z.string().min(1).max(100) }).parse(d))
.handler(async ({ data, context }) => {
 const { data: shop } = await context.supabase.from('shops').select('data').eq('user_id', context.userId).single();
 const state = shop?.data as unknown as State | undefined;
 if (!state?.customers.some(c => c.id === data.customerId && c.balance > 0)) throw new Error('الزبون غير موجود أو ليس عليه دين');
 const token = Array.from(crypto.getRandomValues(new Uint8Array(32))).map(v => v.toString(16).padStart(2,'0')).join('');
 const { error } = await context.supabase.from('payment_links').insert({ owner_id: context.userId, customer_id: data.customerId, token_hash: await hash(token) });
 if (error) throw new Error('تعذر إنشاء الرابط');
 return { token };
});

// The unguessable, expiring capability authorizes access to exactly one customer.
export const paymentPage = createServerFn({ method: 'POST' }).inputValidator(d => tokenSchema.parse(d))
.handler(async ({ data }) => {
 const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
 const { data: link } = await supabaseAdmin.from('payment_links').select('owner_id,customer_id,expires_at').eq('token_hash', await hash(data)).maybeSingle();
 if (!link || Date.parse(link.expires_at) <= Date.now()) return { error: 'الرابط غير صالح أو انتهت صلاحيته؛ اطلب رابطاً جديداً من البقالة' };
 const { data: shop } = await supabaseAdmin.from('shops').select('data').eq('user_id', link.owner_id).single();
 const state = shop?.data as unknown as State | undefined;
 const customer = state?.customers.find(c => c.id === link.customer_id);
 if (!state?.merchant || !customer) return { error: 'حساب الزبون لم يعد متاحاً' };
 return { shop: state.merchant.shop, customer: customer.name, balance: customer.balance, region: state.merchant.region, accounts: state.merchant.transferAccounts ?? '' };
});

export const sendPaymentReceipt = createServerFn({ method: 'POST' }).inputValidator(d => z.object({ token: tokenSchema, amount: z.number().positive().max(1e9), image: z.string().max(4_000_000), mime: z.enum(['image/jpeg','image/png','image/webp']) }).parse(d))
.handler(async ({ data }) => {
 const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
 const { data: link } = await supabaseAdmin.from('payment_links').select('*').eq('token_hash', await hash(data.token)).maybeSingle();
 if (!link || Date.parse(link.expires_at) <= Date.now()) throw new Error('الرابط غير صالح أو انتهت صلاحيته');
 const { data: shop } = await supabaseAdmin.from('shops').select('data').eq('user_id', link.owner_id).single();
 const state = shop?.data as unknown as State | undefined;
 const customer = state?.customers.find(c => c.id === link.customer_id);
 if (!customer || data.amount > customer.balance) throw new Error('المبلغ أكبر من الدين الحالي');
 const { count } = await supabaseAdmin.from('payment_submissions').select('id', { count: 'exact', head: true }).eq('link_id', link.id);
 if ((count ?? 0) >= 5) throw new Error('وصل الرابط للحد المسموح؛ اطلب رابطاً جديداً');
 let bytes: Uint8Array;
 try { bytes = Uint8Array.from(atob(data.image), c => c.charCodeAt(0)); } catch { throw new Error('صورة غير صالحة'); }
 if (!bytes.length || bytes.length > 3_000_000) throw new Error('اختر صورة أصغر من ٣ ميجابايت');
 const valid = data.mime === 'image/jpeg' ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 : data.mime === 'image/png' ? bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71 : new TextDecoder().decode(bytes.slice(0,4)) === 'RIFF' && new TextDecoder().decode(bytes.slice(8,12)) === 'WEBP';
 if (!valid) throw new Error('صيغة الصورة غير صالحة');
 const imageHash = await hash(bytes);
 const id = crypto.randomUUID(); const path = `${link.owner_id}/${id}`;
 const { error: uploadError } = await supabaseAdmin.storage.from('payment-receipts').upload(path, bytes, { contentType: data.mime });
 if (uploadError) throw new Error('تعذر رفع الصورة؛ حاول مرة أخرى');
 const { error } = await supabaseAdmin.from('payment_submissions').insert({ id, link_id: link.id, owner_id: link.owner_id, customer_id: link.customer_id, image_path: path, image_hash: imageHash, amount: data.amount });
 if (error) { await supabaseAdmin.storage.from('payment-receipts').remove([path]); throw new Error(error.code === '23505' ? 'هذا السند أُرسل سابقاً' : 'تعذر إرسال السند'); }
 return { ok: true };
});

export const reviewPaymentReceipt = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
.inputValidator(d => z.object({ id: z.string().uuid(), approve: z.boolean(), amount: z.number().min(0).max(1e9), provider: z.string().max(100), reference: z.string().max(100) }).parse(d))
.handler(async ({ data, context }) => {
 const { error } = await context.supabase.rpc('review_payment_submission', { p_id: data.id, p_approve: data.approve, p_amount: data.amount, p_provider: data.provider, p_reference: data.reference });
 if (error) throw new Error(error.code === '23505' ? 'رقم العملية مسجل سابقاً؛ لن يُخصم مرتين' : error.message);
 const { data: shop, error: readError } = await context.supabase.from('shops').select('data,updated_at').eq('user_id', context.userId).single();
 if (!shop || readError) throw new Error('تمت المراجعة؛ أعد تحميل البقالة لعرض الرصيد');
 return { state: shop.data as unknown as State, version: shop.updated_at };
});
