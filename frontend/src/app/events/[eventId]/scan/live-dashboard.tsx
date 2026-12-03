"use client";

import { useCallback, useEffect, useState } from "react";
import { getAdmissionDashboard } from "@/lib/browser-api";
import type { AdmissionDashboard } from "@/lib/browser-api";

export function LiveAdmissionDashboard({ eventId }: { eventId: number }) {
  const [dashboard, setDashboard] = useState<AdmissionDashboard | null>(null);

  const refresh = useCallback(async () => {
    try {
      setDashboard(await getAdmissionDashboard(eventId));
    } catch {
      // Keep the last successful snapshot during temporary network issues.
    }
  }, [eventId]);

  useEffect(() => {
    const initial = window.setTimeout(() => void refresh(), 0);
    const interval = window.setInterval(() => void refresh(), 10_000);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(interval);
    };
  }, [refresh]);

  if (!dashboard) return <div className="h-28 animate-pulse rounded-2xl bg-white/5" />;

  return (
    <section className="rounded-3xl border border-white/10 bg-white/5 p-5">
      <div className="flex items-center justify-between">
        <h2 className="font-serif text-2xl">Live attendance</h2>
        <button className="text-xs font-semibold text-gold" onClick={() => void refresh()} type="button">Refresh</button>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Metric label="Invited" value={dashboard.summary.invitations_issued} />
        <Metric label="Invitations used" value={dashboard.summary.admitted} />
        <Metric label="People admitted" value={dashboard.summary.people_admitted} />
        <Metric label="Remaining" value={dashboard.summary.remaining} />
        <Metric label="Rejected" value={dashboard.summary.rejected_attempts} />
      </div>
      <div className="mt-5 border-t border-white/10 pt-4">
        <p className="text-xs font-bold tracking-wider text-white/40 uppercase">Recent arrivals</p>
        <div className="mt-3 flex max-h-72 flex-col gap-2 overflow-y-auto">
          {dashboard.recent_admissions.length ? dashboard.recent_admissions.map((item) => (
            <div className="flex items-center justify-between gap-3 rounded-xl bg-black/15 px-3 py-2" key={item.id}>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{item.guest_name}</p>
                <p className="truncate text-xs text-white/40">{[item.entrance, item.officer_name, item.method.toUpperCase()].filter(Boolean).join(" · ")}</p>
              </div>
              <time className="shrink-0 text-xs text-white/40">{new Intl.DateTimeFormat("en-NG", { hour: "2-digit", minute: "2-digit" }).format(new Date(item.admitted_at))}</time>
            </div>
          )) : <p className="py-3 text-sm text-white/40">No guests admitted yet.</p>}
        </div>
      </div>
    </section>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return <div className="rounded-xl bg-white/5 p-3"><strong className="block text-2xl text-gold">{value}</strong><span className="text-xs text-white/45">{label}</span></div>;
}
