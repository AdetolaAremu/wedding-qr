"use client";

import { FormEvent, useState } from "react";
import { ApiError, revokeAdministrator, saveAdministrator } from "@/lib/browser-api";
import type { Administrator } from "@/types/admins";
import type { EventRecord } from "@/types/events";
import { ConfirmDialog } from "@/components/confirm-dialog";

export function AdministratorManager({ administrators: initial, events, currentUserId }: { administrators: Administrator[]; events: EventRecord[]; currentUserId: number }) {
  const [administrators, setAdministrators] = useState(initial);
  const [editing, setEditing] = useState<Administrator | null>(null);
  const [accessType, setAccessType] = useState<"platform" | "events">("events");
  const [eventIds, setEventIds] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<Administrator | null>(null);

  function beginEdit(admin: Administrator) {
    setEditing(admin);
    setAccessType(admin.platform_role === "platform_administrator" ? "platform" : "events");
    setEventIds(new Set(admin.event_assignments.map((assignment) => Number(assignment.event_id))));
    setError(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function reset() { setEditing(null); setAccessType("events"); setEventIds(new Set()); setError(null); }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(null);
    const form = new FormData(event.currentTarget);
    try {
      const saved = await saveAdministrator({
        name: String(form.get("name") ?? ""), email: String(form.get("email") ?? ""),
        password: String(form.get("password") ?? "") || undefined, access_type: accessType,
        event_ids: Array.from(eventIds),
      }, editing?.id);
      setAdministrators((current) => [...current.filter((admin) => admin.id !== saved.id), saved].sort((a,b) => a.name.localeCompare(b.name)));
      event.currentTarget.reset(); reset();
    } catch (caught) { setError(caught instanceof ApiError ? Object.values(caught.errors)[0]?.[0] ?? caught.message : "Unable to save administrator."); }
    finally { setBusy(false); }
  }

  async function confirmRevoke() {
    if (!revokeTarget) return; setBusy(true); setError(null);
    try { await revokeAdministrator(revokeTarget.id); setAdministrators((current) => current.filter((admin) => admin.id !== revokeTarget.id)); setRevokeTarget(null); }
    catch (caught) { setError(caught instanceof ApiError ? caught.message : "Unable to revoke administrator."); }
    finally { setBusy(false); }
  }

  return <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-start">
    <form className="flex flex-col gap-4 rounded-2xl border border-ink/10 bg-white/70 p-6 lg:sticky lg:top-6" onSubmit={submit}>
      <div><h2 className="font-serif text-2xl">{editing ? "Edit administrator" : "New administrator"}</h2><p className="mt-1 text-sm text-ink/50">Passwords must contain at least eight characters.</p></div>
      <label className="text-sm font-semibold text-ink/60">Name<input className="mt-1 w-full rounded-xl border border-ink/15 bg-white px-3 py-2.5 text-ink" defaultValue={editing?.name ?? ""} key={`name-${editing?.id ?? "new"}`} name="name" required /></label>
      <label className="text-sm font-semibold text-ink/60">Email<input className="mt-1 w-full rounded-xl border border-ink/15 bg-white px-3 py-2.5 text-ink" defaultValue={editing?.email ?? ""} key={`email-${editing?.id ?? "new"}`} name="email" required type="email" /></label>
      <label className="text-sm font-semibold text-ink/60">Password<input className="mt-1 w-full rounded-xl border border-ink/15 bg-white px-3 py-2.5 text-ink" minLength={8} name="password" placeholder={editing ? "Leave blank to keep current password" : "Minimum 8 characters"} required={!editing} type="password" /></label>
      <fieldset className="rounded-xl border border-ink/10 p-4"><legend className="px-1 text-sm font-semibold text-ink/60">Access rights</legend><label className="flex gap-3 py-2"><input checked={accessType === "platform"} onChange={() => setAccessType("platform")} type="radio" /><span><strong className="block text-sm">Platform administrator</strong><span className="text-xs text-ink/45">Can manage all events and other administrators.</span></span></label><label className="flex gap-3 py-2"><input checked={accessType === "events"} onChange={() => setAccessType("events")} type="radio" /><span><strong className="block text-sm">Event administrator</strong><span className="text-xs text-ink/45">Can manage only the selected events.</span></span></label></fieldset>
      {accessType === "events" ? <fieldset className="max-h-56 overflow-y-auto rounded-xl border border-ink/10 p-4"><legend className="px-1 text-sm font-semibold text-ink/60">Allowed events</legend>{events.map((event) => <label className="flex items-center gap-3 border-b border-ink/10 py-2 last:border-0" key={event.id}><input checked={eventIds.has(event.id)} onChange={(change) => setEventIds((current) => { const next=new Set(current); if(change.target.checked)next.add(event.id);else next.delete(event.id);return next; })} type="checkbox" /><span className="text-sm">{event.name}</span></label>)}</fieldset> : null}
      {error ? <p className="rounded-lg bg-wine/10 p-3 text-sm text-wine">{error}</p> : null}
      <div className="flex gap-3"><button className="flex-1 rounded-xl bg-wine px-4 py-3 font-semibold text-white disabled:opacity-50" disabled={busy}>{busy ? "Saving…" : editing ? "Save access" : "Create administrator"}</button>{editing ? <button className="rounded-xl border border-ink/15 px-4 py-3 font-semibold" onClick={reset} type="button">Cancel</button> : null}</div>
    </form>
    <section className="flex flex-col gap-3"><h2 className="font-serif text-2xl">Current administrators</h2>{administrators.map((admin) => <article className="rounded-2xl border border-ink/10 bg-white/70 p-5" key={admin.id}><div className="flex flex-wrap items-start justify-between gap-4"><div><h3 className="font-semibold text-ink">{admin.name}{admin.id === currentUserId ? " (You)" : ""}</h3><p className="text-sm text-ink/45">{admin.email}</p><p className="mt-2 text-sm text-ink/65">{admin.platform_role === "platform_administrator" ? "All events and administrator management" : admin.event_assignments.map((assignment) => assignment.event_name).join(", ")}</p></div><div className="flex gap-2"><button className="rounded-lg border border-ink/15 px-3 py-2 text-sm font-semibold" onClick={() => beginEdit(admin)} type="button">Edit rights</button>{admin.id !== currentUserId ? <button className="rounded-lg border border-wine/20 px-3 py-2 text-sm font-semibold text-wine" onClick={() => setRevokeTarget(admin)} type="button">Revoke</button> : null}</div></div></article>)}{!administrators.length ? <p className="rounded-2xl border border-dashed border-ink/20 p-8 text-center text-ink/45">No administrators found.</p> : null}</section>
    <ConfirmDialog busy={busy} confirmLabel="Revoke access" description={revokeTarget ? `${revokeTarget.name} will lose all administrator rights. Their user account will remain available for future reassignment.` : ""} onCancel={() => setRevokeTarget(null)} onConfirm={() => void confirmRevoke()} open={revokeTarget !== null} title="Revoke administrator access?" tone="danger" />
  </div>;
}
