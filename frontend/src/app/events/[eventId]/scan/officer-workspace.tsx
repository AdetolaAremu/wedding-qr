"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { logout } from "@/lib/browser-api";
import { AdmissionScanner } from "./scanner";
import { OfficerGuestSearch } from "./officer-search";
import { LiveAdmissionDashboard } from "./live-dashboard";

type Tab = "scan" | "search" | "activity" | "account";

export function OfficerWorkspace({ eventId, eventName, venue, eventIsActive, officerName, officerEmail, entrance }: { eventId: number; eventName: string; venue: string; eventIsActive: boolean; officerName: string; officerEmail: string; entrance: string | null }) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("scan");
  const [signingOut, setSigningOut] = useState(false);

  async function signOut() {
    setSigningOut(true);
    try { await logout(); } finally { router.replace("/login"); router.refresh(); }
  }

  return <main className="min-h-dvh bg-ink text-white">
    <div className="mx-auto min-h-dvh w-full max-w-lg px-4 pb-28 pt-5 sm:px-6">
      <header className="mb-7 flex items-start justify-between gap-4 border-b border-white/10 pb-5">
        <div className="min-w-0"><div className="flex items-center gap-2 text-xs font-bold tracking-[0.16em] text-gold uppercase"><span className={`size-2 rounded-full ${eventIsActive ? "bg-sage" : "bg-gold"}`} />{eventIsActive ? "Admissions active" : "Admissions closed"}</div><h1 className="mt-2 truncate font-serif text-2xl">{eventName}</h1><p className="mt-1 truncate text-sm text-white/40">{entrance ?? venue}</p></div>
        <div className="grid size-11 shrink-0 place-items-center rounded-full bg-white/10 font-serif text-lg">{officerName.charAt(0).toUpperCase()}</div>
      </header>

      {tab === "scan" ? <div><div className="mb-5"><p className="text-xs font-bold tracking-[0.18em] text-gold uppercase">QR admission</p><h2 className="mt-2 font-serif text-4xl">Scan invitation</h2><p className="mt-2 text-sm text-white/45">Point the rear camera at the QR code on the guest&apos;s invitation.</p></div><AdmissionScanner eventId={eventId} eventIsActive={eventIsActive} /></div> : null}
      {tab === "search" ? <OfficerGuestSearch eventId={eventId} eventIsActive={eventIsActive} /> : null}
      {tab === "activity" ? <div><div className="mb-5"><p className="text-xs font-bold tracking-[0.18em] text-gold uppercase">Entrance activity</p><h2 className="mt-2 font-serif text-3xl">Recent admissions</h2><p className="mt-2 text-sm text-white/45">Live attendance and the latest guests admitted at the venue.</p></div><LiveAdmissionDashboard eventId={eventId} /></div> : null}
      {tab === "account" ? <section><p className="text-xs font-bold tracking-[0.18em] text-gold uppercase">Officer account</p><h2 className="mt-2 font-serif text-3xl">Your assignment</h2><div className="mt-6 overflow-hidden rounded-3xl border border-white/10 bg-white/5"><AccountRow label="Officer" value={officerName} /><AccountRow label="Email" value={officerEmail} /><AccountRow label="Event" value={eventName} /><AccountRow label="Entrance" value={entrance ?? "All entrances"} /><AccountRow label="Status" value={eventIsActive ? "Admissions active" : "Admissions closed"} /></div><button className="mt-6 w-full rounded-xl border border-wine/40 bg-wine/10 px-5 py-4 font-bold text-red-100 disabled:opacity-50" disabled={signingOut} onClick={() => void signOut()} type="button">{signingOut ? "Signing out…" : "Sign out"}</button></section> : null}
    </div>

    <nav className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-lg border-t border-white/10 bg-ink/95 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur-xl"><div className="grid grid-cols-4 gap-1"><NavItem active={tab === "scan"} icon="⌗" label="Scan" onClick={() => setTab("scan")} /><NavItem active={tab === "search"} icon="⌕" label="Search" onClick={() => setTab("search")} /><NavItem active={tab === "activity"} icon="↻" label="Activity" onClick={() => setTab("activity")} /><NavItem active={tab === "account"} icon="○" label="Account" onClick={() => setTab("account")} /></div></nav>
  </main>;
}

function NavItem({ active, icon, label, onClick }: { active: boolean; icon: string; label: string; onClick: () => void }) { return <button className={`flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-xs font-semibold transition ${active ? "bg-white/10 text-gold" : "text-white/40"}`} onClick={onClick} type="button"><span className="text-xl leading-none">{icon}</span>{label}</button>; }

function AccountRow({ label, value }: { label: string; value: string }) { return <div className="flex items-center justify-between gap-4 border-b border-white/10 px-5 py-4 last:border-0"><span className="text-sm text-white/40">{label}</span><strong className="text-right text-sm">{value}</strong></div>; }
