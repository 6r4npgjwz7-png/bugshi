// Demo shop only: receipts "sent" from the demo customer page are kept on this device.
export type DemoReceipt = { id: string; customerId: string; amount: number; image: string };
const KEY = 'buqshi-demo-receipts';
export const readDemoReceipts = (): DemoReceipt[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { return []; } };
export const writeDemoReceipts = (list: DemoReceipt[]) => { localStorage.setItem(KEY, JSON.stringify(list)); window.dispatchEvent(new Event('demo-receipts')); };
export const sampleReceipt = (shop: string, customer: string, amount: number) => {
 const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="420" direction="rtl"><rect width="360" height="420" rx="16" fill="#fff" stroke="#0a7d3b" stroke-width="4"/><rect width="360" height="70" rx="16" fill="#0a7d3b"/><text x="180" y="45" font-size="24" fill="#fff" text-anchor="middle" font-family="sans-serif">بنك الكريمي - إشعار تحويل</text><g font-family="sans-serif" font-size="18" fill="#222" text-anchor="end"><text x="330" y="120">المرسل: ${customer}</text><text x="330" y="165">المستفيد: ${shop}</text><text x="330" y="210">رقم الحساب: 3012456789</text><text x="330" y="255">رقم العملية: TR-DEMO-${Math.floor(Math.random()*90000+10000)}</text></g><text x="180" y="330" font-size="34" fill="#ff914d" text-anchor="middle" font-family="sans-serif" font-weight="bold">${amount.toLocaleString('en')} ريال</text><text x="180" y="390" font-size="14" fill="#888" text-anchor="middle" font-family="sans-serif">سند تجريبي للعرض فقط</text></svg>`;
 return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
};
