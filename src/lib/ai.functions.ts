import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { askModel } from "./ai.server";

const ctx = z.object({ products: z.array(z.object({ name: z.string(), price: z.number() })), customers: z.array(z.string()) });

export const parseSale = createServerFn({ method: "POST" })
  .inputValidator((d) => ctx.extend({ text: z.string().min(1).max(1000) }).parse(d))
  .handler(async ({ data }) => {
    const schema = {
      type: "object", additionalProperties: false, required: ["customer", "items", "paid"],
      properties: {
        customer: { type: "string" },
        paid: { type: "number" },
        items: { type: "array", items: { type: "object", additionalProperties: false, required: ["name", "qty", "price"], properties: { name: { type: "string" }, qty: { type: "number" }, price: { type: "number" } } } },
      },
    };
    const instructions = `أنت محاسب بقالة يمنية. حلّل جملة التاجر بالعامية اليمنية واستخرج: اسم الزبون (فارغ إن كان بيع نقدي بدون اسم)، الأصناف بالكمية وسعر الوحدة، والمبلغ المدفوع كاش.
- "ألف"=1000، "عشرين ألف"=20000، "قطمة"=كيس كبير (كمية 1).
- إذا ذُكر سعر إجمالي لكمية فقسّمه على الكمية لسعر الوحدة.
- إذا لم يُذكر السعر استخدم سعر المخزون. طابق أسماء الأصناف والزبائن مع القوائم إن وُجد تشابه واكتب الاسم كما في القائمة.
- إذا قال "الباقي آجل/دين" فالمدفوع هو المذكور فقط. إذا لم يذكر دفعاً وذكر "على فلان" فالمدفوع 0. إذا قال "كاش" بدون مبلغ فالمدفوع كامل المبلغ.
المخزون: ${JSON.stringify(data.products)}
الزبائن: ${JSON.stringify(data.customers)}`;
    const out = await askModel(instructions, data.text, { type: "json_schema", name: "sale", schema, strict: true });
    if (!out.ok) return { error: out.error } as const;
    try { return { sale: JSON.parse(out.text) as { customer: string; paid: number; items: { name: string; qty: number; price: number }[] } } as const; }
    catch { return { error: "تعذر فهم الجملة، حاول مرة أخرى" } as const; }
  });

export const askAssistant = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ question: z.string().min(1).max(500), snapshot: z.string().max(8000) }).parse(d))
  .handler(async ({ data }) => {
    const out = await askModel(`أنت "بُقشي"، مساعد ذكي لصاحب بقالة يمنية. أجب بالعربية فقط (فصحى مبسطة أو عامية يمنية مفهومة) ولا تستخدم أي كلمة إنجليزية. لا تكتب أرقاماً باللاتينية: اكتب الأرقام بالعربية. كن مختصراً وعملية (3-5 أسطر) اعتماداً على بيانات البقالة التالية فقط، وإن لم تكفِ البيانات قل ذلك بصراحة:\n${data.snapshot}`, data.question);
    return out.ok ? { answer: out.text } : { error: out.error };
  });

export const transcribeVoice = createServerFn({ method: "POST" })
  .inputValidator((d) => {
    if (!(d instanceof FormData)) throw new Error("FormData required");
    const f = d.get("audio");
    if (!(f instanceof Blob) || f.size === 0 || f.size > 10_000_000) throw new Error("ملف صوت غير صالح");
    return f;
  })
  .handler(async ({ data }) => {
    const { transcribe } = await import("./ai.server");
    const out = await transcribe(data);
    return out.ok ? { text: out.text } : { error: out.error };
  });
