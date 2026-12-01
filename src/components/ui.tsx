"use client";

import { AlertTriangle, CheckCircle2, Download, Info, Loader2, Moon, Sun, X, XCircle } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type ButtonHTMLAttributes, type CSSProperties, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { createPortal } from "react-dom";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");
export { cx };

type Variant = "primary" | "secondary" | "danger" | "ghost" | "success" | "warning";
const VARIANTS: Record<Variant, string> = {
  primary:
    "btn-shine text-white bg-[linear-gradient(135deg,var(--accent),color-mix(in_srgb,var(--accent)_60%,#22d3ee))] shadow-[inset_0_1px_0_rgb(255_255_255/0.25),0_8px_24px_-10px_var(--accent)] hover:shadow-[inset_0_1px_0_rgb(255_255_255/0.3),0_12px_32px_-10px_var(--accent)] hover:brightness-110",
  secondary: "bg-white/[0.05] text-slate-100 border border-white/10 hover:bg-white/[0.09] hover:border-white/20 shadow-[inset_0_1px_0_rgb(255_255_255/0.05)]",
  danger: "btn-shine bg-gradient-to-br from-rose-600 to-rose-700 text-white shadow-[0_8px_24px_-12px_rgb(244_63_94)] hover:brightness-110",
  ghost: "text-slate-300 hover:bg-white/[0.07] hover:text-white",
  success: "btn-shine bg-gradient-to-br from-emerald-500 to-emerald-700 text-white shadow-[0_8px_24px_-12px_rgb(16_185_129)] hover:brightness-110",
  warning: "btn-shine bg-gradient-to-br from-amber-500 to-amber-700 text-white shadow-[0_8px_24px_-12px_rgb(245_158_11)] hover:brightness-110",
};

export function Button({
  variant = "primary",
  size = "md",
  loading,
  className,
  children,
  disabled,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md" | "lg"; loading?: boolean }) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={cx(
        "inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-all duration-200 select-none active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/60",
        size === "sm" && "h-8 rounded-lg px-3 text-sm",
        size === "md" && "h-10 px-4 text-sm",
        size === "lg" && "h-14 px-6 text-lg",
        VARIANTS[variant],
        className,
      )}
    >
      {loading && <Loader2 className="size-4 animate-spin" />}
      {children}
    </button>
  );
}

