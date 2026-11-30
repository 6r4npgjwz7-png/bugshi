import { supabase } from "@/integrations/supabase/client";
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
async function flush() {
  const s = pending; pending = null;
  if (!s) return;
  const { data } = await supabase.auth.getSession();
  const uid = data.session?.user.id;
  if (!uid) return;
  await supabase.from("shops").upsert({ user_id: uid, data: s as never, updated_at: new Date().toISOString() });
}
export function queuePush(s: State) {
  if (typeof window === "undefined") return;
  pending = s;
  clearTimeout(timer);
  timer = setTimeout(() => { void flush(); }, 800);
}

export async function signUpShop(phone: string, pin: string, s: State): Promise<string | null> {
  const { data, error } = await supabase.auth.signUp(creds(phone, pin));
  if (error) return /already|registered|exists/i.test(error.message) ? "هذا الرقم مسجل من قبل. اضغط «عندي بقالة سابقة» وادخل برمزك." : "ما قدرنا نسجل البقالة، تأكد من الإنترنت وحاول مرة ثانية.";
  const uid = data.user?.id;
  if (!uid || !data.session) return "ما قدرنا نسجل البقالة، حاول مرة ثانية.";
  const { error: e2 } = await supabase.from("shops").upsert({ user_id: uid, data: s as never });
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
  const { data: row, error } = await supabase.from("shops").select("data").eq("user_id", uid).maybeSingle();
  if (error) return { error: "ما قدرنا نجيب بيانات البقالة، تأكد من الإنترنت." };
  const st = row?.data as unknown as State | undefined;
  if (!st || !st.merchant) return { error: "ما لقينا بقالة لهذا الرقم." };
  return { state: st };
}

export async function signOutShop() {
  clearTimeout(timer); pending = null;
  await supabase.auth.signOut();
}
