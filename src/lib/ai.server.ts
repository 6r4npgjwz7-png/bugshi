import { generateResponse, GatewayError } from "@lovable.dev/ai-gateway";

type Fmt = { type: "json_schema"; name: string; schema: Record<string, unknown>; strict: true };

// Called only from server-function handlers; never read credentials at module scope.
function providerKey() { return process.env['OPENAI_API_KEY']; }

function providerError(status: number): string {
  if (status === 402 || status === 429) return status === 402 ? "نفد رصيد OpenAI، تحقق من رصيد حسابك" : "ضغط أو حد استخدام في OpenAI، تحقق من الرصيد وحاول بعد لحظات";
  if (status === 401 || status === 403) return "تعذر استخدام مفتاح OpenAI، تحقق من صلاحيته وصلاحياته";
  return "تعذر الاتصال بمساعد OpenAI، حاول مرة أخرى";
}

type ModelOutput = { output?: { type: string; content?: { type: string; text?: string }[] }[] };
function outputText(response: ModelOutput): string {
  let text = "";
  for (const item of response.output ?? []) {
    if (item.type === "message") for (const c of item.content ?? []) if (c.type === "output_text") text += c.text ?? "";
  }
  return text;
}

export async function askModel(instructions: string, input: string, format?: Fmt, image?: string): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  try {
    const key = providerKey();
    const content = image ? [{ type: "input_text", text: input }, { type: "input_image", image_url: image, detail: "high" }] : input;
    if (key) {
      const response = await fetch("https://api.openai.com/v1/responses", {
        method: "POST", redirect: "manual", signal: AbortSignal.timeout(90_000),
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model: "gpt-4.1", instructions, input: [{ role: "user", content }], store: false, ...(format ? { text: { format } } : {}) }),
      });
      if (!response.ok) {
        const error = await response.json().catch(() => null) as { error?: { code?: string } } | null;
        return { ok: false, error: error?.error?.code === "insufficient_quota" ? "نفد رصيد OpenAI، تحقق من رصيد حسابك" : providerError(response.status) };
      }
      const text = outputText(await response.json() as ModelOutput);
      return text ? { ok: true, text } : { ok: false, error: "لم يصل رد من المساعد، حاول مرة أخرى" };
    }
    const res = await generateResponse({
      model: "openai/gpt-6-astra",
      instructions,
      input: [{ role: "user", content: image ? [{ type: "input_text", text: input }, { type: "input_image", image_url: image, detail: "high" }] : input }],
      ...(format ? { text: { format } } : {}),
    });
    return { ok: true, text: outputText(res) };
  } catch (e) {
    if (e instanceof GatewayError) {
      if (e.code === "payment_required" || e.httpStatus === 402) return { ok: false, error: "نفد رصيد الذكاء الاصطناعي" };
      if (e.httpStatus === 429) return { ok: false, error: "ضغط كبير، حاول بعد لحظات" };
    }
    return { ok: false, error: "تعذر الاتصال بالمساعد" };
  }
}

export async function transcribe(file: Blob): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  try {
    const key = providerKey();
    const prompt = "تاجر بقالة يمني يتكلم باللهجة اليمنية: سجل على أبو صقر قطمة رز الشعلان، علب تونة الغواص، حليب الممتاز، دفع كاش والباقي آجل.";
    if (key) {
      const form = new FormData();
      const extension = file.type.includes("mp4") ? "mp4" : file.type.includes("ogg") ? "ogg" : file.type.includes("wav") ? "wav" : "webm";
      form.append("file", file, `voice.${extension}`);
      form.append("model", "gpt-4o-transcribe");
      form.append("language", "ar");
      form.append("response_format", "json");
      form.append("prompt", prompt);
      const response = await fetch("https://api.openai.com/v1/audio/transcriptions", {
        method: "POST", redirect: "manual", signal: AbortSignal.timeout(90_000),
        headers: { Authorization: `Bearer ${key}` }, body: form,
      });
      if (!response.ok) {
        const error = await response.json().catch(() => null) as { error?: { code?: string } } | null;
        return { ok: false, error: error?.error?.code === "insufficient_quota" ? "نفد رصيد OpenAI، تحقق من رصيد حسابك" : providerError(response.status) };
      }
      const result = await response.json() as { text?: string };
      return result.text?.trim() ? { ok: true, text: result.text } : { ok: false, error: "لم يُسمع كلام واضح، حاول مرة أخرى" };
    }
    const { transcribeAudio } = await import("@lovable.dev/ai-gateway");
    const res = await transcribeAudio({ model: "openai/gpt-transcribe", file, language: "ar", response_format: "json", prompt });
    const text = typeof res === "string" ? res : (res as { text?: string }).text ?? "";
    return { ok: true, text };
  } catch {
    return { ok: false, error: "تعذر تحويل الصوت إلى نص" };
  }
}
