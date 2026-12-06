"use client";

import { useEffect, useRef, useState } from "react";
import { admitGuestManually, ApiError, searchAdmissionGuests, updateManualAdmissionStatus } from "@/lib/browser-api";
import type { AdmissionGuest, AdmissionResult } from "@/lib/browser-api";
import { ConfirmDialog } from "@/components/confirm-dialog";

export function OfficerGuestSearch({ eventId, eventIsActive }: { eventId: number; eventIsActive: boolean }) {
  const [matches, setMatches] = useState<AdmissionGuest[]>([]);
  const [result, setResult] = useState<AdmissionResult | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [pendingId, setPendingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [admissionTarget, setAdmissionTarget] = useState<AdmissionGuest | null>(null);
  const [statusTarget, setStatusTarget] = useState<{ guest: AdmissionGuest; action: "step_out" | "step_in" | "reject" } | null>(null);
  const [query, setQuery] = useState("");
  const requestNumber = useRef(0);

  useEffect(() => {
    const value = query.trim();
    const currentRequest = ++requestNumber.current;
    if (value.length < 2) return;

    const timer = window.setTimeout(async () => {
      setIsSearching(true); setError(null); setResult(null);
      try {
        const guests = await searchAdmissionGuests(eventId, value);
        if (requestNumber.current === currentRequest) setMatches(guests);
      } catch (caught) {
        if (requestNumber.current === currentRequest) setError(caught instanceof ApiError ? caught.message : "Unable to search for guests.");
      } finally {
        if (requestNumber.current === currentRequest) setIsSearching(false);
      }
    }, 1_000);

    return () => window.clearTimeout(timer);
  }, [eventId, query]);

  function changeQuery(value: string) {
    setQuery(value);
    if (value.trim().length < 2) {
      requestNumber.current += 1;
      setMatches([]); setIsSearching(false); setError(null); setResult(null);
    }
  }

  async function admit(match: AdmissionGuest) {
    setPendingId(match.invitation_id); setError(null);
    try {
      const admission = await admitGuestManually(eventId, match.invitation_id);
      setResult(admission);
      setAdmissionTarget(null);
      setMatches((current) => current.map((item) => item.invitation_id === match.invitation_id ? { ...item, admitted: admission.admitted } : item));
    } catch (caught) { setError(caught instanceof ApiError ? caught.message : "Unable to admit this guest."); }
    finally { setPendingId(null); }
  }

  async function updateStatus() {
    if (!statusTarget) return;
    const { guest, action } = statusTarget;
    setPendingId(guest.invitation_id); setError(null);
    try {
      const { data } = await updateManualAdmissionStatus(eventId, guest.invitation_id, action);
      setMatches((current) => current.map((item) => item.invitation_id === guest.invitation_id ? { ...item, presence_status: data.presence_status } : item));
      setStatusTarget(null);
    } catch (caught) { setError(caught instanceof ApiError ? caught.message : "Unable to update this guest."); }
    finally { setPendingId(null); }
  }

  return <section className="flex flex-col gap-5">
    {!eventIsActive ? <p className="rounded-xl bg-gold/15 p-4 text-sm text-gold">This event is not active. Status actions are unavailable.</p> : null}
    <div><p className="text-xs font-bold tracking-[0.18em] text-gold uppercase">Manual lookup</p><h2 className="mt-2 font-serif text-3xl">Find a guest</h2><p className="mt-2 text-sm leading-6 text-white/50">Search with a phone number, name, or invitation reference when a QR cannot be scanned.</p></div>
    <div className="flex gap-2 rounded-2xl border border-white/10 bg-white/5 p-3"><input autoFocus className="min-w-0 flex-1 bg-transparent px-2 text-white outline-none placeholder:text-white/30" onChange={(event) => changeQuery(event.target.value)} placeholder="Phone, name or reference" value={query} />{isSearching ? <span className="grid w-12 place-items-center text-sm text-white/50">…</span> : null}</div>
    {result ? <div className={`rounded-2xl border p-4 ${result.admitted ? "border-sage/40 bg-sage/10" : "border-wine/40 bg-wine/10"}`}><p className="font-bold">{result.message}</p><p className="mt-1 text-sm text-white/55">{result.guest_name}</p></div> : null}
    {error ? <p className="rounded-xl bg-wine/20 p-4 text-sm">{error}</p> : null}
    <div className="flex flex-col gap-3">{matches.map((match) => <article className="rounded-2xl border border-white/10 bg-white/5 p-4" key={match.invitation_id}><div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="truncate font-semibold">{match.guest_name}{match.additional_guests > 0 ? ` +${match.additional_guests}` : ""}</h3><p className="mt-1 text-sm text-white/45">{[match.phone, match.reference].filter(Boolean).join(" · ")}</p><div className="mt-3 flex gap-2 text-xs"><span className="rounded-full bg-gold/15 px-2.5 py-1 font-bold text-gold">Admits {match.admission_allowance}</span>{match.table_number ? <span className="rounded-full bg-white/10 px-2.5 py-1">Table {match.table_number}</span> : null}</div></div><span className="shrink-0 rounded-full bg-white/10 px-2.5 py-1 text-xs font-bold capitalize">{match.admitted ? match.presence_status : "Not admitted"}</span></div><div className="mt-4 grid grid-cols-2 gap-2">{!match.admitted && match.status === "active" ? <button className="min-h-12 rounded-xl bg-[#9bc77c] px-3 font-bold text-ink disabled:opacity-40" disabled={!eventIsActive} onClick={() => setAdmissionTarget(match)} type="button">Admit guest</button> : null}{match.admitted && match.presence_status === "inside" ? <button className="min-h-12 rounded-xl bg-gold px-3 font-bold text-ink disabled:opacity-40" disabled={!eventIsActive} onClick={() => setStatusTarget({ guest: match, action: "step_out" })} type="button">Stepped out</button> : null}{match.admitted && match.presence_status === "outside" ? <button className="min-h-12 rounded-xl bg-[#9bc77c] px-3 font-bold text-ink disabled:opacity-40" disabled={!eventIsActive} onClick={() => setStatusTarget({ guest: match, action: "step_in" })} type="button">Stepped back in</button> : null}{!match.admitted ? <button className="min-h-12 rounded-xl bg-wine/70 px-3 font-bold text-white disabled:opacity-40" disabled={!eventIsActive} onClick={() => setStatusTarget({ guest: match, action: "reject" })} type="button">Reject entry</button> : null}</div></article>)}</div>
    {!isSearching && matches.length === 0 && !result ? <div className="rounded-2xl border border-dashed border-white/15 p-8 text-center text-sm text-white/35">Search results will appear here.</div> : null}
    <ConfirmDialog busy={admissionTarget ? pendingId === admissionTarget.invitation_id : false} confirmLabel={admissionTarget ? `Admit ${admissionTarget.admission_allowance}` : "Admit guest"} description={admissionTarget ? `${admissionTarget.guest_name}${admissionTarget.additional_guests > 0 ? ` and ${admissionTarget.additional_guests} additional ${admissionTarget.additional_guests === 1 ? "guest" : "guests"}` : ""} will be recorded as admitted. This invitation cannot be admitted again after confirmation.` : ""} onCancel={() => setAdmissionTarget(null)} onConfirm={() => { if (admissionTarget) void admit(admissionTarget); }} open={admissionTarget !== null} title={admissionTarget ? `Admit ${admissionTarget.admission_allowance} ${admissionTarget.admission_allowance === 1 ? "person" : "people"}?` : "Confirm manual admission?"} tone="primary" />
    <ConfirmDialog busy={statusTarget ? pendingId === statusTarget.guest.invitation_id : false} confirmLabel={statusTarget?.action === "step_out" ? "Confirm stepped out" : statusTarget?.action === "step_in" ? "Confirm stepped in" : "Reject entry"} description={statusTarget ? `${statusTarget.guest.guest_name}'s status will be recorded by you and added to admission history.` : ""} onCancel={() => setStatusTarget(null)} onConfirm={() => void updateStatus()} open={statusTarget !== null} title={statusTarget?.action === "step_out" ? "Mark guest as outside?" : statusTarget?.action === "step_in" ? "Mark guest as back inside?" : "Reject this entry attempt?"} tone={statusTarget?.action === "reject" ? "danger" : "primary"} />
  </section>;
}
