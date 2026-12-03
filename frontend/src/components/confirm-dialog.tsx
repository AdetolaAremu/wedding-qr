"use client";

import { useEffect } from "react";

export function ConfirmDialog({ open, title, description, confirmLabel, busy = false, tone = "primary", onCancel, onConfirm }: { open: boolean; title: string; description: string; confirmLabel: string; busy?: boolean; tone?: "primary" | "danger"; onCancel: () => void; onConfirm: () => void }) {
  useEffect(() => {
    if (!open) return;
    function close(event: KeyboardEvent) { if (event.key === "Escape" && !busy) onCancel(); }
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [busy, onCancel, open]);

  if (!open) return null;

  return <div aria-modal="true" className="fixed inset-0 z-[100] grid place-items-center bg-ink/65 p-5 backdrop-blur-sm" onMouseDown={() => { if (!busy) onCancel(); }} role="dialog">
    <section className="w-full max-w-md rounded-3xl border border-white/70 bg-ivory p-6 shadow-2xl sm:p-7" onMouseDown={(event) => event.stopPropagation()}>
      <div className={`grid size-11 place-items-center rounded-full text-xl ${tone === "danger" ? "bg-wine/10 text-wine" : "bg-sage/10 text-sage"}`}>{tone === "danger" ? "!" : "✓"}</div>
      <h2 className="mt-5 font-serif text-3xl text-ink">{title}</h2>
      <p className="mt-3 text-sm leading-6 text-ink/60">{description}</p>
      <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <button className="rounded-xl border border-ink/15 px-5 py-3 font-semibold text-ink/65 disabled:opacity-50" disabled={busy} onClick={onCancel} type="button">Go back</button>
        <button className={`rounded-xl px-5 py-3 font-semibold text-white disabled:opacity-50 ${tone === "danger" ? "bg-wine" : "bg-sage"}`} disabled={busy} onClick={onConfirm} type="button">{busy ? "Please wait…" : confirmLabel}</button>
      </div>
    </section>
  </div>;
}
