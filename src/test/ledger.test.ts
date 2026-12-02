import { describe, it, expect } from "vitest";
import { applySale, applyPayment, applyRestock, customerStatement, dayReport, matchProduct, matchSpokenProduct, spokenQuantity, stockLabel, type State, type Receipt } from "@/lib/ledger";

const base: State = {
  merchant: null, cashToday: 0, salesToday: 0, salesYesterday: 0, log: [],
  products: [{ id: "r", name: "رز الشعلان", price: 1000, unit: "كيلو", bulk: { unit: "قطمة", price: 32000, size: 40 }, stock: 200, minStock: 40, sold7d: 0, soldPrev7d: 0 }],
  customers: [{ id: "a", name: "أبو صقر", balance: 10000, txns: [] }],
};
const kg = (qty: number) => ({ name: "رز الشعلان", qty, price: 1000, unit: "كيلو", size: 1, productId: "r" });
const bag = (qty: number) => ({ name: "رز الشعلان", qty, price: 32000, unit: "قطمة", size: 40, productId: "r" });

describe("ledger", () => {
  it("records cash paid and the remainder as customer debt", () => {
    const s = applySale(base, { customer: "ابو صقر", paid: 20000, items: [bag(1), { name: "تونة", qty: 5, price: 1200, unit: "علبة", size: 1 }] });
    expect(s.cashToday).toBe(20000);
    expect(s.customers[0]?.balance).toBe(10000 + 18000);
  });
  it("selling 2 kilo takes 2 kilo from stock at the kilo price", () => {
    const s = applySale(base, { customer: "", paid: 2000, items: [kg(2)] });
    expect(s.products[0]?.stock).toBe(198);
    expect(s.salesToday).toBe(2000);
  });
  it("selling one قطمة takes its full size from stock at the قطمة price", () => {
    const s = applySale(base, { customer: "", paid: 32000, items: [bag(1)] });
    expect(s.products[0]?.stock).toBe(160);
    expect(s.salesToday).toBe(32000);
  });
  it("shows stock as big units plus leftover kilos", () => {
    expect(stockLabel({ ...base.products[0]!, stock: 78 })).toBe(`${(1).toLocaleString("ar-EG")} قطمة و${(38).toLocaleString("ar-EG")} كيلو`);
  });
  it("adds an unknown product at the price given", () => {
    const s = applySale(base, { customer: "", paid: 6000, items: [{ name: "تونة", qty: 5, price: 1200, unit: "علبة", size: 1 }] });
    expect(s.products.find((p) => p.name === "تونة")?.price).toBe(1200);
  });
  it("payment reduces debt and adds cash", () => {
    const s = applyPayment(base, "a", 4000);
    expect(s.customers[0]?.balance).toBe(6000);
    expect(s.cashToday).toBe(4000);
  });
  it("restock in قطمة adds its size; new product keeps both merchant prices", () => {
    const s = applyRestock(base, [
      { name: "رز الشعلان", qty: 2, inBulk: true, productId: "r", unit: "كيلو", price: 0 },
      { name: "سكر", qty: 1, inBulk: true, unit: "كيلو", price: 1100, bulk: { unit: "كيس", price: 52000, size: 50 } },
    ]);
    expect(s.products[0]?.stock).toBe(280);
    const sugar = s.products.find((p) => p.name === "سكر");
    expect(sugar?.stock).toBe(50);
    expect(sugar?.price).toBe(1100);
    expect(sugar?.bulk?.price).toBe(52000);
  });
  it("day report splits sales into cash and credit and counts collections", () => {
    const now = new Date(); const iso = now.toISOString();
    let s = applySale(base, { customer: "أبو صقر", paid: 10000, items: [bag(1)] }, iso);
    s = applyPayment(s, "a", 5000, iso);
    const r = dayReport(s.log, `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`);
    expect(r.sales).toBe(32000); expect(r.cash).toBe(10000); expect(r.credit).toBe(22000); expect(r.collected).toBe(5000);
  });
});

