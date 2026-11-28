import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { askModel } from "./ai.server";

const ctx = z.object({ products: z.array(z.object({ name: z.string(), unit: z.string(), price: z.number(), bulkUnit: z.string().optional(), bulkPrice: z.number().optional(), bags: z.array(z.string()).optional() })), customers: z.array(z.string()) });
const UNITS = `- كل صنف اسمه كامل كما سجّله التاجر وقد يتضمن الحجم (مثل "رز الشعلان 10 كيلو" أو "حليب الممتاز 200 جرام" أو "رز الفايق كيلو"). إذا ذكر التاجر الاسم كاملاً وبوضوح فاكتبه كما في القائمة حرفياً. إذا ذكر اسماً عاماً مثل "رز" أو "أرز" ويوجد أكثر من نوع، فاكتب الاسم العام كما قاله ولا تخمّن نوعاً ولا تختَر أقرب منتج. لا تخلط بين أنواع مختلفة (الفايق غير الشعلان). إذا لم يوجد تطابق واضح فاكتب الاسم كما قاله التاجر مع الحجم.
- qty هي العدد (مثلاً "2 رز الشعلان 10 كيلو" = 2، "3 كيلو رز" يطابق صنف "رز ... كيلو" بعدد 3 فقط إذا كان النوع محدداً). اترك unit فارغاً.
- السعر الذي يذكره التاجر يُكتب كما قاله بالضبط (سعر الحبة الواحدة)، وهو سعر هذه العملية فقط وليس تعديلاً لسعر المنتج المسجل.`;

export const parseSale = createServerFn({ method: "POST" })
  .inputValidator((d) => ctx.extend({ text: z.string().min(1).max(1000) }).parse(d))
  .handler(async ({ data }) => {
    const schema = {
      type: "object", additionalProperties: false, required: ["customer", "items", "paid"],
      properties: {
        customer: { type: "string" },
        paid: { type: "number" },
        items: { type: "array", items: { type: "object", additionalProperties: false, required: ["name", "qty", "unit", "price"], properties: { name: { type: "string" }, qty: { type: "number" }, unit: { type: "string" }, price: { type: "number" } } } },
      },
    };
    const instructions = `أنت محاسب بقالة يمنية. حلّل جملة التاجر بالعامية اليمنية واستخرج: اسم الزبون (فارغ إن كان بيع نقدي بدون اسم)، الأصناف بالكمية وسعر الوحدة، والمبلغ المدفوع كاش.
- "ألف"=1000، "عشرين ألف"=20000.
${UNITS}
- إذا ذُكر سعر إجمالي لكمية فقسّمه على الكمية لسعر الوحدة.
- إذا لم يُذكر السعر ضع 0 (سيُستخدم سعر الوحدة من المخزون). طابق أسماء الزبائن مع القائمة إن وُجد تشابه. أما أسماء الأصناف فلا تطابقها إلا عندما تكون محددة وواضحة، واترك الاسم العام كما قاله التاجر ليختار النوع بنفسه.
- إذا قال "الباقي آجل/دين" فالمدفوع هو المذكور فقط. إذا لم يذكر دفعاً وذكر "على فلان" فالمدفوع 0. إذا قال "كاش" بدون مبلغ فالمدفوع كامل المبلغ.
المخزون: ${JSON.stringify(data.products)}
الزبائن: ${JSON.stringify(data.customers)}`;
    const out = await askModel(instructions, data.text, { type: "json_schema", name: "sale", schema, strict: true });
    if (!out.ok) return { error: out.error } as const;
    try { return { sale: JSON.parse(out.text) as { customer: string; paid: number; items: { name: string; qty: number; unit: string; price: number }[] } } as const; }
    catch { return { error: "تعذر فهم الجملة، حاول مرة أخرى" } as const; }
  });

export const askAssistant = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ question: z.string().min(1).max(500), snapshot: z.string().max(8000) }).parse(d))
  .handler(async ({ data }) => {
    const out = await askModel(`أنت "بُقشي"، مساعد ذكي لصاحب بقالة يمنية. أجب بالعربية فقط (فصحى مبسطة أو عامية يمنية مفهومة) ولا تستخدم أي كلمة إنجليزية. لا تكتب أرقاماً باللاتينية: اكتب الأرقام بالعربية. كن مختصراً وعملياً (3-6 أسطر) اعتماداً على بيانات البقالة التالية عند السؤال عنها. وإذا كان السؤال عاماً (مثل: ماذا يوفر صاحب بقالة جديد؟ أو نصائح للبيع والتسعير) فأجب من خبرتك العامة عن البقالات في اليمن:\n${data.snapshot}`, data.question);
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

export const parsePayment = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ text: z.string().min(1).max(1000), customers: z.array(z.string()) }).parse(d))
  .handler(async ({ data }) => {
    const schema = { type: "object", additionalProperties: false, required: ["customer", "amount"], properties: { customer: { type: "string" }, amount: { type: "number" } } };
    const out = await askModel(`أنت محاسب بقالة يمنية. التاجر يسجّل تسديد دين بالعامية اليمنية. استخرج اسم الزبون (طابقه مع القائمة واكتبه كما فيها) والمبلغ المسدد رقماً ("عشرة آلاف"=10000).\nالزبائن: ${JSON.stringify(data.customers)}`, data.text, { type: "json_schema", name: "payment", schema, strict: true });
    if (!out.ok) return { error: out.error } as const;
    try { return { payment: JSON.parse(out.text) as { customer: string; amount: number } } as const; }
    catch { return { error: "تعذر فهم الجملة، حاول مرة أخرى" } as const; }
  });

export const parseRestock = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ text: z.string().min(1).max(1000), products: ctx.shape.products }).parse(d))
  .handler(async ({ data }) => {
    const schema = { type: "object", additionalProperties: false, required: ["items"], properties: { items: { type: "array", items: { type: "object", additionalProperties: false, required: ["name", "qty", "unit", "price"], properties: { name: { type: "string" }, qty: { type: "number" }, unit: { type: "string" }, price: { type: "number" } } } } } };
    const out = await askModel(`أنت أمين مخزن بقالة يمنية. التاجر يسجّل بضاعة وصلته بالعامية اليمنية. استخرج كل صنف بالكمية وسعر البيع إن ذكره (0 إن لم يذكره). طابق الأسماء مع المخزون واكتبها كما فيه.\n${UNITS}\nالمخزون: ${JSON.stringify(data.products)}`, data.text, { type: "json_schema", name: "restock", schema, strict: true });
    if (!out.ok) return { error: out.error } as const;
    try { return { items: (JSON.parse(out.text) as { items: { name: string; qty: number; unit: string; price: number }[] }).items } as const; }
    catch { return { error: "تعذر فهم الجملة، حاول مرة أخرى" } as const; }
  });
