import { describe, it, expect } from "vitest";
import { applySale, applyPayment, type State } from "@/lib/ledger";

const base: State = {
  merchant: null, cashToday: 0, salesToday: 0, salesYesterday: 0,
  products: [{ id: "r", name: "رز الشعلان", price: 32000, stock: 5, minStock: 2, unit: "قطمة", sold7d: 0, soldPrev7d: 0 }],
  customers: [{ id: "a", name: "أبو صقر", balance: 10000, txns: [] }],
};

describe("ledger", () => {
  it("records cash paid and the remainder as customer debt, deducting stock", () => {
    const s = applySale(base, { customer: "ابو صقر", paid: 20000, items: [{ name: "رز الشعلان", qty: 1, price: 32000 }, { name: "تونة", qty: 5, price: 1200 }] });
    expect(s.cashToday).toBe(20000);
    expect(s.customers[0]?.balance).toBe(10000 + 18000);
    expect(s.products.find((p) => p.id === "r")?.stock).toBe(4);
  });
  it("adds an unknown product to inventory at the given price", () => {
    const s = applySale(base, { customer: "", paid: 6000, items: [{ name: "تونة", qty: 5, price: 1200 }] });
    expect(s.products.find((p) => p.name === "تونة")?.price).toBe(1200);
  });
  it("payment reduces debt and adds cash", () => {
    const s = applyPayment(base, "a", 4000);
    expect(s.customers[0]?.balance).toBe(6000);
    expect(s.cashToday).toBe(4000);
  });
});
