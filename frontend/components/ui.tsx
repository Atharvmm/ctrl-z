import { cn } from "@/lib/cn";
import { statusLabel } from "@/lib/format";

export function PageTitle({ kicker, title, lede }: { kicker?: string; title: string; lede?: string }) {
  return (
    <div className="mb-8 max-w-2xl">
      {kicker ? <p className="mb-2 text-xs uppercase tracking-[0.18em] text-muted">{kicker}</p> : null}
      <h1 className="font-serif text-4xl leading-tight text-ink md:text-5xl">{title}</h1>
      {lede ? <p className="mt-3 text-lg leading-relaxed text-muted">{lede}</p> : null}
    </div>
  );
}

export function Panel({ className, children }: { className?: string; children: React.ReactNode }) {
  return <section className={cn("rounded-2xl border border-line bg-sheet p-5 shadow-card", className)}>{children}</section>;
}

export function Button({
  children,
  variant = "dark",
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "dark" | "lime" | "ghost" }) {
  const styles = {
    dark: "bg-ink text-paper hover:bg-black",
    lime: "bg-lime text-ink hover:brightness-105",
    ghost: "border border-line bg-transparent text-ink hover:bg-paper",
  };
  return (
    <button
      type="button"
      className={cn("rounded-full px-4 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50", styles[variant], className)}
      {...props}
    >
      {children}
    </button>
  );
}

export function Pill({ status }: { status: string }) {
  const tone =
    status === "refunded" || status === "settled"
      ? "bg-moss text-paper"
      : status === "funded" || status === "active" || status === "accepted" || status === "listed" || status === "live"
        ? "bg-lime text-ink"
        : status === "disputed"
          ? "bg-clay text-white"
          : "bg-paper text-muted";
  return <span className={cn("rounded-full px-2.5 py-1 text-xs font-medium", tone)}>{statusLabel(status)}</span>;
}

export function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Panel>
      <p className="text-xs uppercase tracking-[0.16em] text-muted">{label}</p>
      <p className="num mt-3 font-serif text-4xl">{value}</p>
      {hint ? <p className="mt-2 text-sm text-muted">{hint}</p> : null}
    </Panel>
  );
}

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="mb-1.5 block text-muted">{label}</span>
      {children}
    </label>
  );
}

export const inputClass =
  "w-full rounded-xl border border-line bg-paper px-3 py-2 text-ink outline-none focus:border-ink";

export function Notice({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "bad" }) {
  return (
    <p className={cn("rounded-xl px-3 py-2 text-sm", tone === "bad" ? "bg-[#f8e7e1] text-clay" : "bg-paper text-ink")}>
      {children}
    </p>
  );
}
