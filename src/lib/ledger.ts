export type Region = "north" | "south";
/** Big selling unit (e.g. قطمة) holding `size` small units; the merchant sets its price himself. */
export interface Bulk { unit: string; price: number; size: number }
/** stock, minStock, sold7d are counted in the small unit (`unit`). */
export interface Product { id: string; name: string; price: number; stock: number; minStock: number; unit: string; bulk?: Bulk | undefined; bags?: Bulk[] | undefined; sold7d: number; soldPrev7d: number }
export interface LineItem { name: string; qty: number; price: number; unit?: string | undefined }
export interface Receipt { reference: string; provider: string; currency: string; date: string; sender: string; recipient: string }
export interface Txn { receipt?: Receipt; id: string; date: string; kind: "sale" | "payment"; items: LineItem[]; total: number; paid: number; debt: number }
export interface Customer { id: string; name: string; phone?: string; balance: number; txns: Txn[] }
export interface Merchant { name: string; phone: string; shop: string; region: Region; sarRate: number; transferAccounts?: string }
export interface LogEntry { receipt?: Receipt; id: string; date: string; kind: "sale" | "payment" | "restock"; customer: string; items: LineItem[]; total: number; paid: number; debt: number }
export interface State { merchant: Merchant | null; products: Product[]; customers: Customer[]; cashToday: number; salesToday: number; salesYesterday: number; log: LogEntry[] }
/** size = how many small units one `unit` of this line takes from stock (1 for the small unit). */
export interface SaleItem { name: string; qty: number; price: number; unit: string; size: number; productId?: string | undefined; createNew?: boolean | undefined }
export interface Sale { customer: string; items: SaleItem[]; paid: number }
export interface RestockItem { createNew?: boolean | undefined; name: string; qty: number; inBulk: boolean; productId?: string | undefined; unit: string; price: number; bulk?: Bulk | undefined; size?: number | undefined }
export interface UnitOption { unit: string; price: number; size: number }

export const uid = () => Math.random().toString(36).slice(2, 10);
export const norm = (s: string) => s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632)).replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/\s+/g, " ").trim();

export function findProduct(products: Product[], name: string) {
  const n = norm(name);
  if (!n) return undefined;
  return matchProduct(products, name).product;
}