describe("smart sale product matching and prices", () => {
  const products: State["products"] = [
    { id: "f", name: "رز الفايق 10 كيلو", price: 15000, unit: "حبة", stock: 10, minStock: 2, sold7d: 0, soldPrev7d: 0 },
    { id: "s", name: "رز الشعلان 10 كيلو", price: 14000, unit: "حبة", stock: 10, minStock: 2, sold7d: 0, soldPrev7d: 0 },
  ];
  it("selects a fully named product exactly", () => {
    expect(matchProduct(products, "رز الفايق 10 كيلو").product?.id).toBe("f");
  });
  it("shows both rice types instead of choosing the first similar name", () => {
    const match = matchProduct(products, "رز");
    expect(match.product).toBeUndefined();
    expect(match.candidates.map((p) => p.id)).toEqual(["f", "s"]);
  });
  it("does not link an unknown product to a similar product", () => {
    const match = matchProduct(products, "رز مزة");
    expect(match.product).toBeUndefined();
  });
  it("keeps the stored price when this sale uses 500 instead of 1800", () => {
    const state: State = { ...base, products: [{ id: "r", name: "رز الشعلان كيلو", price: 1800, unit: "كيلو", stock: 20, minStock: 2, sold7d: 0, soldPrev7d: 0 }] };
    const s = applySale(state, { customer: "", paid: 500, items: [{ name: "رز الشعلان كيلو", qty: 1, price: 500, unit: "كيلو", size: 1, productId: "r" }] });
    expect(s.products[0]?.price).toBe(1800);
    expect(s.log[0]?.items[0]?.price).toBe(500);
    expect(s.products[0]?.stock).toBe(19);
  });
  it("adds an explicitly new product instead of attaching it to a similar name", () => {
    const s = applySale({ ...base, products }, { customer: "", paid: 1000, items: [{ name: "رز مزة", qty: 1, price: 1000, unit: "كيلو", size: 1, createNew: true }] });
    expect(s.products.find((p) => p.name === "رز مزة")?.price).toBe(1000);
    expect(s.products.find((p) => p.id === "f")?.stock).toBe(10);
  });
});

describe("bag sizes", () => {
  const p = { id: "x", name: "رز", price: 1800, unit: "كيلو", bulk: { unit: "كيس", price: 8000, size: 5 }, bags: [{ unit: "كيس", price: 15000, size: 10 }], stock: 0, minStock: 5, sold7d: 0, soldPrev7d: 0 };
  it("picks the bag by spoken size", async () => {
    const { pickUnit } = await import("@/lib/ledger");
    expect(pickUnit(p, "كيس 10 كيلو").price).toBe(15000);
    expect(pickUnit(p, "كيس ٥ كيلو").price).toBe(8000);
  });
  it("loose kilos use the merchant's kilo price, not a bag", async () => {
    const { pickUnit } = await import("@/lib/ledger");
    expect(pickUnit(p, "كيلو")).toMatchObject({ price: 1800, size: 1 });
  });
});

describe("customer statement", () => {
  it("includes every sale and payment and the exact remaining balance", () => {
    const statement = customerStatement({
      id: "c1", name: "أبو صالح", balance: 5000,
      txns: [
        { id: "t2", date: "2026-11-28T12:00:00.000Z", kind: "payment", items: [], total: 0, paid: 2000, debt: -2000 },
        { id: "t1", date: "2026-11-27T12:00:00.000Z", kind: "sale", items: [{ name: "سكر", qty: 2, price: 5000, unit: "كيلو" }], total: 10000, paid: 3000, debt: 7000 },
      ],
    }, "بقالة البركة", "north");

    expect(statement).toContain("كشف حساب: أبو صالح");
    expect(statement).toContain("٢ كيلو سكر — ١٠٬٠٠٠ ر.ي قديم");
    expect(statement).toContain("المدفوع ٣٬٠٠٠ ر.ي قديم · الآجل ٧٬٠٠٠ ر.ي قديم");
    expect(statement).toContain("المبلغ المسدد: ٢٬٠٠٠ ر.ي قديم");
    expect(statement).toContain("الرصيد المتبقي: ٥٬٠٠٠ ر.ي قديم");
  });
});

