import { describe, it, expect } from "vitest";
import { applySale, applyPayment, applyRestock, customerStatement, dayReport, matchProduct, stockLabel, type State } from "@/lib/ledger";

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
