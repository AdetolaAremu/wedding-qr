"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { getAdmissionDashboard, getAdmissionReport } from "@/lib/browser-api";
import type { AdmissionDashboard, AdmissionReportRow } from "@/lib/browser-api";

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export function AdmissionReport({ eventId }: { eventId: number }) {
  const [rows, setRows] = useState<AdmissionReportRow[]>([]);
  const [filters, setFilters] = useState(new URLSearchParams());
  const [loading, setLoading] = useState(false);
  const [dashboard, setDashboard] = useState<AdmissionDashboard | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (params: URLSearchParams) => {
    setLoading(true); setError(null);
    try {
      const [reportRows, summary] = await Promise.all([
        getAdmissionReport(eventId, params),
        getAdmissionDashboard(eventId),
      ]);
      setRows(reportRows); setDashboard(summary); setFilters(params);
    } catch {
      setError("Unable to load admission history. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(new URLSearchParams()), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const filterQuery = filters.toString();
  useEffect(() => {
    const interval = window.setInterval(() => void load(new URLSearchParams(filterQuery)), 10_000);
    return () => window.clearInterval(interval);
  }, [filterQuery, load]);

  async function filter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget); const params = new URLSearchParams();
    for (const key of ["from", "to", "officer_id", "entrance", "method", "outcome"]) { const value = String(data.get(key) ?? ""); if (value) params.set(key, value); }
    await load(params);
  }

  return <section className="flex flex-col gap-5">
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-7">
      <Summary label="Invited guests" value={dashboard?.summary.active_guests} />
      <Summary label="Invitations issued" value={dashboard?.summary.invitations_issued} />
      <Summary highlight label="People admitted" value={dashboard?.summary.people_admitted} />
      <Summary label="Invitations used" value={dashboard?.summary.admitted} />
      <Summary label="Remaining" value={dashboard?.summary.remaining} />
      <Summary highlight label="Currently inside" value={dashboard?.summary.currently_inside} />
      <Summary label="Currently outside" value={dashboard?.summary.currently_outside} />
    </div>
    {error ? <p className="rounded-xl bg-wine/10 p-4 text-sm text-wine">{error}</p> : null}
    <form className="flex flex-wrap gap-3 rounded-2xl border border-ink/10 bg-white/70 p-4" onSubmit={filter}><input className="rounded-lg border border-ink/15 px-3 py-2" name="from" type="datetime-local" /><input className="rounded-lg border border-ink/15 px-3 py-2" name="to" type="datetime-local" /><input className="w-32 rounded-lg border border-ink/15 px-3 py-2" min="1" name="officer_id" placeholder="Officer ID" type="number" /><input className="rounded-lg border border-ink/15 px-3 py-2" name="entrance" placeholder="Entrance" /><select className="rounded-lg border border-ink/15 px-3 py-2" name="method"><option value="">All methods</option><option value="qr">QR</option><option value="manual">Manual</option></select><select className="rounded-lg border border-ink/15 px-3 py-2" name="outcome"><option value="">All outcomes</option><option value="admitted">Admitted</option><option value="stepped_out">Stepped out</option><option value="stepped_in">Stepped back in</option><option value="rejected">Rejected</option></select><button className="rounded-lg bg-ink px-4 py-2 font-semibold text-white">{loading ? "Loading…" : "Apply filters"}</button><a className="rounded-lg border border-ink/15 px-4 py-2 font-semibold" href={`${apiUrl}/api/v1/events/${eventId}/reports/admissions/export?${filters.toString()}`}>Export CSV</a></form>
    <div className="overflow-x-auto rounded-2xl border border-ink/15 bg-white"><table className="min-w-[1400px] w-full border-collapse text-left"><thead className="bg-[#c9f8cb]"><tr>{["Time", "Full Name", "Table", "Reference", "Officer", "Entrance", "Method", "Party Size", "Current Status", "Movement", "Reason"].map((heading) => <th className="border border-ink px-3 py-4 font-serif text-lg" key={heading}>{heading}</th>)}</tr></thead><tbody>{rows.map((row) => <tr key={row.id}><td className="border border-ink/15 px-3 py-2">{new Date(row.attempted_at).toLocaleString()}</td><td className="border border-ink/15 px-3 py-2 font-semibold">{row.guest_name ?? "Unknown"}</td><td className="border border-ink/15 px-3 py-2">{row.table_number ?? "—"}</td><td className="border border-ink/15 px-3 py-2">{row.reference ?? "—"}</td><td className="border border-ink/15 px-3 py-2">{row.officer_name ?? "—"}</td><td className="border border-ink/15 px-3 py-2">{row.entrance ?? "—"}</td><td className="border border-ink/15 px-3 py-2 uppercase">{row.method}</td><td className="border border-ink/15 px-3 py-2">{row.party_size ?? "—"}</td><td className="border border-ink/15 px-3 py-2"><StatusBadge value={row.presence_status} /></td><td className="border border-ink/15 px-3 py-2"><MovementBadge value={row.outcome} /></td><td className="border border-ink/15 px-3 py-2">{row.reason ?? "—"}</td></tr>)}</tbody></table>{!rows.length ? <p className="p-8 text-center text-ink/45">Admission and movement history will appear here.</p> : null}</div>
  </section>;
}

function Summary({ label, value, highlight = false }: { label: string; value: number | undefined; highlight?: boolean }) {
  return <div className={`rounded-2xl border p-4 ${highlight ? "border-sage/30 bg-sage/10" : "border-ink/10 bg-white/70"}`}><strong className={`block text-3xl ${highlight ? "text-sage" : "text-ink"}`}>{value ?? "—"}</strong><span className="mt-1 block text-sm text-ink/50">{label}</span></div>;
}

function StatusBadge({ value }: { value: "inside" | "outside" | null }) {
  if (!value) return <>—</>;
  return <span className={`rounded-full px-2.5 py-1 text-xs font-bold capitalize ${value === "inside" ? "bg-sage/15 text-sage" : "bg-gold/20 text-ink"}`}>{value}</span>;
}

function MovementBadge({ value }: { value: AdmissionReportRow["outcome"] }) {
  const style = value === "stepped_out" ? "bg-gold/20 text-ink" : value === "rejected" ? "bg-wine/10 text-wine" : "bg-sage/15 text-sage";
  return <span className={`rounded-full px-2.5 py-1 text-xs font-bold capitalize ${style}`}>{value.replace("_", " ")}</span>;
}
