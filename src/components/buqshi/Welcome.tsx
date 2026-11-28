import { useState } from "react";
import { ArrowLeft, ChevronDown, HandCoins, Mic, PackageCheck } from "lucide-react";
import logo from "@/assets/buqshi_mark.png.asset.json";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { UsageGuide } from "./UsageGuide";

const features = [
  {
    icon: Mic,
    title: "سجّل مبيعاتك بصوتك",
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

export function Welcome({ onLogin, loginLabel = "تسجيل الدخول" }: { onLogin: () => void; loginLabel?: string }) {
  const [guideOpen, setGuideOpen] = useState(false);

  return (
    <div className="buqshi-welcome min-h-screen bg-welcome text-welcome-foreground">
      <header className="mx-auto flex max-w-5xl items-center justify-between border-b border-welcome-border px-5 py-4 sm:px-8">
        <div className="flex items-center gap-2">
          <img src={logo.url} alt="شعار بُقشي" className="size-12 rounded-lg bg-welcome-foreground object-contain" />
          <span className="text-xl font-bold">بُقشي</span>
        </div>
        <Button variant="ghost" size="sm" onClick={onLogin} className="h-10 px-3 text-sm font-semibold text-welcome-foreground hover:bg-welcome-surface hover:text-welcome-foreground">
          {loginLabel}
        </Button>
      </header>

      <main className="mx-auto max-w-5xl px-5 pb-12 pt-10 sm:px-8 sm:pt-14">
        <section className="max-w-3xl text-start">
          <h1 className="text-4xl font-bold leading-[1.55] text-welcome-foreground sm:text-5xl sm:leading-[1.5]">
            <span className="block">أدر بقالتك بذكاء</span>{" "}
            <span className="block">وسجّل كل عملياتك</span>{" "}
            <span className="block">اليومية بصوتك</span>
          </h1>
          <p className="mt-5 max-w-xl text-base font-normal leading-8 text-welcome-muted sm:text-lg sm:leading-9">
            بُقشي منصة ذكية تجمع مبيعاتك وديون زبائنك ومخزونك في مكان واحد وتسهّل عليك إدارة بقالتك بمساعدة الذكاء الاصطناعي
          </p>
          <div className="mt-7 flex w-full max-w-[19rem] flex-col gap-3">
            <Button size="lg" onClick={onLogin} className="h-14 w-full rounded-lg bg-welcome-action text-lg font-bold text-welcome-action-foreground shadow-none hover:bg-welcome-action/90">
              {loginLabel === "تسجيل الدخول" ? "ابدأ الآن" : loginLabel}
              <ArrowLeft aria-hidden className="size-5" />
            </Button>
            <Button
              variant="outline"
              size="lg"
              aria-expanded={guideOpen}
              aria-controls="welcome-usage-guide"
              onClick={() => setGuideOpen((open) => !open)}
              className="h-14 w-full justify-between rounded-lg border-welcome-border bg-transparent px-5 text-base font-semibold text-welcome-foreground shadow-none hover:bg-welcome-surface hover:text-welcome-foreground"
            >
              <span>كيف تستخدم بُقشي؟</span>
              <ChevronDown aria-hidden className={cn("size-5 transition-transform motion-reduce:transition-none", guideOpen && "rotate-180")} />
            </Button>
          </div>
        </section>

        <section id="welcome-usage-guide" aria-label="طريقة استخدام بُقشي" hidden={!guideOpen} className="mt-6 max-w-xl">
          {guideOpen && <UsageGuide />}
        </section>

        <section aria-label="مميزات بُقشي" className="mt-10 grid gap-3 sm:mt-12 sm:grid-cols-3 sm:gap-5">
          <h2 className="mx-auto mb-5 max-w-3xl text-center text-4xl font-bold leading-[1.55] text-welcome-foreground sm:col-span-3 sm:text-5xl sm:leading-[1.5]">
            كل ما تحتاجه لإدارة بقالتك بسهولة في مكان واحد
          </h2>
          {features.map(({ icon: Icon, title, text }) => (
            <article key={title} className="rounded-lg border border-welcome-border bg-welcome-surface p-5 sm:p-6">
              <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-4 sm:grid-cols-1">
                <span className="flex size-10 items-center justify-center rounded-lg bg-welcome-action/15 text-welcome-action">
                  <Icon aria-hidden className="size-6" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-welcome-foreground">{title}</h3>
                  <p className="mt-2 text-sm leading-7 text-welcome-muted">{text}</p>
                </div>
              </div>
            </article>
          ))}
        </section>

      </main>
    </div>
  );
}
