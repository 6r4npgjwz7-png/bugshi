export type Region = "north" | "south";
export interface Product { id: string; name: string; price: number; stock: number; minStock: number; unit: string; sold7d: number; soldPrev7d: number }
export interface Txn { id: string; date: string; kind: "sale" | "payment"; items: { name: string; qty: number; price: number }[]; total: number; paid: number; debt: number }
export interface Customer { id: string; name: string; phone?: string; balance: number; txns: Txn[] }
export interface Merchant { name: string; phone: string; shop: string; region: Region; sarRate: number }
export interface State { merchant: Merchant | null; products: Product[]; customers: Customer[]; cashToday: number; salesToday: number; salesYesterday: number }
export interface SaleItem { name: string; qty: number; price: number; productId?: string | undefined }
export interface Sale { customer: string; items: SaleItem[]; paid: number }

export const uid = () => Math.random().toString(36).slice(2, 10);
export const norm = (s: string) => s.replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/\s+/g, " ").trim();

export function findProduct(products: Product[], name: string) {
  const n = norm(name);
  return products.find((p) => norm(p.name) === n) ?? products.find((p) => norm(p.name).includes(n) || n.includes(norm(p.name)));
}

export const saleTotal = (s: Sale) => s.items.reduce((a, i) => a + i.qty * i.price, 0);

/** Applies a confirmed sale: deducts stock, adds unknown products, records cash and the remaining debt. */
export function applySale(state: State, sale: Sale, now = new Date().toISOString()): State {
  const total = saleTotal(sale);
  const paid = Math.min(Math.max(sale.paid, 0), total);
  const debt = total - paid;
  let products = state.products.map((p) => ({ ...p }));
  for (const it of sale.items) {
    const p = (it.productId && products.find((x) => x.id === it.productId)) || findProduct(products, it.name);
    if (p) { p.stock = Math.max(0, p.stock - it.qty); p.sold7d += it.qty; }
    else products = [...products, { id: uid(), name: it.name, price: it.price, stock: 0, minStock: 5, unit: "حبة", sold7d: it.qty, soldPrev7d: 0 }];
  }
  let customers = state.customers;
  const cname = sale.customer.trim();
  if (cname) {
    const txn: Txn = { id: uid(), date: now, kind: "sale", items: sale.items.map(({ name, qty, price }) => ({ name, qty, price })), total, paid, debt };
    const existing = customers.find((c) => norm(c.name) === norm(cname));
    customers = existing
      ? customers.map((c) => (c === existing ? { ...c, balance: c.balance + debt, txns: [txn, ...c.txns] } : c))
      : [...customers, { id: uid(), name: cname, balance: debt, txns: [txn] }];
  }
  return { ...state, products, customers, cashToday: state.cashToday + paid, salesToday: state.salesToday + total };
}

export function applyPayment(state: State, customerId: string, amount: number, now = new Date().toISOString()): State {
  return {
    ...state,
    cashToday: state.cashToday + amount,
    customers: state.customers.map((c) => c.id === customerId
      ? { ...c, balance: Math.max(0, c.balance - amount), txns: [{ id: uid(), date: now, kind: "payment" as const, items: [], total: 0, paid: amount, debt: -amount }, ...c.txns] }
      : c),
  };
}

export const daysLeft = (p: Product) => (p.sold7d > 0 ? p.stock / (p.sold7d / 7) : Infinity);
export const needsReorder = (p: Product) => p.stock <= p.minStock || daysLeft(p) < 4;
export const currency = (r: Region) => (r === "north" ? "ر.ي قديم" : "ر.ي جديد");
export const fmt = (n: number) => Math.round(n).toLocaleString("ar-EG");

export function demoState(m: Merchant): State {
  const k = m.region === "north" ? 1 : 3.2;
  const P = (name: string, price: number, stock: number, minStock: number, unit: string, sold7d: number, soldPrev7d: number): Product => ({ id: uid(), name, price: Math.round(price * k), stock, minStock, unit, sold7d, soldPrev7d });
  const now = Date.now();
  const d = (days: number) => new Date(now - days * 864e5).toISOString();
  const rice = P("رز الشعلان", 32000, 6, 4, "قطمة", 9, 10);
  const sugar = P("سكر", 22000, 3, 5, "كيس", 12, 9);
  return {
    merchant: m, cashToday: Math.round(45000 * k), salesToday: Math.round(78000 * k), salesYesterday: Math.round(69000 * k),
    products: [rice, sugar, P("تونة الغواص", 1200, 40, 12, "علبة", 30, 26), P("حليب الممتاز", 3500, 9, 10, "علبة", 14, 12), P("زيت", 9000, 14, 6, "لتر", 6, 7), P("شاي الكبوس", 2500, 25, 8, "باكت", 2, 11)],
    customers: [
      { id: uid(), name: "أبو صقر", phone: "777123456", balance: Math.round(58000 * k), txns: [{ id: uid(), date: d(3), kind: "sale", items: [{ name: "رز الشعلان", qty: 1, price: rice.price }, { name: "سكر", qty: 1, price: sugar.price }], total: rice.price + sugar.price, paid: rice.price + sugar.price - Math.round(58000 * k), debt: Math.round(58000 * k) }] },
      { id: uid(), name: "عبدالله الحميري", balance: Math.round(15500 * k), txns: [{ id: uid(), date: d(6), kind: "sale", items: [{ name: "زيت", qty: 1, price: Math.round(9000 * k) }], total: Math.round(9000 * k), paid: 0, debt: Math.round(9000 * k) }] },
      { id: uid(), name: "أم مراد", balance: Math.round(7000 * k), txns: [] },
    ],
  };
}

export const emptyShop = (m: Merchant | null): State => ({ merchant: m, products: [], customers: [], cashToday: 0, salesToday: 0, salesYesterday: 0 });
