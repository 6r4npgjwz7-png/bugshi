import logo from "@/assets/buqshi_mark.png.asset.json";

/** White launch screen with the animated logo; fades itself out. */
export function Splash() {
  return (
    <div aria-hidden className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-white" style={{ animation: "splash-out 0.35s ease-in 2.8s forwards" }}>
      <img src={logo.url} alt="" className="size-36 object-contain" style={{ animation: "splash-pop 0.9s cubic-bezier(.2,.8,.2,1) both" }} />
      <p className="mt-1 text-base text-muted-foreground" style={{ animation: "splash-rise 0.5s ease-out 0.75s both" }}><span className="font-bold text-primary">بُقشي</span> · إدارة ذكية لبقالتك</p>
    </div>
  );
}
