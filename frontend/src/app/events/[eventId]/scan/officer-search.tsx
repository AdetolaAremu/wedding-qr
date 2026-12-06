"use client";

import { useEffect, useRef, useState } from "react";
import { admitGuestManually, ApiError, searchAdmissionGuests } from "@/lib/browser-api";
import type { AdmissionGuest, AdmissionResult } from "@/lib/browser-api";
import { ConfirmDialog } from "@/components/confirm-dialog";

export function OfficerGuestSearch({ eventId, eventIsActive }: { eventId: number; eventIsActive: boolean }) {
  const [matches, setMatches] = useState<AdmissionGuest[]>([]);
  const [result, setResult] = useState<AdmissionResult | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [pendingId, setPendingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [admissionTarget, setAdmissionTarget] = useState<AdmissionGuest | null>(null);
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

  return <section className="flex flex-col gap-5">
    <div><p className="text-xs font-bold tracking-[0.18em] text-gold uppercase">Manual lookup</p><h2 className="mt-2 font-serif text-3xl">Find a guest</h2><p className="mt-2 text-sm leading-6 text-white/50">Search with a phone number, name, or invitation reference when a QR cannot be scanned.</p></div>
    <div className="flex gap-2 rounded-2xl border border-white/10 bg-white/5 p-3"><input autoFocus className="min-w-0 flex-1 bg-transparent px-2 text-white outline-none placeholder:text-white/30" onChange={(event) => changeQuery(event.target.value)} placeholder="Phone, name or reference" value={query} />{isSearching ? <span className="grid w-12 place-items-center text-sm text-white/50">…</span> : null}</div>
    {result ? <div className={`rounded-2xl border p-4 ${result.admitted ? "border-sage/40 bg-sage/10" : "border-wine/40 bg-wine/10"}`}><p className="font-bold">{result.message}</p><p className="mt-1 text-sm text-white/55">{result.guest_name}</p></div> : null}
    {error ? <p className="rounded-xl bg-wine/20 p-4 text-sm">{error}</p> : null}
    <div className="flex flex-col gap-3">{matches.map((match) => <article className="rounded-2xl border border-white/10 bg-white/5 p-4" key={match.invitation_id}><div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="truncate font-semibold">{match.guest_name}{match.additional_guests > 0 ? ` +${match.additional_guests}` : ""}</h3><p className="mt-1 text-sm text-white/45">{[match.phone, match.reference].filter(Boolean).join(" · ")}</p><div className="mt-3 flex gap-2 text-xs"><span className="rounded-full bg-gold/15 px-2.5 py-1 font-bold text-gold">Admits {match.admission_allowance}</span>{match.category ? <span className="rounded-full bg-white/10 px-2.5 py-1">{match.category}</span> : null}{match.table_number ? <span className="rounded-full bg-white/10 px-2.5 py-1">Table {match.table_number}</span> : null}</div></div><span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${match.admitted ? "bg-gold/15 text-gold" : match.status === "cancelled" ? "bg-wine/20 text-red-200" : "bg-sage/20 text-green-200"}`}>{match.admitted ? "Admitted" : match.status === "cancelled" ? "Cancelled" : "Not admitted"}</span></div>{!match.admitted && match.status === "active" ? <button className="mt-4 flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#9bc77c] px-5 py-4 text-base font-black text-ink shadow-lg shadow-sage/15 disabled:opacity-40" disabled={!eventIsActive || pendingId === match.invitation_id} onClick={() => setAdmissionTarget(match)} type="button"><span className="text-xl">✓</span>{pendingId === match.invitation_id ? "Admitting…" : `Admit ${match.admission_allowance} ${match.admission_allowance === 1 ? "person" : "people"}`}</button> : null}</article>)}</div>
    {!isSearching && matches.length === 0 && !result ? <div className="rounded-2xl border border-dashed border-white/15 p-8 text-center text-sm text-white/35">Search results will appear here.</div> : null}
    <ConfirmDialog busy={admissionTarget ? pendingId === admissionTarget.invitation_id : false} confirmLabel={admissionTarget ? `Admit ${admissionTarget.admission_allowance}` : "Admit guest"} description={admissionTarget ? `${admissionTarget.guest_name}${admissionTarget.additional_guests > 0 ? ` and ${admissionTarget.additional_guests} additional ${admissionTarget.additional_guests === 1 ? "guest" : "guests"}` : ""} will be recorded as admitted. This invitation cannot be admitted again after confirmation.` : ""} onCancel={() => setAdmissionTarget(null)} onConfirm={() => { if (admissionTarget) void admit(admissionTarget); }} open={admissionTarget !== null} title={admissionTarget ? `Admit ${admissionTarget.admission_allowance} ${admissionTarget.admission_allowance === 1 ? "person" : "people"}?` : "Confirm manual admission?"} tone="primary" />
  </section>;
}
