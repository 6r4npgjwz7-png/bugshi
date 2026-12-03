import { currency, fmt, type Customer, type Merchant } from './ledger';
export function paymentMessage(customer: Customer, merchant: Merchant, url: string) {
 return [`حياك الله يا ${customer.name} من ${merchant.shop}.`, `رصيد حسابك الحالي: ${fmt(customer.balance)} ${currency(merchant.region)}.`, ...(merchant.transferAccounts?.trim() ? ['', 'للتحويل عبر حساباتنا:', merchant.transferAccounts.trim()] : []), '', 'بعد التحويل، أرفق صورة السند هنا ليتم خصم المبلغ بعد مراجعة البقالة:', url].join('\n');
}
export function whatsappPhone(phone: string) {
 let digits = phone.replace(/[٠-٩]/g, d => String(d.charCodeAt(0)-1632)).replace(/\D/g,'');
 if (digits.startsWith('00')) digits = digits.slice(2);
 return digits.length === 9 ? `967${digits}` : digits;
}