const NUM_WORDS: [RegExp, string][] = [[/(نص|نصف)/, "0.5"], [/(ربع)/, "0.25"], [/(واحد|واحده)/, "1"], [/(اثنين|اثنان|ثنين)/, "2"], [/(ثلاث|ثلاثه)/, "3"], [/(اربع|اربعه)/, "4"], [/(خمس|خمسه)/, "5"], [/(ست|سته)/, "6"], [/(سبع|سبعه)/, "7"], [/(ثمان|ثمانيه|ثمنيه)/, "8"], [/(تسع|تسعه)/, "9"], [/(عشر|عشره)/, "10"], [/(عشرين)/, "20"], [/(خمسين)/, "50"]];
const UNIT = "(كيلو|جرام|غرام|لتر|ملي)";
/** Cleans speech/typing noise so "أرز الفايق أبو عشرة كيلو." keys like "رز الفايق 10 كيلو"; sizes stay distinct. */
const productKey = (name: string) => {
  let t = norm(name).replace(/ارز/g, "رز").replace(/[.،,؛;:!?؟"'()«»\-_/]/g, " ");
  t = t.replace(/(كيلوجرام|كيلوغرام|كغ|كجم|كيلوات|كيلوهات|كيلوا)/g, "كيلو").replace(/(\d)\s*(كيلو|جرام|غرام|لتر|ملي|ك)(?=\s|$)/g, "$1 $2").replace(/(\d) ك(?=\s|$)/g, "$1 كيلو");
  for (const [w, d] of NUM_WORDS) t = t.replace(new RegExp(`(^|\\s)${w.source}\\s+${UNIT}`, "g"), `$1${d} $3`);
  t = t.replace(/(^|\s)(ابو|حق|حقت|ام|نوع|ماركه)(?=\s+(\d|ال|[^\s]))/g, " ");
  return norm(t).split(" ").map((word) => word.replace(/^ال/, "")).filter(Boolean).join(" ");
};
export interface ProductMatch { product?: Product | undefined; candidates: Product[] }
/** Auto-selects only one exact product. Partial or duplicate matches must be chosen by the merchant. */
export function matchProduct(products: Product[], name: string): ProductMatch {
  const key = productKey(name);
  if (!key) return { candidates: [] };
  const exact = products.filter((p) => productKey(p.name) === key);
  if (exact.length === 1) return { product: exact[0], candidates: exact };
  if (exact.length > 1) return { candidates: exact };
  return { candidates: products.filter((p) => { const candidate = productKey(p.name); return candidate.includes(key) || key.includes(candidate); }) };
}

/** A model-expanded name is not evidence that the merchant named a size or brand. */
export function matchSpokenProduct(products: Product[], name: string, original: string): ProductMatch {
  const match = matchProduct(products, name);
  const key = productKey(name);
  const said = ` ${productKey(original)} `;
  if (match.product && said.includes(` ${key} `)) return match;
  const first = key.split(" ")[0] ?? "";
  const related = (p: Product) => { const k = productKey(p.name); return !!key && (k.includes(key) || key.includes(k) || (first.length > 1 && k.split(" ")[0] === first)); };
  // A product named in full by the merchant (longest unique name) is clear enough to select.
  const inText = products.filter((p) => said.includes(` ${productKey(p.name)} `) && related(p));
  const longest = inText.filter((p) => !inText.some((q) => q !== p && productKey(q.name).length > productKey(p.name).length && productKey(q.name).includes(productKey(p.name))));
  if (longest.length === 1) return { product: longest[0], candidates: longest };
  // Words of exactly one product's full name (brand and size) all said, even apart: "رز الشعلان ... 10 كيلو".
  const saidWords = new Set(said.trim().split(" "));
  const allWords = products.filter((p) => related(p) && productKey(p.name).split(" ").every((w) => saidWords.has(w)));
  const fullest = allWords.filter((p) => !allWords.some((q) => q !== p && productKey(q.name).split(" ").length > productKey(p.name).split(" ").length));
  if (fullest.length === 1) return { product: fullest[0], candidates: fullest };
  return { candidates: products.filter(related) };
}

/** Require an actual count phrase outside product names, not a model default or package weight. */
export function spokenQuantity(qty: number | null, quote: string | undefined, original: string, products: Product[], name: string): number {
  if (qty === null || !Number.isFinite(qty) || qty <= 0 || !quote?.trim()) return 0;
  let remainder = productKey(original);
  const names = [...products.map((p) => p.name), name].sort((a, b) => b.length - a.length);
  for (const item of names) remainder = remainder.split(productKey(item)).join(" ");
  const evidence = productKey(quote);
  if (!(` ${norm(remainder)} `).includes(` ${evidence} `)) return 0;
  return /\d|واحد|اثن|اثنت|ثلاث|اربع|خمس|ست|سبع|ثمان|تسع|عشر|عشرين|ثلاثين|اربعين|خمسين|ستين|سبعين|ثمانين|تسعين|مائه|ميه|تين|كيسين/.test(evidence) ? qty : 0;
}

/** All sealed bag sizes of a product (main bulk first). */
export const bagsOf = (p: Product): Bulk[] => [...(p.bulk ? [p.bulk] : []), ...(p.bags ?? [])];
const bagLabel = (p: Product, b: Bulk) => (bagsOf(p).length > 1 ? `${b.unit} ${qfmt(b.size)} ${p.unit}` : b.unit);
export const unitOptions = (p: Product): UnitOption[] => [{ unit: p.unit, price: p.price, size: 1 }, ...bagsOf(p).map((b) => ({ unit: bagLabel(p, b), price: b.price, size: b.size }))];

/** Picks the product's unit matching a spoken unit word; defaults to the small unit. */
export function pickUnit(p: Product, said: string): UnitOption {
  const opts = unitOptions(p);
  const n = norm(said);
  const sizes = (n.match(/\d+(\.\d+)?/g) ?? []).map(Number);
  const bySize = /قطم|كيس|كرتون|دب|شوال|جوني|جونيه/.test(n) ? opts.find((o) => o.size > 1 && sizes.includes(o.size)) : undefined;
  if (bySize) return bySize;
  return (n && opts.find((o) => norm(o.unit) === n || n.includes(norm(o.unit)) || norm(o.unit).includes(n))) || { unit: p.unit, price: p.price, size: 1 };
}

export const qfmt = (n: number) => (Math.round(n * 100) / 100).toLocaleString("ar-EG");

/** "1 قطمة و38 كيلو" style stock display. */
export function stockLabel(p: Product): string {
  if (p.bulk && p.bulk.size > 0) {
    const full = Math.floor(p.stock / p.bulk.size + 1e-9);
    const rest = Math.round((p.stock - full * p.bulk.size) * 100) / 100;
    if (full > 0 && rest > 0) return `${qfmt(full)} ${p.bulk.unit} و${qfmt(rest)} ${p.unit}`;
    if (full > 0) return `${qfmt(full)} ${p.bulk.unit}`;
  }
  return `${qfmt(p.stock)} ${p.unit}`;
}

export const saleTotal = (s: Sale) => s.items.reduce((a, i) => a + i.qty * i.price, 0);
const lines = (items: { name: string; qty: number; price: number; unit: string }[]): LineItem[] => items.map(({ name, qty, price, unit }) => ({ name, qty, price, unit }));

/** Applies a confirmed sale: deducts stock (qty × unit size), adds unknown products, records cash and the remaining debt. */
export function applySale(state: State, sale: Sale, now = new Date().toISOString()): State {
  if (!sale.items.length || sale.items.some((i) => !i.name.trim() || !Number.isFinite(i.qty) || i.qty <= 0 || !Number.isFinite(i.price) || i.price <= 0)) throw new Error("حدد اسم المنتج والكمية والسعر قبل تسجيل البيع");
  const total = saleTotal(sale);
  if (!Number.isFinite(total) || !Number.isFinite(sale.paid) || sale.paid < 0 || sale.paid > total) throw new Error("راجع المبلغ المدفوع");
  if (total > sale.paid && !sale.customer.trim()) throw new Error("حدد الزبون لقيد الدين");
  const paid = Math.min(Math.max(sale.paid, 0), total);
  const debt = total - paid;
  let products = state.products.map((p) => ({ ...p }));
  for (const it of sale.items) {
    const used = it.qty * (it.size || 1);
    const p = it.createNew ? undefined : it.productId ? products.find((x) => x.id === it.productId) : findProduct(products, it.name);
    if (it.productId && !p) throw new Error("المنتج المحدد لم يعد موجوداً");
    if (!p && !it.createNew && matchProduct(products, it.name).candidates.length) throw new Error("حدد المنتج المقصود أو أكد إضافته كمنتج جديد");
    if (p) { p.stock = Math.max(0, p.stock - used); p.sold7d += used; }
    else products = [...products, { id: uid(), name: it.name, price: it.price, stock: 0, minStock: 5, unit: it.unit || "حبة", sold7d: it.qty, soldPrev7d: 0 }];
  }
  let customers = state.customers;
  const cname = sale.customer.trim();
  if (cname && debt > 0) {
    const txn: Txn = { id: uid(), date: now, kind: "sale", items: lines(sale.items), total, paid, debt };
    const existing = customers.find((c) => norm(c.name) === norm(cname));
    customers = existing
      ? customers.map((c) => (c === existing ? { ...c, balance: c.balance + debt, txns: [txn, ...c.txns] } : c))
      : [...customers, { id: uid(), name: cname, balance: debt, txns: [txn] }];
  }
  const entry: LogEntry = { id: uid(), date: now, kind: "sale", customer: cname, items: lines(sale.items), total, paid, debt };
  return { ...state, products, customers, cashToday: state.cashToday + paid, salesToday: state.salesToday + total, log: [entry, ...(state.log ?? [])] };
}

export function paymentError(state: State, customerId: string, amount: number, receipt?: Receipt): string | null {
  const c = state.customers.find((x) => x.id === customerId);
  if (!c) return "الزبون غير موجود؛ اختره أو أضفه ثم سجّل دينه الصحيح أولاً";
  if (c.balance <= 0) return `${c.name} ليس عليه دين مستحق`;
  if (!Number.isFinite(amount) || amount <= 0) return "اكتب مبلغ سداد صحيحاً أكبر من صفر";
  if (amount > c.balance) return "مبلغ السداد أكبر من الدين؛ راجع المبلغ قبل التأكيد";
  if (receipt) {
    if (!receipt.provider.trim()) return "اكتب اسم الشبكة أو البنك من السند";
    if (!receipt.reference.trim()) return "اكتب رقم العملية من السند";
    if ((state.log ?? []).some((e) => e.kind === "payment" && e.receipt && norm(e.receipt.reference) === norm(receipt.reference) && norm(e.receipt.provider) === norm(receipt.provider))) return "هذا السند مسجل سابقاً؛ لن يتم خصمه مرة ثانية";
  }
  return null;
}

export function applyPayment(state: State, customerId: string, amount: number, now = new Date().toISOString(), receipt?: Receipt): State {
  const error = paymentError(state, customerId, amount, receipt);
  if (error) throw new Error(error);
  const c = state.customers.find((x) => x.id === customerId);
  if (!c) throw new Error("الزبون غير موجود");
  const details = receipt ? { receipt: { ...receipt } } : {};
  const entry: LogEntry = { id: uid(), date: now, kind: "payment", customer: c.name, items: [], total: 0, paid: amount, debt: -amount, ...details };
  return {
    ...state,
    cashToday: state.cashToday + (receipt ? 0 : amount),
    log: [entry, ...(state.log ?? [])],
    customers: state.customers.map((x) => x.id === customerId
      ? { ...x, balance: x.balance - amount, txns: [{ id: uid(), date: now, kind: "payment" as const, items: [], total: 0, paid: amount, debt: -amount, ...details }, ...x.txns] }
      : x),
  };
}

/** Debt from before the app: records it as an opening balance, then the payment against it; adds the customer if missing. */
export function applyOldDebtPayment(state: State, customerId: string, name: string, oldDebt: number, amount: number, now = new Date().toISOString()): State {
  if (!Number.isFinite(oldDebt) || oldDebt <= 0) throw new Error("اكتب قيمة الدين القديم اللي كان عليه");
  if (!Number.isFinite(amount) || amount <= 0) throw new Error("اكتب مبلغ سداد صحيحاً أكبر من صفر");
  if (amount > oldDebt) throw new Error("مبلغ السداد أكبر من الدين القديم؛ راجع المبلغ");
  const found = state.customers.find((x) => x.id === customerId) ?? state.customers.find((x) => norm(x.name) === norm(name));
  const cname = (found?.name ?? name).trim();
  if (!cname) throw new Error("اكتب اسم الزبون");
  const txn: Txn = { id: uid(), date: now, kind: "sale", items: [{ name: "دين سابق", qty: 1, price: oldDebt }], total: oldDebt, paid: 0, debt: oldDebt };
  const id = found?.id ?? uid();
  const customers = found
    ? state.customers.map((x) => (x.id === id ? { ...x, balance: x.balance + oldDebt, txns: [txn, ...x.txns] } : x))
    : [...state.customers, { id, name: cname, balance: oldDebt, txns: [txn] }];
  return applyPayment({ ...state, customers }, id, amount, now);
}

/** Adds arriving goods to stock; new products keep the two prices the merchant typed. */
export function applyRestock(state: State, items: RestockItem[], now = new Date().toISOString()): State {
  if (!items.length || items.some((i) => !i.name.trim() || !Number.isFinite(i.qty) || i.qty <= 0 || !Number.isFinite(i.price) || i.price < 0)) throw new Error("حدد المنتج والكمية والسعر الصحيحين");
  let products = state.products.map((p) => ({ ...p }));
  for (const it of items) {
    const p = it.createNew ? undefined : it.productId ? products.find((x) => x.id === it.productId) : findProduct(products, it.name);
    if (it.productId && !p) throw new Error("المنتج المحدد لم يعد موجوداً");
    if (!p && !it.createNew && matchProduct(products, it.name).candidates.length) throw new Error("حدد المنتج المقصود أو أكد إضافته كمنتج جديد");
    if (!p && it.price <= 0) throw new Error("حدد سعر المنتج الجديد");
    if (p) { if (it.price > 0) p.price = it.price; p.stock += it.qty * (it.size ?? (it.inBulk && p.bulk ? p.bulk.size : 1)); }
    else {
      const size = it.inBulk && it.bulk ? it.bulk.size : 1;
      products = [...products, { id: uid(), name: it.name, price: it.price, unit: it.unit || "حبة", bulk: it.bulk, stock: it.qty * size, minStock: it.bulk ? it.bulk.size : 5, sold7d: 0, soldPrev7d: 0 }];
    }
  }
  const entry: LogEntry = { id: uid(), date: now, kind: "restock", customer: "", total: 0, paid: 0, debt: 0, items: items.map((i) => ({ name: i.name, qty: i.qty, price: 0, unit: i.inBulk && i.bulk ? i.bulk.unit : (findProduct(state.products, i.name) && i.inBulk ? findProduct(state.products, i.name)?.bulk?.unit : i.unit) })) };
  return { ...state, products, log: [entry, ...(state.log ?? [])] };
}

export const dayKey = (iso: string | Date) => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

export interface DayReport { sales: number; cash: number; credit: number; collected: number; transfers: number; cashCollected: number; salesCount: number; restocks: number; top: { name: string; unit: string; qty: number; total: number }[]; entries: LogEntry[] }
/** Totals for one local day from the operations log. */
export function dayReport(log: LogEntry[], day: string): DayReport {
  const entries = log.filter((e) => dayKey(e.date) === day);
  const r: DayReport = { sales: 0, cash: 0, credit: 0, collected: 0, transfers: 0, cashCollected: 0, salesCount: 0, restocks: 0, top: [], entries };
  const top = new Map<string, { name: string; unit: string; qty: number; total: number }>();
  for (const e of entries) {
    if (e.kind === "sale") {
      r.sales += e.total; r.cash += e.paid; r.credit += e.debt; r.salesCount++;
      for (const i of e.items) { const k = `${i.name}|${i.unit ?? ""}`; const t = top.get(k) ?? { name: i.name, unit: i.unit ?? "", qty: 0, total: 0 }; t.qty += i.qty; t.total += i.qty * i.price; top.set(k, t); }
    } else if (e.kind === "payment") { r.collected += e.paid; if (e.receipt) r.transfers += e.paid; else r.cashCollected += e.paid; }
    else r.restocks++;
  }
  r.top = [...top.values()].sort((a, b) => b.total - a.total).slice(0, 5);
  return r;
}

export const daysLeft = (p: Product) => (p.sold7d > 0 ? p.stock / (p.sold7d / 7) : Infinity);
export const needsReorder = (p: Product) => p.stock <= p.minStock || daysLeft(p) < 4;
export const currency = (r: Region) => (r === "north" ? "ر.ي قديم" : "ر.ي جديد");
export const fmt = (n: number) => (Math.round(n) === 0 ? "0" : Math.round(n).toLocaleString("ar-EG"));

/** A plain-text customer statement suitable for copying or sending through WhatsApp. */
export function customerStatement(customer: Customer, shop: string, region: Region): string {
  const cur = currency(region);
  const output = [`كشف حساب: ${customer.name}`, `من: ${shop}`, ""];
  if (customer.txns.length === 0) output.push("لا توجد عمليات تفصيلية مسجلة.");
  for (const txn of customer.txns) {
    output.push(`${new Date(txn.date).toLocaleDateString("ar-EG")} — ${txn.kind === "sale" ? "مبيعة" : "سداد"}`);
    for (const item of txn.items) {
      output.push(`• ${qfmt(item.qty)} ${item.unit ?? ""} ${item.name} — ${fmt(item.qty * item.price)} ${cur}`);
    }
    if (txn.kind === "sale") output.push(`الإجمالي ${fmt(txn.total)} ${cur} · المدفوع ${fmt(txn.paid)} ${cur} · الآجل ${fmt(txn.debt)} ${cur}`);
    else output.push(`المبلغ المسدد: ${fmt(txn.paid)} ${cur}`);
    output.push("");
  }
  output.push(`الرصيد المتبقي: ${fmt(customer.balance)} ${cur}`);
  output.push(customer.balance > 0 ? "نرجو التسديد في أقرب وقت مناسب. شكراً لتعاملكم معنا." : "لا يوجد رصيد مستحق. شكراً لك.");
  return output.join("\n");
}

export function demoState(m: Merchant): State {
  const k = m.region === "north" ? 1 : 3.2;
  const r = (n: number) => Math.round(n * k);
  const P = (name: string, unit: string, price: number, bulk: Bulk | undefined, stock: number, minStock: number, sold7d: number, soldPrev7d: number): Product =>
    ({ id: uid(), name, unit, price: r(price), bulk: bulk ? { ...bulk, price: r(bulk.price) } : undefined, stock, minStock, sold7d, soldPrev7d });
  const now = Date.now();
  const d = (days: number) => new Date(now - days * 864e5).toISOString();
  const rice = P("رز الشعلان 10 كيلو", "حبة", 15000, undefined, 12, 4, 9, 10);
  const riceKg = P("رز الشعلان كيلو", "كيلو", 1800, undefined, 30, 10, 40, 45);
  const sugar = P("سكر كيلو", "كيلو", 1100, undefined, 15, 25, 60, 45);
  const tuna = P("تونة الغواص", "علبة", 1200, undefined, 40, 12, 30, 26);
  const oil = P("زيت لتر", "لتر", 2500, undefined, 60, 20, 25, 28);
  const today = (h: number) => { const t = new Date(); t.setHours(h, 15, 0, 0); return t.toISOString(); };
  const log: LogEntry[] = [
    { id: uid(), date: today(9), kind: "sale", customer: "", items: [{ name: rice.name, qty: 1, price: rice.price, unit: "حبة" }, { name: tuna.name, qty: 5, price: tuna.price, unit: "علبة" }, { name: sugar.name, qty: 7, price: sugar.price, unit: "كيلو" }], total: 0, paid: 0, debt: 0 },
    { id: uid(), date: today(11), kind: "sale", customer: "عبدالله الحميري", items: [{ name: oil.name, qty: 4, price: oil.price, unit: "لتر" }, { name: riceKg.name, qty: 3, price: riceKg.price, unit: "كيلو" }], total: 0, paid: 0, debt: 0 },
  ].map((e) => { const t = e.items.reduce((a, i) => a + i.qty * i.price, 0); return { ...e, total: t, paid: e.customer ? 0 : t, debt: e.customer ? t : 0 } as LogEntry; });
  const salesToday = log.reduce((a, e) => a + e.total, 0);
  return {
    merchant: m, cashToday: log.reduce((a, e) => a + e.paid, 0), salesToday, salesYesterday: Math.round(salesToday * 0.88), log,
    products: [rice, riceKg, sugar, tuna, P("حليب الممتاز 200 جرام", "علبة", 3500, undefined, 9, 10, 14, 12), oil, P("شاي الكبوس", "باكت", 2500, undefined, 25, 8, 2, 11)],
    customers: [
      { id: uid(), name: "أبو صقر", phone: "777123456", balance: r(58000), txns: [{ id: uid(), date: d(3), kind: "sale", items: [{ name: rice.name, qty: 1, price: rice.price, unit: "حبة" }, { name: sugar.name, qty: 20, price: sugar.price, unit: "كيلو" }], total: rice.price + 20 * sugar.price, paid: rice.price + 20 * sugar.price - r(58000), debt: r(58000) }] },
      { id: uid(), name: "عبدالله الحميري", balance: r(15500) + log[1]!.debt, txns: [{ id: uid(), date: log[1]!.date, kind: "sale", items: log[1]!.items, total: log[1]!.total, paid: 0, debt: log[1]!.debt }] },
      { id: uid(), name: "أم مراد", balance: r(7000), txns: [] },
    ],
  };
}

export const emptyShop = (m: Merchant | null): State => ({ merchant: m, products: [], customers: [], cashToday: 0, salesToday: 0, salesYesterday: 0, log: [] });
