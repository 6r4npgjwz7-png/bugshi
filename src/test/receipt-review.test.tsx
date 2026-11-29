import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ReceiptPayment } from "@/components/buqshi/ReceiptPayment";
import { setState } from "@/lib/store";
import type { State } from "@/lib/ledger";

const read = vi.hoisted(() => vi.fn());
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/ai.functions", () => ({ readReceipt: read }));

const customer = { id: "customer", name: "أبو صالح", balance: 12000, txns: [] };
const initial: State = { merchant: null, products: [], customers: [customer], log: [], cashToday: 0, salesToday: 0, salesYesterday: 0 };
const current = (): State => JSON.parse(localStorage.getItem("buqshi-state-v1") ?? "{}");

beforeEach(() => {
  setState(initial);
  read.mockResolvedValue({ receipt: { amount: 5000, reference: "TR-123", provider: "الكريمي", currency: "YER", date: "2026-11-29", sender: "المرسل", recipient: "التاجر" } });
  Object.defineProperty(HTMLImageElement.prototype, "decode", { configurable: true, value: vi.fn().mockResolvedValue(undefined) });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ drawImage: vi.fn() } as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue("data:image/jpeg;base64,AAAA");
  Object.defineProperty(URL, "createObjectURL", { configurable: true, value: vi.fn(() => "blob:test") });
  Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: vi.fn() });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

async function prepare() {
  render(<ReceiptPayment customer={customer} onClose={vi.fn()} />);
  fireEvent.change(screen.getByLabelText("صورة سند التحويل"), { target: { files: [new File(["test"], "receipt.jpg", { type: "image/jpeg" })] } });
  const readButton = screen.getByRole("button", { name: "قراءة بيانات السند" });
  await waitFor(() => expect(readButton).toBeEnabled());
  fireEvent.click(readButton);
  await waitFor(() => expect(screen.getByLabelText("رقم العملية")).toHaveValue("TR-123"));
  return screen.getByRole("button", { name: "تأكيد وصول المبلغ وتسجيل السداد" });
}

describe("receipt confirmation rules", () => {
  it("does not deduct a read receipt until the merchant confirms arrival and submits", async () => {
    const confirm = await prepare();
    expect(confirm).toBeDisabled();
    expect(current().customers[0]?.balance).toBe(12000);
    expect(current().log).toHaveLength(0);
    fireEvent.click(screen.getByRole("checkbox"));
    expect(current().customers[0]?.balance).toBe(12000);
    fireEvent.click(confirm);
    expect(current().customers[0]?.balance).toBe(7000);
    expect(current().log[0]?.paid).toBe(5000);
    expect(JSON.stringify(current())).not.toContain("data:image");
  });
  it("requires re-verification when the reviewed amount is changed", async () => {
    const confirm = await prepare();
    fireEvent.click(screen.getByRole("checkbox"));
    expect(confirm).toBeEnabled();
    fireEvent.change(screen.getByLabelText(/المبلغ المسدد بعملة الدين/), { target: { value: "6000" } });
    expect(confirm).toBeDisabled();
    expect(current().customers[0]?.balance).toBe(12000);
  });
});