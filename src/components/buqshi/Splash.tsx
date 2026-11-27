import logo from "@/assets/buqshi_mark.png.asset.json";

/** White launch screen with the animated logo; fades itself out. */
export function Splash() {
  return (
    <div aria-hidden className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-white" style={{ animation: "splash-out 0.35s ease-in 1.5s forwards" }}>
      <img src={logo.url} alt="" className="size-36 object-contain" style={{ animation: "splash-pop 0.9s cubic-bezier(.2,.8,.2,1) both" }} />
      <p className="mt-4 text-3xl font-bold text-primary" style={{ animation: "splash-rise 0.5s ease-out 0.55s both" }}>بُقشي</p>
      <p className="mt-1 text-sm text-muted-foreground" style={{ animation: "splash-rise 0.5s ease-out 0.75s both" }}>دفترك الذكي للبقالة</p>
    </div>
  );
}
