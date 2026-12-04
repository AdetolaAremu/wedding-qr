"use client";

import { useEffect } from "react";

export function SuccessDialog({ open, title, description, primaryLabel, onClose, onPrimary }: { open: boolean; title: string; description: string; primaryLabel: string; onClose: () => void; onPrimary: () => void }) {
  useEffect(() => {
    if (!open) return;
    function close(event: KeyboardEvent) { if (event.key === "Escape") onClose(); }
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [onClose, open]);

  if (!open) return null;

  return <div aria-modal="true" className="fixed inset-0 z-[100] grid place-items-center bg-ink/65 p-5 backdrop-blur-sm" onMouseDown={onClose} role="dialog">
    <section className="w-full max-w-md rounded-3xl border border-white/70 bg-ivory p-6 text-center shadow-2xl sm:p-8" onMouseDown={(event) => event.stopPropagation()}>
      <div className="mx-auto grid size-16 place-items-center rounded-full bg-sage text-3xl font-bold text-white shadow-lg shadow-sage/20">✓</div>
      <h2 className="mt-5 font-serif text-3xl text-ink">{title}</h2>
      <p className="mt-3 text-sm leading-6 text-ink/60">{description}</p>
      <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-center">
        <button className="rounded-xl border border-ink/15 px-5 py-3 font-semibold text-ink/65" onClick={onClose} type="button">Stay here</button>
        <button className="rounded-xl bg-sage px-5 py-3 font-semibold text-white" onClick={onPrimary} type="button">{primaryLabel}</button>
      </div>
    </section>
  </div>;
}
