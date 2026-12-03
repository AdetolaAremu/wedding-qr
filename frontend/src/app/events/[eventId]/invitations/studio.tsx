"use client";

import Image from "next/image";
import { FormEvent, useEffect, useState } from "react";
import { ApiError, getGeneration, saveCardTemplate, startCardGeneration } from "@/lib/browser-api";
import type { GenerationJob } from "@/lib/browser-api";

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export function InvitationStudio({ eventId }: { eventId: number }) {
  const [job, setJob] = useState<GenerationJob | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!job || !["pending", "processing"].includes(job.status)) return;
    const timer = window.setInterval(async () => {
      try { setJob(await getGeneration(eventId, job.id)); } catch { /* retain last progress */ }
    }, 2_000);
    return () => window.clearInterval(timer);
  }, [eventId, job]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(null);
    try { await saveCardTemplate(eventId, new FormData(event.currentTarget)); }
    catch (caught) { setError(caught instanceof ApiError ? caught.message : "Unable to save template."); }
    finally { setBusy(false); }
  }

  async function generate() {
    setBusy(true); setError(null);
    try { setJob(await startCardGeneration(eventId)); }
    catch (caught) { setError(caught instanceof ApiError ? caught.message : "Unable to start generation."); }
    finally { setBusy(false); }
  }

  const progress = job?.total ? Math.round(((job.completed + job.failed) / job.total) * 100) : 0;
  return <div className="grid gap-8 lg:grid-cols-[1fr_0.8fr]">
    <div className="rounded-2xl border border-ink/10 bg-white p-4"><Image alt="Current wedding invitation template" className="h-auto w-full rounded-xl" height={1280} priority src="/image.png" width={906} /></div>
    <div className="flex flex-col gap-6">
      <form className="flex flex-col gap-4 rounded-2xl border border-ink/10 bg-white/70 p-6" onSubmit={save}>
        <h2 className="font-serif text-2xl">Card layout</h2><p className="text-sm text-ink/50">The supplied image is the default. Uploading another image replaces it for this event.</p>
        <input accept="image/png,image/jpeg" name="background" type="file" />
        <div className="grid grid-cols-2 gap-3"><Field label="QR X" name="qr_x" value="625" /><Field label="QR Y" name="qr_y" value="985" /><Field label="QR size" name="qr_size" value="210" /><Field label="Name X" name="name_x" value="625" /><Field label="Name Y" name="name_y" value="947" /></div>
        <button className="rounded-xl border border-ink/15 px-4 py-3 font-semibold" disabled={busy}>Save layout</button>
      </form>
      <section className="rounded-2xl border border-ink/10 bg-white/70 p-6"><h2 className="font-serif text-2xl">Bulk generation</h2><p className="mt-2 text-sm text-ink/50">Creates secure QR cards for every active guest in a background queue.</p><button className="mt-5 w-full rounded-xl bg-wine px-4 py-3 font-semibold text-white disabled:opacity-50" disabled={busy || job?.status === "processing" || job?.status === "pending"} onClick={() => void generate()} type="button">Generate all invitation cards</button>
      {job ? <div className="mt-5"><div className="h-3 overflow-hidden rounded-full bg-ink/10"><div className="h-full bg-sage transition-all" style={{ width: `${progress}%` }} /></div><p className="mt-2 text-sm text-ink/55">{job.completed} of {job.total} generated · {job.failed} failed · {job.status.replace("_", " ")}</p>{job.download_ready ? <a className="mt-4 inline-block rounded-xl bg-ink px-4 py-3 font-semibold text-white" href={`${apiUrl}/api/v1/events/${eventId}/generations/${job.id}/download`}>Download ZIP</a> : null}</div> : null}</section>
      {error ? <p className="rounded-xl bg-wine/10 p-4 text-wine">{error}</p> : null}
    </div>
  </div>;
}

function Field({ label, name, value }: { label: string; name: string; value: string }) { return <label className="text-xs font-semibold text-ink/50">{label}<input className="mt-1 h-10 w-full rounded-lg border border-ink/15 px-3 text-ink" defaultValue={value} min="0" name={name} required type="number" /></label>; }
