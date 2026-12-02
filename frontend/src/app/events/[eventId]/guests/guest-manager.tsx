"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError, saveInvitee, setInviteeStatus } from "@/lib/browser-api";
import type { Invitee } from "@/types/invitees";

export function GuestManager({
  eventId,
  invitees,
  initialQuery,
  initialStatus,
}: {
  eventId: number;
  invitees: Invitee[];
  initialQuery: string;
  initialStatus: string;
}) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingId, setPendingId] = useState<number | null>(null);
  const [editing, setEditing] = useState<Invitee | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setError(null);
    const form = event.currentTarget;
    const data = new FormData(form);

    try {
      await saveInvitee(eventId, {
        full_name: String(data.get("full_name") ?? ""),
        phone: String(data.get("phone") ?? ""),
        category: String(data.get("category") ?? ""),
        table_number: String(data.get("table_number") ?? ""),
      }, editing?.id);
      form.reset();
      setEditing(null);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof ApiError ? Object.values(caught.errors)[0]?.[0] ?? caught.message : "Unable to save guest.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function toggleStatus(invitee: Invitee) {
    setPendingId(invitee.id);
    setError(null);
    try {
      await setInviteeStatus(eventId, invitee.id, invitee.status === "active" ? "cancelled" : "active");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Unable to update guest.");
    } finally {
      setPendingId(null);
    }
  }

  function filter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const params = new URLSearchParams();
    const query = String(data.get("q") ?? "");
    const status = String(data.get("status") ?? "");
    if (query) params.set("q", query);
    if (status) params.set("status", status);
    router.push(`/events/${eventId}/guests${params.size ? `?${params.toString()}` : ""}`);
  }

  const inputClass = "h-11 rounded-xl border border-ink/15 bg-white px-3 text-sm outline-none focus:border-wine focus:ring-4 focus:ring-wine/10";

  return (
    <div className="grid gap-8 lg:grid-cols-[0.75fr_1.25fr]">
      <form className="flex h-fit flex-col gap-4 rounded-2xl border border-ink/10 bg-white/65 p-6" onSubmit={submit}>
        <div>
          <h2 className="font-serif text-2xl text-ink">{editing ? "Edit guest" : "Add guest"}</h2>
          <p className="mt-2 text-sm leading-6 text-ink/50">Name is required. Duplicate names and phone numbers are rejected.</p>
        </div>
        <input className={inputClass} name="full_name" defaultValue={editing?.full_name ?? ""} key={`name-${editing?.id ?? "new"}`} placeholder="Full name" required />
        <input className={inputClass} name="phone" defaultValue={editing?.phone ?? ""} key={`phone-${editing?.id ?? "new"}`} placeholder="Phone number" />
        <input className={inputClass} name="category" defaultValue={editing?.category ?? ""} key={`category-${editing?.id ?? "new"}`} placeholder="Category, e.g. Family" />
        <input className={inputClass} name="table_number" defaultValue={editing?.table_number ?? ""} key={`table-${editing?.id ?? "new"}`} placeholder="Table number" />
        {error ? <p className="text-sm text-wine">{error}</p> : null}
        <div className="flex gap-3">
          <button className="flex-1 rounded-xl bg-wine px-4 py-3 font-semibold text-white disabled:opacity-50" disabled={isSubmitting} type="submit">
            {isSubmitting ? "Saving…" : editing ? "Save changes" : "Add guest"}
          </button>
          {editing ? (
            <button className="rounded-xl border border-ink/15 px-4 py-3 font-semibold text-ink/60" onClick={() => setEditing(null)} type="button">Cancel</button>
          ) : null}
        </div>
      </form>

      <section className="flex min-w-0 flex-col gap-4">
        <form className="flex flex-wrap gap-3" onSubmit={filter}>
          <input className={`${inputClass} flex-1`} defaultValue={initialQuery} name="q" placeholder="Search guests" />
          <select className={inputClass} defaultValue={initialStatus} name="status">
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <button className="rounded-xl border border-ink/15 px-4 text-sm font-semibold text-ink" type="submit">Search</button>
        </form>

        {invitees.length ? invitees.map((invitee) => (
          <article className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-ink/10 bg-white/65 p-5" key={invitee.id}>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-ink">{invitee.full_name}</h3>
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${invitee.status === "active" ? "bg-sage/10 text-sage" : "bg-wine/10 text-wine"}`}>{invitee.status}</span>
              </div>
              <p className="mt-1 text-sm text-ink/50">
                {[invitee.phone, invitee.category, invitee.table_number ? `Table ${invitee.table_number}` : null].filter(Boolean).join(" · ") || "No additional details"}
              </p>
            </div>
            <div className="flex gap-2">
              <button className="rounded-lg border border-ink/15 px-3 py-2 text-sm font-semibold text-ink/60" onClick={() => setEditing(invitee)} type="button">Edit</button>
              <button className="rounded-lg border border-ink/15 px-3 py-2 text-sm font-semibold text-ink/60 disabled:opacity-50" disabled={pendingId === invitee.id} onClick={() => toggleStatus(invitee)} type="button">
                {pendingId === invitee.id ? "Updating…" : invitee.status === "active" ? "Cancel" : "Restore"}
              </button>
            </div>
          </article>
        )) : (
          <div className="rounded-2xl border border-dashed border-ink/20 p-8 text-center text-ink/50">No guests match this view.</div>
        )}
      </section>
    </div>
  );
}