describe("merchant trial regressions", () => {
  it("does not trust an AI-expanded rice size when the merchant only named the brand", () => {
    const products = [10, 1].map((size) => ({ ...base.products[0], id: String(size), name: `رز الشعلان ${size} كيلو`, price: 1800, unit: "حبة", stock: 20, minStock: 2, sold7d: 0, soldPrev7d: 0 }));
    const result = matchSpokenProduct(products, "رز الشعلان 10 كيلو", "سجل بيع 3 أكياس من رز الشعلان");
    expect(result.product).toBeUndefined();
    expect(result.candidates.map((p) => p.id)).toEqual(["10", "1"]);
  });
  it("does not trust an invented chocolate type", () => {
    const products = ["جالكسي", "كيت كات"].map((brand) => ({ id: brand, name: `شوكولاتة ${brand}`, price: 500, unit: "حبة", stock: 10, minStock: 2, sold7d: 0, soldPrev7d: 0 }));
    const result = matchSpokenProduct(products, "شوكولاتة جالكسي", "سجل بيع 3 شوكولاتة");
    expect(result.product).toBeUndefined(); expect(result.candidates).toHaveLength(2);
  });
  it("keeps a fully named product resolvable from the original command", () => {
    expect(matchSpokenProduct(base.products, "رز الشعلان", "سجل بيع 3 رز الشعلان").product?.id).toBe("r");
  });
  it("adds the merchant-edited milk name and records 2 units at 300", () => {
    const state = applySale(base, { customer: "", paid: 600, items: [{ name: "حليب جديد", qty: 2, price: 300, unit: "علبة", size: 1, createNew: true }] });
    expect(state.products.find((p) => p.name === "حليب جديد")?.price).toBe(300);
    expect(state.log[0]?.total).toBe(600);
  });
  it("adds 5 new biscuits at 100 as a 500 debt for Ahmad", () => {
    const state = applySale(base, { customer: "أحمد", paid: 0, items: [{ name: "بسكويت جديد", qty: 5, price: 100, unit: "قطعة", size: 1, createNew: true }] });
    expect(state.customers.find((c) => c.name === "أحمد")?.balance).toBe(500);
    expect(state.products.find((p) => p.name === "بسكويت جديد")).toBeDefined();
  });
  it("rejects a 200 payment when Ahmad has zero debt without changing the state", () => {
    const state = { ...base, customers: [{ id: "a", name: "أحمد", balance: 0, txns: [] }] };
    const before = JSON.stringify(state);
    expect(() => applyPayment(state, "a", 200)).toThrow();
    expect(JSON.stringify(state)).toBe(before);
  });
  it("rejects 300 from a missing customer without creating cash or a log", () => {
    expect(() => applyPayment(base, "missing", 300)).toThrow();
    expect(base.log).toHaveLength(0); expect(base.cashToday).toBe(0);
  });
  it("rejects repayment greater than the debt", () => {
    expect(() => applyPayment(base, "a", 10001)).toThrow();
    expect(base.customers[0]?.balance).toBe(10000);
  });
  it("does not create a customer for a named cash sale of 2 sugar at 250", () => {
    const state = applySale(base, { customer: "محمد", paid: 500, items: [{ name: "سكر", qty: 2, price: 250, unit: "كيلو", size: 1, createNew: true }] });
    expect(state.customers).toEqual(base.customers);
    expect(state.log[0]?.customer).toBe("محمد"); expect(state.salesToday).toBe(500);
  });
  it("does not update an existing debtor's file for a fully paid sale", () => {
    const state = applySale(base, { customer: "أبو صقر", paid: 2000, items: [kg(2)] });
    expect(state.customers).toEqual(base.customers);
    expect(state.log[0]?.total).toBe(2000);
  });
  it("rejects a missing quantity instead of selling one", () => {
    expect(() => applySale(base, { customer: "أحمد", paid: 0, items: [kg(0)] })).toThrow();
    expect(base.products[0]?.stock).toBe(200);
  });
  it("does not accept an AI default of 1 without a quoted quantity", () => {
    expect(spokenQuantity(1, "", "سجل بيع رز الشعلان بالدين", base.products, "رز الشعلان")).toBe(0);
  });
  it("does not count the 10 kilo package weight as the quantity", () => {
    const product = { id: "r10", name: "رز الشعلان 10 كيلو", price: 1800, unit: "حبة", stock: 20, minStock: 2, sold7d: 0, soldPrev7d: 0 };
    expect(spokenQuantity(10, "10 كيلو", "سجل بيع رز الشعلان 10 كيلو للزبون أحمد بالدين", [product], product.name)).toBe(0);
    expect(spokenQuantity(3, "3 أكياس", "سجل بيع 3 أكياس من رز الشعلان", [product], "رز الشعلان")).toBe(3);
  });
  it("can record a valid repayment while a separate zero-debt entry remains rejected", () => {
    const state = { ...base, customers: [...base.customers, { id: "zero", name: "أحمد", balance: 0, txns: [] }] };
    expect(() => applyPayment(state, "zero", 200)).toThrow();
    const next = applyPayment(state, "a", 300);
    expect(next.customers.find((c) => c.id === "a")?.balance).toBe(9700);
    expect(next.customers.find((c) => c.id === "zero")?.balance).toBe(0);
    expect(next.log).toHaveLength(1); expect(next.cashToday).toBe(300);
  });
  it("rejects ambiguous restock without changing the first product", () => {
    expect(() => applyRestock(base, [{ name: "رز", qty: 5, price: 1000, unit: "حبة", inBulk: false }])).toThrow();
    expect(base.products[0]?.stock).toBe(200);
  });
  it("restocks a confirmed new oil independently of an existing similar name", () => {
    const state = applyRestock(base, [{ name: "رز", qty: 5, price: 1000, unit: "حبة", inBulk: false, createNew: true }]);
    expect(state.products.find((p) => p.name === "رز")?.stock).toBe(5);
    expect(state.products[0]?.stock).toBe(200);
  });
});

