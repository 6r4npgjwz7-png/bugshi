import { toast } from "sonner";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { useStore, setState } from "@/lib/store";
import { demoState, emptyShop } from "@/lib/ledger";

export function SettingsSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const s = useStore();
  const m = s.merchant;
  if (!m) return null;
  const done = (msg: string) => { toast.success(msg); onOpenChange(false); };
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" dir="rtl" className="mx-auto max-w-md rounded-t-3xl">
        <SheetHeader><SheetTitle className="text-start">الإعدادات</SheetTitle></SheetHeader>
        <div className="space-y-3 px-4 pb-6">
          <div className="rounded-2xl bg-muted p-3 text-sm"><p className="font-semibold">{m.shop}</p><p className="text-muted-foreground">{m.name} · {m.phone}</p></div>
          <Button className="h-12 w-full bg-brand text-brand-foreground hover:bg-brand/90" onClick={() => { if (confirm("سيتم استبدال بيانات المتجر الحالية ببضاعة تجريبية. متابعة؟")) { setState(demoState(m)); done("تم تحميل البضاعة التجريبية"); } }}>التبديل إلى المتجر التجريبي</Button>
          <Button variant="outline" className="h-12 w-full" onClick={() => { if (confirm("سيتم مسح كل الأصناف والزبائن والديون. متابعة؟")) { setState(emptyShop(m)); done("أصبح المتجر فارغاً"); } }}>التبديل إلى متجر فارغ</Button>
          <Button variant="ghost" className="h-12 w-full text-destructive hover:text-destructive" onClick={() => { if (confirm("سيتم حذف كل البيانات والعودة لشاشة البداية. متابعة؟")) { setState(emptyShop(null)); onOpenChange(false); } }}>إعادة ضبط التطبيق بالكامل</Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
