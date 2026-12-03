"use client";

import { FormEvent, useState } from "react";
import { getAdmissionReport } from "@/lib/browser-api";
import type { AdmissionReportRow } from "@/lib/browser-api";

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export function AdmissionReport({ eventId }: { eventId: number }) {
  const [rows, setRows] = useState<AdmissionReportRow[]>([]);
  const [filters, setFilters] = useState(new URLSearchParams());
  const [loading, setLoading] = useState(false);

  async function filter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setLoading(true);
    const data = new FormData(event.currentTarget); const params = new URLSearchParams();
    for (const key of ["from", "to", "officer_id", "entrance", "method", "outcome"]) { const value = String(data.get(key) ?? ""); if (value) params.set(key, value); }
    try { setRows(await getAdmissionReport(eventId, params)); setFilters(params); } finally { setLoading(false); }
  }

  return <section className="flex flex-col gap-5"><form className="flex flex-wrap gap-3 rounded-2xl border border-ink/10 bg-white/70 p-4" onSubmit={filter}><input className="rounded-lg border border-ink/15 px-3 py-2" name="from" type="datetime-local" /><input className="rounded-lg border border-ink/15 px-3 py-2" name="to" type="datetime-local" /><input className="w-32 rounded-lg border border-ink/15 px-3 py-2" min="1" name="officer_id" placeholder="Officer ID" type="number" /><input className="rounded-lg border border-ink/15 px-3 py-2" name="entrance" placeholder="Entrance" /><select className="rounded-lg border border-ink/15 px-3 py-2" name="method"><option value="">All methods</option><option value="qr">QR</option><option value="manual">Manual</option></select><select className="rounded-lg border border-ink/15 px-3 py-2" name="outcome"><option value="">All outcomes</option><option value="admitted">Admitted</option><option value="rejected">Rejected</option></select><button className="rounded-lg bg-ink px-4 py-2 font-semibold text-white">{loading ? "Loading…" : "Apply filters"}</button><a className="rounded-lg border border-ink/15 px-4 py-2 font-semibold" href={`${apiUrl}/api/v1/events/${eventId}/reports/admissions/export?${filters.toString()}`}>Export CSV</a></form>
    <div className="overflow-x-auto rounded-2xl border border-ink/15 bg-white"><table className="min-w-[1200px] w-full border-collapse text-left"><thead className="bg-[#c9f8cb]"><tr>{["Time", "Full Name", "Reference", "Officer", "Entrance", "Method", "Party Size", "Outcome", "Reason"].map((heading) => <th className="border border-ink px-3 py-4 font-serif text-lg" key={heading}>{heading}</th>)}</tr></thead><tbody>{rows.map((row) => <tr key={row.id}><td className="border border-ink/15 px-3 py-2">{new Date(row.attempted_at).toLocaleString()}</td><td className="border border-ink/15 px-3 py-2 font-semibold">{row.guest_name ?? "Unknown"}</td><td className="border border-ink/15 px-3 py-2">{row.reference ?? "—"}</td><td className="border border-ink/15 px-3 py-2">{row.officer_name ?? "—"}</td><td className="border border-ink/15 px-3 py-2">{row.entrance ?? "—"}</td><td className="border border-ink/15 px-3 py-2 uppercase">{row.method}</td><td className="border border-ink/15 px-3 py-2">{row.party_size ?? "—"}</td><td className="border border-ink/15 px-3 py-2 capitalize">{row.outcome}</td><td className="border border-ink/15 px-3 py-2">{row.reason ?? "—"}</td></tr>)}</tbody></table>{!rows.length ? <p className="p-8 text-center text-ink/45">Apply filters to load admission history.</p> : null}</div>
  </section>;
}
