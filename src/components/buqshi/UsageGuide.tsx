import { Check, Mic } from "lucide-react";

const steps = [
  {
    title: "عرّفنا على بقالتك",
    text: "اكتب اسمك ورقمك واسم البقالة، واختر منطقتك وعملتك.",
  },
  {
    title: "أضف بضاعتك",
    text: "من «المنتجات» أضف كل صنف باسمه وسعره والكمية الموجودة عندك، مثل «رز الفايق ١٠ كيلو».",
  },
  {
    title: "سجّل البيع وراجعه",
    text: "اضغط زر المايك وقل ما بعته، أو اكتبه. راجع الأصناف والسعر والمبلغ المدفوع ثم أكّد العملية.",
  },
  {
    title: "تابع حساباتك",
    text: "من «الديون» اعرف رصيد كل زبون وسجّل سداده، ومن «التقارير» شاهد حصيلة يومك وشاركها.",
  },
];

export function UsageGuide({ id }: { id?: string }) {
  return (
    <div id={id} className="space-y-3">
      <ol className="space-y-2.5">
        {steps.map((step, index) => (
          <li key={step.title} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-2xl border bg-card p-3.5">
            <span className="flex size-7 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
              {(index + 1).toLocaleString("ar-EG")}
            </span>
            <div>
              <h3 className="text-sm font-bold text-foreground">{step.title}</h3>
              <p className="mt-1 text-xs leading-6 text-muted-foreground">{step.text}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="rounded-2xl bg-accent p-3.5 text-accent-foreground">
        <p className="flex items-center gap-2 text-sm font-bold"><Mic className="size-4" /> مثال للتسجيل الصوتي</p>
        <p className="mt-1.5 text-sm leading-6">«سجّل على أبو صقر رز الفايق ١٠ كيلو، دفع ١٠ آلاف والباقي دين»</p>
        <p className="mt-2 flex items-start gap-1.5 text-xs leading-5"><Check className="mt-0.5 size-3.5 shrink-0" /> لا تُحفظ العملية حتى تراجعها وتضغط «تأكيد».</p>
      </div>
    </div>
  );
}