describe("transfer receipt payments", () => {
  const receipt: Receipt = { reference: "TR-123", provider: "الكريمي", currency: "YER", date: "2026-11-29", sender: "المرسل", recipient: "التاجر" };
  it("records one confirmed transfer and reduces the debt by the amount only", () => {
    const state = applyPayment(base, "a", 5000, "2026-11-29T12:00:00Z", receipt);
    expect(state.customers[0]?.balance).toBe(5000);
    expect(state.log[0]?.receipt?.reference).toBe("TR-123");
    expect(dayReport(state.log, "2026-11-29").collected).toBe(5000);
  });
  it("rejects a duplicate receipt after serializing and reloading the state", () => {
    const state: State = JSON.parse(JSON.stringify(applyPayment(base, "a", 2000, "2026-11-29T12:00:00Z", receipt)));
    expect(() => applyPayment(state, "a", 2000, "2026-11-29T13:00:00Z", receipt)).toThrow();
    expect(state.customers[0]?.balance).toBe(8000); expect(state.log).toHaveLength(1);
  });
  it("requires a transaction reference before recording a receipt", () => {
    expect(() => applyPayment(base, "a", 2000, "2026-11-29T12:00:00Z", { ...receipt, reference: "" })).toThrow();
  });
});

describe("natural product names", () => {
  const mk = (name: string) => ({ id: name, name, price: 100, stock: 5, minStock: 1, unit: "حبة", sold7d: 0, soldPrev7d: 0 });
  const ps = [mk("رز الفايق 10 كيلو"), mk("رز الفايق 5 كيلو"), mk("رز الشعلان 10 كيلو"), mk("تونة الغواص")];
  it("understands spoken size with أبو and trailing dot", () => {
    expect(matchSpokenProduct(ps, "أرز الفايق أبو عشرة كيلو.", "محمد اشترى أرز الفايق أبو عشرة كيلو.").product?.name).toBe("رز الفايق 10 كيلو");
  });
  it("picks the product when brand and size are said apart", () => {
    expect(matchSpokenProduct(ps, "رز الشعلان", "سجل رز الشعلان أريد 10 كيلو").product?.name).toBe("رز الشعلان 10 كيلو");
  });
  it("exact typed name with a dot still matches", () => {
    expect(matchSpokenProduct(ps, "تونة الغواص.", "سجل علبتين تونة الغواص.").product?.name).toBe("تونة الغواص");
  });
  it("still asks when the size is missing", () => {
    const m = matchSpokenProduct(ps, "رز الفايق", "سجل رز الفايق كاش");
    expect(m.product).toBeUndefined();
    expect(m.candidates.map((p) => p.name)).toEqual(expect.arrayContaining(["رز الفايق 10 كيلو", "رز الفايق 5 كيلو"]));
  });
  it("keeps package weight out of the sale count", () => {
    expect(spokenQuantity(10, "عشرة", "سجل رز الفايق أبو عشرة كيلو", ps, "رز الفايق 10 كيلو")).toBe(0);
    expect(spokenQuantity(2, "اثنين", "سجل اثنين رز الفايق أبو عشرة كيلو", ps, "رز الفايق 10 كيلو")).toBe(2);
  });
});
