import { useState } from "react";
import { ChevronDown, HandCoins, LogIn, Mic, PackageCheck } from "lucide-react";
import logo from "@/assets/buqshi_mark.png.asset.json";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { UsageGuide } from "./UsageGuide";

const features = [
  {
    icon: Mic,
    title: "سجّل مبيعاتك بسرعتك",
    text: "ودّع الدفاتر، وسجّل مبيعاتك بالصوت أو الكتابة في ثوانٍ.",
  },
  {
    icon: HandCoins,
    title: "ديون زبائنك واضحة",
    text: "لا تنشغل بحساب الديون، تابع مين سدّد ومين باقي عليه.",
  },
  {
    icon: PackageCheck,
    title: "مخزونك تحت عينك",
    text: "راقب مخزونك أولًا بأول، ولا تنتظر حتى تنفد منتجاتك.",
  },
];

export function Welcome({ onLogin }: { onLogin: () => void }) {
  const [guideOpen, setGuideOpen] = useState(false);

  return (
    <div className="min-h-screen bg-linear-to-b from-secondary via-background to-background">
      <header className="mx-auto flex max-w-md items-center justify-between px-5 py-4">
        <div className="flex items-center gap-2">
          <img src={logo.url} alt="شعار بُقشي" className="size-12 object-contain mix-blend-multiply" />
          <span className="text-lg font-bold text-primary">بُقشي</span>
        </div>
        <Button variant="ghost" size="sm" onClick={onLogin} className="rounded-full px-3 font-semibold text-primary">
          تسجيل الدخول
        </Button>
      </header>

      <main className="mx-auto max-w-md px-5 pb-10 pt-5">
        <section className="text-center">
          <span className="inline-flex rounded-full bg-accent px-3 py-1 text-xs font-semibold text-accent-foreground">إدارة ذكية لبقالتك</span>
          <h1 className="mt-4 text-2xl font-bold leading-[1.7] text-foreground">
            بُقشي يساعدك تدير بقالتك بسهولة
          </h1>
          <p className="mx-auto mt-2 max-w-sm text-base leading-8 text-muted-foreground">
            وتتابع مبيعاتك وديون زبائنك ومخزونك من مكان واحد
          </p>
        </section>

        <section aria-label="مميزات بُقشي" className="mt-7 space-y-3">
          {features.map(({ icon: Icon, title, text }, index) => (
            <article key={title} className="relative overflow-hidden rounded-3xl border bg-card p-4 shadow-sm shadow-primary/5">
              <span aria-hidden className="absolute inset-y-4 start-0 w-1 rounded-e-full bg-primary" />
              <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3.5">
                <span className={cn("flex size-11 items-center justify-center rounded-2xl", index === 1 ? "bg-accent text-accent-foreground" : "bg-secondary text-secondary-foreground")}>
                  <Icon className="size-5" />
                </span>
                <div>
                  <h2 className="font-bold text-foreground">{title}</h2>
                  <p className="mt-1 text-sm leading-7 text-muted-foreground">{text}</p>
                </div>
              </div>
            </article>
          ))}
        </section>

        <section className="mt-6">
          <button
            type="button"
            aria-expanded={guideOpen}
            aria-controls="welcome-usage-guide"
            onClick={() => setGuideOpen((open) => !open)}
            className="flex w-full items-center justify-between rounded-2xl border border-primary/25 bg-secondary/60 px-4 py-3.5 text-start font-bold text-primary transition active:scale-[0.99]"
          >
            <span>كيف تستخدم بُقشي؟</span>
            <ChevronDown className={cn("size-5 transition-transform", guideOpen && "rotate-180")} />
          </button>
          {guideOpen && (
            <div className="mt-3 rounded-3xl bg-secondary/35 p-2.5">
              <UsageGuide id="welcome-usage-guide" />
            </div>
          )}
        </section>

        <Button size="lg" onClick={onLogin} className="mt-6 h-14 w-full rounded-2xl text-base font-bold shadow-lg shadow-primary/20">
          <LogIn className="size-5" />
          تسجيل الدخول
        </Button>
        <p className="mt-3 text-center text-xs leading-5 text-muted-foreground">خطوة واحدة لتسجيل بياناتك والبدء في إدارة بقالتك.</p>
      </main>
    </div>
  );
}
