"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError, assignOfficer, setOfficerRevoked } from "@/lib/browser-api";
import type { OfficerAssignment } from "@/types/officers";

export function OfficerManager({
  eventId,
  officers,
}: {
  eventId: number;
  officers: OfficerAssignment[];
}) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingId, setPendingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setError(null);
    const form = event.currentTarget;
    const data = new FormData(form);

    try {
      await assignOfficer(eventId, {
        name: String(data.get("name") ?? ""),
        email: String(data.get("email") ?? ""),
        password: String(data.get("password") ?? ""),
        entrance: String(data.get("entrance") ?? ""),
      });
      form.reset();
      router.refresh();
    } catch (caught) {
      setError(caught instanceof ApiError ? Object.values(caught.errors)[0]?.[0] ?? caught.message : "Unable to assign officer.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function toggle(officer: OfficerAssignment) {
    setPendingId(officer.id);
    setError(null);
    try {
      await setOfficerRevoked(eventId, officer.id, officer.status === "active");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Unable to update access.");
    } finally {
      setPendingId(null);
    }
  }

  const inputClass = "h-11 rounded-xl border border-ink/15 bg-white px-3 text-sm outline-none focus:border-wine focus:ring-4 focus:ring-wine/10";

  return (
    <div className="grid gap-8 lg:grid-cols-[0.75fr_1.25fr]">
      <form className="flex h-fit flex-col gap-4 rounded-2xl border border-ink/10 bg-white/65 p-6" onSubmit={submit}>
        <div>
          <h2 className="font-serif text-2xl text-ink">Assign officer</h2>
          <p className="mt-2 text-sm leading-6 text-ink/50">For an existing account, only email is required. For a new account, include name and a temporary password.</p>
        </div>
        <input className={inputClass} name="name" placeholder="Full name (new account)" />
        <input className={inputClass} name="email" placeholder="Email address" required type="email" />
        <input className={inputClass} minLength={8} name="password" placeholder="Temporary password (new account)" type="password" />
        <input className={inputClass} name="entrance" placeholder="Entrance, e.g. Main gate" />
        {error ? <p className="text-sm text-wine">{error}</p> : null}
        <button className="rounded-xl bg-wine px-4 py-3 font-semibold text-white disabled:opacity-50" disabled={isSubmitting} type="submit">
          {isSubmitting ? "Assigning…" : "Assign officer"}
        </button>
      </form>

      <section className="flex flex-col gap-3">
        {officers.length ? officers.map((officer) => (
          <article className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-ink/10 bg-white/65 p-5" key={officer.id}>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-ink">{officer.name}</h3>
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${officer.status === "active" ? "bg-sage/10 text-sage" : "bg-wine/10 text-wine"}`}>{officer.status}</span>
              </div>
              <p className="mt-1 text-sm text-ink/50">{officer.email} · {officer.entrance ?? "All entrances"}</p>
            </div>
            <button className="rounded-lg border border-ink/15 px-3 py-2 text-sm font-semibold text-ink/60 disabled:opacity-50" disabled={pendingId === officer.id} onClick={() => toggle(officer)} type="button">
              {pendingId === officer.id ? "Updating…" : officer.status === "active" ? "Revoke" : "Restore"}
            </button>
          </article>
        )) : (
          <div className="rounded-2xl border border-dashed border-ink/20 p-8 text-center text-ink/50">No access officers assigned yet.</div>
        )}
      </section>
    </div>
  );
}
