import { afterEach, describe, expect, it, vi } from "vitest";
import { askModel, transcribe } from "../lib/ai.server";

vi.mock("@lovable.dev/ai-gateway", () => ({
  generateResponse: vi.fn(async () => ({ output: [{ type: "message", content: [{ type: "output_text", text: "رد المنصة" }] }] })),
  transcribeAudio: vi.fn(async () => ({ text: "صوت المنصة" })),
  GatewayError: class extends Error {},
}));
import { generateResponse, transcribeAudio } from "@lovable.dev/ai-gateway";

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.clearAllMocks(); });

describe("provider selection", () => {
  it("uses direct Responses with original prompts and review schema", async () => {
    vi.stubEnv("OPENAI_API_KEY", "test-only-placeholder");
    const request = vi.fn(async () => Response.json({ output: [{ type: "message", content: [{ type: "output_text", text: "رد" }] }] }));
    vi.stubGlobal("fetch", request);
    const format = { type: "json_schema" as const, name: "sale", schema: { type: "object" }, strict: true as const };
    expect(await askModel("لهجة يمنية", "سجل على أحمد", format)).toEqual({ ok: true, text: "رد" });
    const call = request.mock.calls[0] as unknown as [string, RequestInit] | undefined;
    expect(call?.[0]).toBe("https://api.openai.com/v1/responses");
    expect(JSON.parse(String(call?.[1].body))).toMatchObject({ model: "gpt-4.1", instructions: "لهجة يمنية", store: false, text: { format } });
    expect(generateResponse).not.toHaveBeenCalled();
  });
  it("returns to the original provider when the key is removed", async () => {
    vi.stubEnv("OPENAI_API_KEY", "");
    expect(await askModel("توجيه", "سؤال")).toEqual({ ok: true, text: "رد المنصة" });
    expect(await transcribe(new Blob(["audio"]))).toEqual({ ok: true, text: "صوت المنصة" });
    expect(generateResponse).toHaveBeenCalledOnce();
    expect(transcribeAudio).toHaveBeenCalledOnce();
  });
  it("reports exhausted provider credit without silently billing Lovable", async () => {
    vi.stubEnv("OPENAI_API_KEY", "test-only-placeholder");
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ error: { code: "insufficient_quota" } }, { status: 429 })));
    expect(await askModel("", "سؤال")).toEqual({ ok: false, error: "نفد رصيد OpenAI، تحقق من رصيد حسابك" });
    expect(generateResponse).not.toHaveBeenCalled();
  });
  it("reports invalid permissions without provider fallback", async () => {
    vi.stubEnv("OPENAI_API_KEY", "test-only-placeholder");
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({}, { status: 403 })));
    expect(await askModel("", "سؤال")).toEqual({ ok: false, error: "تعذر استخدام مفتاح OpenAI، تحقق من صلاحيته وصلاحياته" });
    expect(generateResponse).not.toHaveBeenCalled();
  });
  it("transcribes Arabic with the existing dialect prompt", async () => {
    vi.stubEnv("OPENAI_API_KEY", "test-only-placeholder");
    const request = vi.fn(async () => Response.json({ text: "سجل على أحمد" }));
    vi.stubGlobal("fetch", request);
    expect(await transcribe(new Blob(["audio"], { type: "audio/mp4" }))).toEqual({ ok: true, text: "سجل على أحمد" });
    const call = request.mock.calls[0] as unknown as [string, RequestInit] | undefined;
    expect(call?.[0]).toBe("https://api.openai.com/v1/audio/transcriptions");
    const form = call?.[1].body;
    expect(form).toBeInstanceOf(FormData);
    if (!(form instanceof FormData)) throw new Error("Missing audio form");
    expect(form.get("model")).toBe("gpt-4o-transcribe");
    expect(form.get("language")).toBe("ar");
    expect(transcribeAudio).not.toHaveBeenCalled();
  });
});