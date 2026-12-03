import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import type { State } from "./ledger";

// Phone + 4-digit PIN accounts: the phone becomes an internal sign-in address, no SMS.
export const phoneDigits = (p: string) => {
  let d = p.replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("967") && d.length > 9) d = d.slice(3);
  return d;
};
const creds = (phone: string, pin: string) => ({ email: `${phoneDigits(phone)}@buqshi.app`, password: `buqshi-${pin}` });

let timer: ReturnType<typeof setTimeout> | undefined;
let pending: State | null = null;
let version: string | null = null;
let writing: Promise<void> = Promise.resolve();
export function acceptCloudVersion(value: string) { version = value; }
export async function flushShop() {
  clearTimeout(timer);
  const work = writing.catch(() => {}).then(async () => {
    const s = pending;
    if (!s) return;
    const { data } = await supabase.auth.getSession();
    const uid = data.session?.user.id;
    if (!uid) { pending = null; return; }
    if (!version) throw new Error("أعد فتح البقالة قبل مشاركة رابط السداد");
    const { data: saved, error } = await supabase.from("shops").update({ data: s as never, updated_at: new Date().toISOString() }).eq("user_id", uid).eq("updated_at", version).select("updated_at").maybeSingle();
    if (error || !saved) throw new Error("تعذر الحفظ أو تغيّرت البقالة من جهاز آخر؛ أعد تحميلها قبل المتابعة");
    version = saved.updated_at;
    if (pending === s) pending = null;
  });
  writing = work;
  await work;
  if (pending) await flushShop();
}
export function queuePush(s: State) {
  if (typeof window === "undefined") return;
  pending = s;
  clearTimeout(timer);
  timer = setTimeout(() => { void flushShop().catch(e => toast.error(e instanceof Error ? e.message : "تعذر حفظ البقالة")); }, 800);
}

export async function signUpShop(phone: string, pin: string, s: State): Promise<string | null> {
  const { data, error } = await supabase.auth.signUp(creds(phone, pin));
  if (error) return /already|registered|exists/i.test(error.message) ? "هذا الرقم مسجل من قبل. اضغط «عندي بقالة سابقة» وادخل برمزك." : "ما قدرنا نسجل البقالة، تأكد من الإنترنت وحاول مرة ثانية.";
  const uid = data.user?.id;
  if (!uid || !data.session) return "ما قدرنا نسجل البقالة، حاول مرة ثانية.";
  const { data: row, error: e2 } = await supabase.from("shops").upsert({ user_id: uid, data: s as never }).select("updated_at").single();
  if (row) version = row.updated_at;
  return e2 ? "تسجلت البقالة لكن ما انحفظت البيانات، حاول مرة ثانية." : null;
}

export async function signInShop(phone: string, pin: string): Promise<{ state?: State; error?: string }> {
  const { data, error } = await supabase.auth.signInWithPassword(creds(phone, pin));
  if (error || !data.user) return { error: "رقم الجوال أو الرمز السري غير صحيح." };
  return pullShop(data.user.id);
}

export async function pullShop(uid?: string): Promise<{ state?: State; error?: string }> {
  if (!uid) {
    const { data } = await supabase.auth.getSession();
    uid = data.session?.user.id;
    if (!uid) return {};
  }
  const { data: row, error } = await supabase.from("shops").select("data,updated_at").eq("user_id", uid).maybeSingle();
  if (error) return { error: "ما قدرنا نجيب بيانات البقالة، تأكد من الإنترنت." };
  const st = row?.data as unknown as State | undefined;
  if (!st || !st.merchant) return { error: "ما لقينا بقالة لهذا الرقم." };
  if (row) version = row.updated_at;
  return { state: st };
}

export async function signOutShop() {
  clearTimeout(timer); pending = null; version = null;
  await supabase.auth.signOut();
}