export function Card({ className, children, title, actions, style }: { className?: string; children: ReactNode; title?: ReactNode; actions?: ReactNode; style?: CSSProperties }) {
  return (
    <section className={cx("glass enter p-4 sm:p-5 hover:border-white/[0.13]", className)} style={style}>
      {(title || actions) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          {title && <h2 className="text-[15px] font-semibold tracking-tight text-white">{title}</h2>}
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function Field({ label, hint, children, className }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cx("flex flex-col gap-1.5 text-sm", className)}>
      <span className="text-xs font-medium uppercase tracking-wider text-slate-400">{label}</span>
      {children}
      {hint && <span className="text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

const inputCls =
  "w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-base md:text-sm text-slate-100 placeholder:text-slate-500 shadow-[inset_0_1px_2px_rgb(0_0_0/0.4)] transition focus:border-[var(--accent)] focus:outline-none focus:ring-4 focus:ring-[color-mix(in_srgb,var(--accent)_25%,transparent)] disabled:opacity-50";

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cx(inputCls, props.className)} />;
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={cx(inputCls, props.className)} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cx(inputCls, "cursor-pointer", props.className)} />;
}

export function Badge({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <span className={cx("inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ring-white/10", className ?? "bg-white/[0.07] text-slate-200")}>
      {children}
    </span>
  );
}

export function LiveDot({ className }: { className?: string }) {
  return <span className={cx("live-dot", className ?? "text-emerald-400")} />;
}

export function LiveBadge({ label = "LIVE", className }: { label?: string; className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-1.5 rounded-full bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-widest text-rose-300 ring-1 ring-inset ring-rose-400/40 shadow-[0_0_18px_-4px_rgb(244_63_94/0.7)]", className)}>
      <LiveDot className="text-rose-400" /> {label}
    </span>
  );
}

export function Segmented<T extends string>({ options, value, onChange, size = "md", tone }: { options: { value: T; label: ReactNode }[]; value: T; onChange: (v: T) => void; size?: "sm" | "md"; tone?: (v: T) => string | undefined }) {
  return (
    <div className="inline-flex flex-wrap gap-1 rounded-xl border border-white/10 bg-black/30 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={cx(
            "rounded-lg font-medium transition-all duration-200 active:scale-[0.97]",
            size === "sm" ? "px-2.5 py-1 text-xs" : "px-3 py-1.5 text-sm",
            value === o.value
              ? cx("text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.15),0_4px_16px_-6px_var(--accent)]", tone?.(o.value) ?? "bg-[var(--accent)]")
              : "text-slate-400 hover:bg-white/[0.06] hover:text-slate-200",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide, dismissable, sheet }: { open: boolean; onClose?: () => void; title: ReactNode; children: ReactNode; wide?: boolean; dismissable?: boolean; sheet?: boolean }) {
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  const closable = !!onClose;
  useEffect(() => {
    if (!open || !closable) return;
    const key = Math.random().toString(36).slice(2);
    history.pushState({ ...history.state, ssModal: key }, "");
    let popped = false;
    const onPop = () => {
      popped = true;
      closeRef.current?.();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeRef.current?.();
    window.addEventListener("popstate", onPop);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("keydown", onKey);
      if (!popped && history.state?.ssModal === key) history.back();
    };
  }, [open, closable]);
  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div
      className={cx("fixed inset-0 z-50 flex justify-center", sheet ? "items-end" : "items-stretch", " bg-black/60 backdrop-blur-sm [animation:enter_.2s_ease_both] sm:items-center sm:p-3")}
      role="dialog"
      aria-modal="true"
      onClick={dismissable ? (e) => e.target === e.currentTarget && onClose?.() : undefined}
    >
      <div
        style={{ background: "var(--color-panel)" }}
        className={cx("glass enter flex w-full flex-col overflow-hidden border-white/15", sheet ? "max-h-[85dvh] rounded-t-3xl" : "h-[100dvh] rounded-none", "shadow-[0_40px_120px_-30px_var(--accent)] sm:h-auto sm:max-h-[92vh] sm:rounded-2xl", wide ? "sm:max-w-4xl" : "sm:max-w-lg")}
      >
        {sheet && <div className="mx-auto mt-2 h-1.5 w-10 shrink-0 rounded-full bg-white/20 sm:hidden" />}
        <div className={cx("flex shrink-0 items-center justify-between gap-3 border-b border-white/10 px-5 pb-3", sheet ? "pt-3" : "pt-[max(1rem,env(safe-area-inset-top))]")}>
          <h3 className="min-w-0 text-lg font-semibold tracking-tight">{title}</h3>
          {onClose && (
            <button onClick={onClose} className="-mr-1 flex shrink-0 items-center gap-1 rounded-xl px-2 py-1.5 text-sm text-slate-300 transition hover:bg-white/10 hover:text-white" aria-label="Închide">
              <X className="size-5" /> <span className="sm:hidden">Închide</span>
            </button>
          )}
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

const NOTICE = {
  info: { cls: "border-sky-400/25 bg-sky-500/10 text-sky-100", Icon: Info },
  error: { cls: "border-rose-400/30 bg-rose-500/10 text-rose-100", Icon: XCircle },
  success: { cls: "border-emerald-400/30 bg-emerald-500/10 text-emerald-100", Icon: CheckCircle2 },
  warning: { cls: "border-amber-400/30 bg-amber-500/10 text-amber-100", Icon: AlertTriangle },
};

export function Notice({ kind = "info", children }: { kind?: "info" | "error" | "success" | "warning"; children: ReactNode }) {
  return <div className={cx("enter rounded-xl border px-3 py-2 text-sm backdrop-blur", NOTICE[kind].cls)}>{children}</div>;
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: string; icon?: ReactNode }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="flex gap-1 overflow-x-auto rounded-2xl border border-white/[0.08] bg-white/[0.03] p-1 backdrop-blur-xl">
      {tabs.map((t) => (
        <button
          key={t.id}
          onClick={() => onChange(t.id)}
          className={cx(
            "flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-all duration-200 active:scale-[0.98]",
            value === t.id
              ? "bg-white/[0.09] text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.12),0_0_0_1px_color-mix(in_srgb,var(--accent)_45%,transparent),0_6px_24px_-10px_var(--accent)]"
              : "text-slate-400 hover:bg-white/[0.05] hover:text-slate-200",
          )}
        >
          <span className={value === t.id ? "text-[var(--accent)] [filter:brightness(1.4)]" : undefined}>{t.icon}</span>
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function Spinner({ label = "Se încarcă…" }: { label?: string }) {
  return (
    <div className="flex flex-1 items-center justify-center gap-3 p-10 text-slate-400">
      <span className="relative flex size-6 items-center justify-center">
        <span className="absolute inset-0 animate-ping rounded-full bg-[var(--accent)]/30" />
        <Loader2 className="size-5 animate-spin text-[var(--accent)] [filter:brightness(1.5)]" />
      </span>
      {label}
    </div>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" className={cx("group flex shrink-0 items-center gap-2.5", className)}>
      <span className="relative flex size-8 items-center justify-center rounded-lg bg-[linear-gradient(135deg,#7c3aed,#22d3ee)] shadow-[0_0_20px_-4px_#7c3aed] transition group-hover:shadow-[0_0_28px_-2px_#7c3aed]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icons/icon.svg" alt="" className="size-6 rounded" />
      </span>
      <span className="font-semibold tracking-tight text-white">ScoreStage</span>
    </Link>
  );
}

export function TopBar({ crumb, children }: { crumb?: ReactNode; children?: ReactNode }) {
  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-ink/70 backdrop-blur-xl supports-[backdrop-filter]:bg-ink/55">
      <div className="mx-auto flex min-h-14 w-full max-w-7xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2 sm:px-6 lg:px-8">
        <Logo />
        {crumb && (
          <>
            <span className="text-slate-600">/</span>
            <span className="text-sm font-medium text-slate-300">{crumb}</span>
          </>
        )}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {children}
          <InstallButton />
          <ThemeToggle />
        </div>
      </div>
      <div className="h-px w-full bg-[linear-gradient(90deg,transparent,color-mix(in_srgb,var(--accent)_70%,transparent),transparent)] opacity-60" />
    </header>
  );
}

/* Instalare PWA: evenimentul `beforeinstallprompt` e reținut de scriptul din layout. */
type InstallPrompt = Event & { prompt: () => Promise<void> };
declare global {
  interface Window {
    __ssInstall?: InstallPrompt | null;
  }
}

const installState = (): "none" | "prompt" | "ios" => {
  const nav = navigator as Navigator & { standalone?: boolean };
  if (nav.standalone || matchMedia("(display-mode: standalone)").matches) return "none";
  if (window.__ssInstall) return "prompt";
  return /iphone|ipad|ipod/i.test(nav.userAgent) || (/Macintosh/.test(nav.userAgent) && nav.maxTouchPoints > 1) ? "ios" : "none";
};

export function InstallButton() {
  const state = useSyncExternalStore(
    (l) => {
      window.addEventListener("ss-install", l);
      window.addEventListener("appinstalled", l);
      return () => {
        window.removeEventListener("ss-install", l);
        window.removeEventListener("appinstalled", l);
      };
    },
    installState,
    () => "none" as const,
  );
  if (state === "none") return null;
  const install = async () => {
    if (state === "ios") return toast.info("Apasă Partajează (pătratul cu săgeată), apoi „Adaugă pe ecranul principal”.");
    const e = window.__ssInstall;
    window.__ssInstall = null;
    await e?.prompt();
    window.dispatchEvent(new Event("ss-install"));
  };
  return (
    <Button variant="ghost" size="sm" onClick={install} title="Instalează aplicația pe ecranul principal" aria-label="Instalează aplicația">
      <Download className="size-4" /> <span className="hidden sm:inline">Instalează</span>
    </Button>
  );
}

/* Theme */
type Theme = "dark" | "light";
const themeListeners = new Set<() => void>();
const readTheme = (): Theme => (document.documentElement.dataset.theme === "light" ? "light" : "dark");

function setTheme(t: Theme) {
  document.documentElement.dataset.theme = t;
  try {
    localStorage.setItem("ss_theme", t);
  } catch {}
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", t === "light" ? "#f4f5fb" : "#06070d");
  themeListeners.forEach((l) => l());
}

export function ThemeToggle({ className }: { className?: string }) {
  const theme = useSyncExternalStore(
    (l) => {
      themeListeners.add(l);
      return () => themeListeners.delete(l);
    },
    readTheme,
    () => "dark" as Theme,
  );
  const light = theme === "light";
  const label = light ? "Temă întunecată" : "Temă deschisă";
  return (
    <button
      type="button"
      onClick={() => setTheme(light ? "dark" : "light")}
      aria-label={label}
      title={label}
      className={cx("grid size-9 shrink-0 place-items-center overflow-hidden rounded-xl border border-white/10 bg-white/[0.05] transition hover:border-white/20 hover:bg-white/[0.1] active:scale-95", className)}
    >
      <Sun className={cx("size-[18px] text-amber-300 [grid-area:1/1] transition-all duration-300", light ? "rotate-90 scale-0 opacity-0" : "rotate-0 scale-100 opacity-100")} />
      <Moon className={cx("size-[18px] text-violet-400 [grid-area:1/1] transition-all duration-300", light ? "rotate-0 scale-100 opacity-100" : "-rotate-90 scale-0 opacity-0")} />
    </button>
  );
}

/* Toasts */
type ToastKind = "success" | "error" | "info";
type ToastItem = { id: number; kind: ToastKind; text: string };
let toasts: ToastItem[] = [];
let seq = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const dismiss = (id: number) => {
  toasts = toasts.filter((t) => t.id !== id);
  emit();
};
const push = (kind: ToastKind, text: string) => {
  const id = ++seq;
  toasts = [...toasts.slice(-3), { id, kind, text }];
  emit();
  setTimeout(() => dismiss(id), kind === "error" ? 6500 : 3200);
};
export const toast = {
  success: (t: string) => push("success", t),
  error: (t: string) => push("error", t),
  info: (t: string) => push("info", t),
};
const EMPTY: ToastItem[] = [];

export function Toaster() {
  const list = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => toasts,
    () => EMPTY,
  );
  const style = {
    success: { Icon: CheckCircle2, cls: "text-emerald-300", bar: "bg-emerald-400" },
    error: { Icon: XCircle, cls: "text-rose-300", bar: "bg-rose-400" },
    info: { Icon: Info, cls: "text-sky-300", bar: "bg-sky-400" },
  };
  return (
    <div className="pointer-events-none fixed right-3 top-3 z-[100] flex w-[min(92vw,380px)] flex-col gap-2 sm:right-5 sm:top-5" aria-live="polite">
      {list.map((t) => {
        const s = style[t.kind];
        return (
          <div key={t.id} className="toast-in pointer-events-auto relative flex items-start gap-3 overflow-hidden rounded-xl border border-white/10 bg-panel/90 p-3 pl-4 text-sm text-slate-100 shadow-[0_20px_50px_-20px_rgb(0_0_0/0.9)] backdrop-blur-xl">
            <span className={cx("absolute inset-y-0 left-0 w-1", s.bar)} />
            <s.Icon className={cx("mt-0.5 size-4 shrink-0", s.cls)} />
            <span className="flex-1">{t.text}</span>
            <button onClick={() => dismiss(t.id)} className="text-slate-500 hover:text-white" aria-label="Închide">
              <X className="size-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

/* Dialogs */
type DialogTone = "danger" | "warning" | "info";
type DialogChoice = { value: string; label: string; variant?: Variant };
type DialogOptions = { title: string; message?: ReactNode; tone?: DialogTone; choices: DialogChoice[]; typeToConfirm?: string };
type DialogItem = DialogOptions & { id: number; resolve: (v: string | null) => void };
let dialog: DialogItem | null = null;
const dialogListeners = new Set<() => void>();
const emitDialog = () => dialogListeners.forEach((l) => l());

export function ask(opts: DialogOptions): Promise<string | null> {
  dialog?.resolve(null);
  return new Promise((resolve) => {
    dialog = { ...opts, id: ++seq, resolve };
    emitDialog();
  });
}

function closeDialog(d: DialogItem, v: string | null) {
  if (dialog?.id === d.id) {
    dialog = null;
    emitDialog();
  }
  d.resolve(v);
}

export async function confirmDialog(message: ReactNode, opts: { title?: string; confirmLabel?: string; danger?: boolean; typeToConfirm?: string } = {}) {
  const r = await ask({
    title: opts.title ?? "Confirmare",
    message,
    tone: opts.danger ? "danger" : "warning",
    typeToConfirm: opts.typeToConfirm,
    choices: [
      { value: "cancel", label: "Anulează", variant: "ghost" },
      { value: "ok", label: opts.confirmLabel ?? "Confirmă", variant: opts.danger ? "danger" : "primary" },
    ],
  });
  return r === "ok";
}

const TONE = {
  danger: { Icon: AlertTriangle, ring: "bg-rose-500/15 text-rose-300 ring-rose-400/40 shadow-[0_0_30px_-6px_rgb(244_63_94)]" },
  warning: { Icon: AlertTriangle, ring: "bg-amber-500/15 text-amber-300 ring-amber-400/40 shadow-[0_0_30px_-6px_rgb(245_158_11)]" },
  info: { Icon: Info, ring: "bg-violet-500/15 text-violet-300 ring-violet-400/40 shadow-[0_0_30px_-6px_#7c3aed]" },
};

function DialogView({ d }: { d: DialogItem }) {
  const [typed, setTyped] = useState("");
  const close = (v: string | null) => closeDialog(d, v);
  const blocked = (c: DialogChoice) => !!d.typeToConfirm && c.value !== "cancel" && c.variant !== "ghost" && typed.trim() !== d.typeToConfirm;
  const { Icon, ring } = TONE[d.tone ?? "warning"];
  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm [animation:enter_.18s_ease_both]"
      role="alertdialog"
      aria-modal="true"
      onMouseDown={(e) => e.target === e.currentTarget && close(null)}
      onKeyDown={(e) => e.key === "Escape" && close(null)}
    >
      <div className="glass enter w-full max-w-md border-white/15 bg-panel/95 p-6 shadow-[0_40px_120px_-30px_var(--accent)]">
        <div className="flex gap-4">
          <span className={cx("flex size-11 shrink-0 items-center justify-center rounded-2xl ring-1", ring)}>
            <Icon className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="text-lg font-semibold tracking-tight text-white">{d.title}</h3>
            {d.message && <div className="mt-1.5 text-sm leading-relaxed text-slate-300">{d.message}</div>}
          </div>
        </div>
        {d.typeToConfirm && (
          <div className="mt-4">
            <div className="mb-1.5 text-xs text-slate-400">Scrie <b className="font-mono text-slate-200">{d.typeToConfirm}</b> pentru confirmare:</div>
            <Input autoFocus value={typed} onChange={(e) => setTyped(e.target.value)} />
          </div>
        )}
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          {d.choices.map((c, i) => (
            <Button key={c.value} variant={c.variant ?? "secondary"} disabled={blocked(c)} autoFocus={!d.typeToConfirm && i === d.choices.length - 1} onClick={() => close(c.value === "cancel" ? null : c.value)}>
              {c.label}
            </Button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function Dialogs() {
  const d = useSyncExternalStore(
    (cb) => {
      dialogListeners.add(cb);
      return () => dialogListeners.delete(cb);
    },
    () => dialog,
    () => null,
  );
  return d ? <DialogView key={d.id} d={d} /> : null;
}
