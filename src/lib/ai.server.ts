import { generateResponse, GatewayError } from "@lovable.dev/ai-gateway";

type Fmt = { type: "json_schema"; name: string; schema: Record<string, unknown>; strict: true };

export async function askModel(instructions: string, input: string, format?: Fmt, image?: string): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  try {
    const res = await generateResponse({
      model: "openai/gpt-6-astra",
      instructions,
      input: [{ role: "user", content: image ? [{ type: "input_text", text: input }, { type: "input_image", image_url: image, detail: "high" }] : input }],
      ...(format ? { text: { format } } : {}),
    });
    let text = "";
    for (const item of res.output ?? []) {
      if (item.type === "message") for (const c of item.content) if (c.type === "output_text") text += c.text;
    }
    return { ok: true, text };
  } catch (e) {
    console.error(e);
    if (e instanceof GatewayError) {
      if (e.code === "payment_required" || e.httpStatus === 402) return { ok: false, error: "نفد رصيد الذكاء الاصطناعي" };
      if (e.httpStatus === 429) return { ok: false, error: "ضغط كبير، حاول بعد لحظات" };
    }
    return { ok: false, error: "تعذر الاتصال بالمساعد" };
  }
}

export async function transcribe(file: Blob): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  try {
    const { transcribeAudio } = await import("@lovable.dev/ai-gateway");
    const res = await transcribeAudio({ model: "openai/gpt-transcribe", file, language: "ar", response_format: "json", prompt: "تاجر بقالة يمني يتكلم باللهجة اليمنية: سجل على أبو صقر قطمة رز الشعلان، علب تونة الغواص، حليب الممتاز، دفع كاش والباقي آجل." });
    const text = typeof res === "string" ? res : (res as { text?: string }).text ?? "";
    return { ok: true, text };
  } catch (e) {
    console.error("transcribe failed", file.type, file.size, JSON.stringify((e as { toJSON?: () => unknown }).toJSON?.() ?? String(e)));
    return { ok: false, error: "تعذر تحويل الصوت إلى نص" };
  }
}
