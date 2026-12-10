"use client";

import Image from "next/image";
import { FormEvent, useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import {
  ApiError,
  downloadInvitationRecoveryCsv,
  getGeneration,
  getLatestInvitationEmailJob,
  processInvitationEmailJob,
  saveCardTemplate,
  startInvitationEmailJob,
  startCardGeneration,
} from "@/lib/browser-api";
import type { GenerationJob, InvitationEmailJob } from "@/lib/browser-api";
import { ConfirmDialog } from "@/components/confirm-dialog";
import type { InvitationCandidate } from "@/types/invitees";

const apiUrl = "";
const invitationEmailEnabled = process.env.NEXT_PUBLIC_INVITATION_EMAIL_ENABLED === "true";
const validEmail = (value: string | null) => Boolean(value && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value));

export function InvitationStudio({ eventId, candidates }: { eventId: number; candidates: InvitationCandidate[] }) {
  const [job, setJob] = useState<GenerationJob | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewQr, setPreviewQr] = useState<string | null>(null);
  const [confirmGeneration, setConfirmGeneration] = useState(false);
  const [confirmEmail, setConfirmEmail] = useState(false);
  const [emailResult, setEmailResult] = useState<string | null>(null);
  const [emailJob, setEmailJob] = useState<InvitationEmailJob | null>(null);
  const [pendingTemplate, setPendingTemplate] = useState<FormData | null>(null);
  const [layout, setLayout] = useState({ qr_x: 1225, qr_y: 1920, qr_size: 280 });
  const [selectedIds, setSelectedIds] = useState(() => new Set(candidates.map((guest) => guest.id)));
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [rsvpStatus, setRsvpStatus] = useState("all");
  const [invitationStatus, setInvitationStatus] = useState("all");
  const [emailStatus, setEmailStatus] = useState("all");
  const [emailedIds] = useState(() => new Set(candidates.filter((guest) => guest.email_sent_at).map((guest) => guest.id)));

  const categories = useMemo(() => Array.from(new Set(candidates.map((guest) => guest.category).filter((value): value is string => Boolean(value)))).sort(), [candidates]);
  const rsvpStatuses = useMemo(() => Array.from(new Set(candidates.map((guest) => guest.rsvp_status).filter((value): value is string => Boolean(value)))).sort(), [candidates]);
  const visibleCandidates = useMemo(() => {
    const query = search.trim().toLowerCase();
    return candidates.filter((guest) => {
      if (category !== "all" && guest.category !== category) return false;
      if (rsvpStatus !== "all" && guest.rsvp_status !== rsvpStatus) return false;
      if (invitationStatus === "new" && guest.invitation_id) return false;
      if (invitationStatus === "issued" && !guest.invitation_id) return false;
      if (emailStatus === "has_email" && !validEmail(guest.email)) return false;
      if (emailStatus === "missing_email" && validEmail(guest.email)) return false;
      if (emailStatus === "sent" && !emailedIds.has(guest.id)) return false;
      if (emailStatus === "not_sent" && emailedIds.has(guest.id)) return false;
      if (!query) return true;
      return [guest.full_name, guest.phone, guest.guest_number, guest.table_number, guest.table_name]
        .some((value) => value?.toLowerCase().includes(query));
    });
  }, [candidates, category, emailStatus, emailedIds, invitationStatus, rsvpStatus, search]);

  useEffect(() => {
    void QRCode.toDataURL("wedding-qr-layout-preview", {
      errorCorrectionLevel: "H",
      margin: 3,
      width: 400,
    }).then(setPreviewQr);
  }, []);

  useEffect(() => {
    if (!job || !["pending", "processing"].includes(job.status)) return;
    const timer = window.setInterval(async () => {
      try {
        setJob(await getGeneration(eventId, job.id));
      } catch {
        /* retain last progress */
      }
    }, 2_000);
    return () => window.clearInterval(timer);
  }, [eventId, job]);

  useEffect(() => {
    if (!invitationEmailEnabled) return;
    void getLatestInvitationEmailJob(eventId).then((latest) => {
      if (latest) { setEmailJob(latest); setEmailResult(latest.message); }
    }).catch(() => { /* a previous email job is optional */ });
  }, [eventId]);

  useEffect(() => {
    if (!invitationEmailEnabled) return;
    if (!emailJob || !["pending", "processing"].includes(emailJob.status)) return;
    const untilNextBatch = emailJob.next_batch_at ? new Date(emailJob.next_batch_at).getTime() - Date.now() : 0;
    const pollDelay = emailJob.processed === 0 ? 100 : Math.max(1_000, Math.min(60_000, untilNextBatch));
    const timer = window.setTimeout(async () => {
      try {
        const updated = await processInvitationEmailJob(eventId, emailJob.id);
        if (updated.processed > emailJob.processed) void downloadInvitationRecoveryCsv(eventId).catch(() => setError("The email batch was sent, but the automatic recovery CSV download was blocked. Use Download recovery CSV."));
        setEmailJob(updated);
        setEmailResult(updated.message);
      } catch (caught) {
        setError(caught instanceof ApiError ? caught.message : "Unable to continue the email job.");
        setEmailJob((current) => current ? { ...current } : current);
      }
    }, pollDelay);
    return () => window.clearTimeout(timer);
  }, [emailJob, eventId]);

  function requestTemplateSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPendingTemplate(new FormData(event.currentTarget));
  }

  async function saveTemplate() {
    if (!pendingTemplate) return;
    setBusy(true);
    setError(null);
    try {
      await saveCardTemplate(eventId, pendingTemplate);
      setPendingTemplate(null);
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Unable to save template.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function generate() {
    setBusy(true);
    setError(null);
    try {
      setJob(await startCardGeneration(eventId, Array.from(selectedIds)));
      setConfirmGeneration(false);
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Unable to start generation.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function emailInvitations() {
    const eligibleIds = selectedCandidates.filter((guest) => validEmail(guest.email)).map((guest) => guest.id);
    setBusy(true); setError(null); setEmailResult(null);
    try {
      const result = await startInvitationEmailJob(eventId, eligibleIds);
      setEmailJob(result);
      setEmailResult(`Email job queued for ${result.total} guests.`);
      setConfirmEmail(false);
    } catch (caught) { setError(caught instanceof ApiError ? caught.message : "Unable to send invitation emails."); }
    finally { setBusy(false); }
  }

  const progress = job?.total
    ? Math.round(((job.completed + job.failed) / job.total) * 100)
    : 0;
  const previewQrSize = layout.qr_size;
  const selectedCandidates = candidates.filter((guest) => selectedIds.has(guest.id));
  const selectedWithEmail = selectedCandidates.filter((guest) => validEmail(guest.email));
  function setCandidateSelected(id: number, selected: boolean) {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (selected) next.add(id); else next.delete(id);
      return next;
    });
  }
  function selectVisible(mode: "add" | "only") {
    setSelectedIds((current) => new Set(mode === "only" ? visibleCandidates.map((guest) => guest.id) : [...current, ...visibleCandidates.map((guest) => guest.id)]));
  }
  return (
    <div className="grid gap-8 lg:grid-cols-[0.8fr_1fr] lg:items-start">
      <div className="flex flex-col gap-6">
        <form
          className="flex flex-col gap-4 rounded-2xl border border-ink/10 bg-white/70 p-6"
          onSubmit={requestTemplateSave}
        >
          <h2 className="font-serif text-2xl">Invitation design</h2>
          <p className="text-sm text-ink/50">
            The guest name and table number sit inside the lower access panel.
            The QR sits in the dedicated box on the right.
          </p>
          <input accept="image/png,image/jpeg" name="background" type="file" />
          <div className="grid grid-cols-2 gap-3">
            <Field
              label="QR X"
              name="qr_x"
              onChange={(value) =>
                setLayout((current) => ({ ...current, qr_x: value }))
              }
              value={layout.qr_x}
            />
            <Field
              label="QR Y"
              name="qr_y"
              onChange={(value) =>
                setLayout((current) => ({ ...current, qr_y: value }))
              }
              value={layout.qr_y}
            />
            <Field
              label="QR size"
              name="qr_size"
              onChange={(value) =>
                setLayout((current) => ({ ...current, qr_size: value }))
              }
              value={layout.qr_size}
            />
          </div>
          <button
            className="rounded-xl border border-ink/15 px-4 py-3 font-semibold"
            disabled={busy}
          >
            Save layout
          </button>
        </form>
        <section className="rounded-2xl border border-ink/10 bg-white/70 p-6">
          <h2 className="font-serif text-2xl">Personalize invitations</h2>
          <p className="mt-2 text-sm text-ink/50">
            Filter by family or RSVP status, then include or exclude individual guests.
          </p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <input className="rounded-xl border border-ink/15 bg-white px-3 py-2.5" onChange={(event) => setSearch(event.target.value)} placeholder="Search name, phone, table…" value={search} />
            <select className="rounded-xl border border-ink/15 bg-white px-3 py-2.5" onChange={(event) => setCategory(event.target.value)} value={category}><option value="all">All families/categories</option>{categories.map((value) => <option key={value} value={value}>{value}</option>)}</select>
            <select className="rounded-xl border border-ink/15 bg-white px-3 py-2.5" onChange={(event) => setRsvpStatus(event.target.value)} value={rsvpStatus}><option value="all">All RSVP statuses</option>{rsvpStatuses.map((value) => <option key={value} value={value}>{value}</option>)}</select>
            <select className="rounded-xl border border-ink/15 bg-white px-3 py-2.5" onChange={(event) => setInvitationStatus(event.target.value)} value={invitationStatus}><option value="all">All invitation statuses</option><option value="new">Not issued yet</option><option value="issued">Already issued</option></select>
            {invitationEmailEnabled ? <select className="rounded-xl border border-ink/15 bg-white px-3 py-2.5" onChange={(event) => setEmailStatus(event.target.value)} value={emailStatus}><option value="all">All email statuses</option><option value="has_email">Has email address</option><option value="missing_email">Missing email address</option><option value="not_sent">Email not sent</option><option value="sent">Email sent</option></select> : null}
          </div>
          <div className="mt-3 flex flex-wrap gap-2 text-sm">
            <button className="rounded-lg border border-ink/15 px-3 py-2 font-semibold" onClick={() => selectVisible("only")} type="button">Only matching ({visibleCandidates.length})</button>
            <button className="rounded-lg border border-ink/15 px-3 py-2 font-semibold" onClick={() => selectVisible("add")} type="button">Add matching</button>
            <button className="rounded-lg border border-ink/15 px-3 py-2 font-semibold" onClick={() => setSelectedIds(new Set())} type="button">Clear selection</button>
            <button className="rounded-lg border border-ink/15 bg-ink px-3 py-2 font-semibold text-white" onClick={() => void downloadInvitationRecoveryCsv(eventId).catch((caught) => setError(caught instanceof ApiError ? caught.message : "Unable to download the recovery CSV."))} type="button">Download recovery CSV</button>
          </div>
          <p className="mt-2 text-xs text-wine">Keep recovery CSV files private: they contain QR tokens needed to restore valid invitations.</p>
          <div className="mt-4 max-h-72 overflow-y-auto rounded-xl border border-ink/10 bg-white">
            {visibleCandidates.map((guest) => <label className="flex cursor-pointer items-start gap-3 border-b border-ink/10 px-3 py-3 last:border-0 hover:bg-ivory/60" key={guest.id}><input checked={selectedIds.has(guest.id)} className="mt-1 size-4 accent-wine" onChange={(event) => setCandidateSelected(guest.id, event.target.checked)} type="checkbox" /><span className="min-w-0 flex-1"><strong className="block truncate text-sm text-ink">{guest.full_name}</strong><span className="block truncate text-xs text-ink/45">{[guest.category, guest.rsvp_status, guest.table_number ? `Table ${guest.table_number}` : null].filter(Boolean).join(" · ") || "No classification"}</span></span><span className={`rounded-full px-2 py-1 text-[10px] font-bold ${guest.invitation_id ? "bg-sage/10 text-sage" : "bg-gold/15 text-gold"}`}>{guest.invitation_id ? "Issued" : "New"}</span></label>)}
            {!visibleCandidates.length ? <p className="p-6 text-center text-sm text-ink/45">No guests match these filters.</p> : null}
          </div>
          <p className="mt-3 text-sm font-semibold text-ink">{selectedCandidates.length} of {candidates.length} guests selected{invitationEmailEnabled ? ` · ${selectedWithEmail.length} have email` : ""}</p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2"><button
            className="w-full rounded-xl bg-wine px-4 py-3 font-semibold text-white disabled:opacity-50"
            disabled={
              busy || selectedCandidates.length === 0 || job?.status === "processing" || job?.status === "pending"
            }
            onClick={() => setConfirmGeneration(true)}
            type="button"
          >
            Generate {selectedCandidates.length} selected invitation{selectedCandidates.length === 1 ? "" : "s"}
          </button>{invitationEmailEnabled ? <button className="w-full rounded-xl bg-ink px-4 py-3 font-semibold text-white disabled:opacity-50" disabled={busy || selectedWithEmail.length === 0 || Boolean(emailJob && ["pending","processing"].includes(emailJob.status))} onClick={() => setConfirmEmail(true)} type="button">Email {selectedWithEmail.length} invitation{selectedWithEmail.length === 1 ? "" : "s"}</button> : null}</div>
          {invitationEmailEnabled && emailResult ? <div className="mt-4 rounded-xl bg-sage/10 p-3 text-sm font-semibold text-sage"><p>{emailResult}</p>{emailJob ? <><div className="mt-2 h-2 overflow-hidden rounded-full bg-ink/10"><div className="h-full bg-sage transition-all" style={{ width: `${emailJob.total ? Math.round((emailJob.processed/emailJob.total)*100) : 0}%` }} /></div><p className="mt-2 text-xs">{emailJob.processed} / {emailJob.total} processed · {emailJob.sent} sent · {emailJob.failed} failed</p>{["pending","processing"].includes(emailJob.status) && emailJob.next_batch_at ? <p className="mt-1 text-xs">Next batch: {new Date(emailJob.next_batch_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</p> : null}</> : null}</div> : null}
          {job ? (
            <div className="mt-5">
              <div className="h-3 overflow-hidden rounded-full bg-ink/10">
                <div
                  className="h-full bg-sage transition-all"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="mt-2 text-sm text-ink/55">
                {job.completed} of {job.total} generated · {job.failed} failed ·{" "}
                {job.status.replace("_", " ")}
              </p>
              {job.download_ready ? (
                <a
                  className="mt-4 inline-block rounded-xl bg-ink px-4 py-3 font-semibold text-white"
                  href={`${apiUrl}/api/v1/events/${eventId}/generations/${job.id}/download`}
                >
                  Download ZIP
                </a>
              ) : null}
            </div>
          ) : null}
        </section>
        {error ? (
          <p className="rounded-xl bg-wine/10 p-4 text-wine">{error}</p>
        ) : null}
      </div>
      <ConfirmDialog
        busy={busy}
        confirmLabel="Generate invitations"
        description={`${selectedCandidates.length} selected guests will be included. Unselected guests will not be generated.`}
        onCancel={() => setConfirmGeneration(false)}
        onConfirm={() => void generate()}
        open={confirmGeneration}
        title={`Generate ${selectedCandidates.length} invitations?`}
        tone="primary"
      />
      {invitationEmailEnabled ? <ConfirmDialog busy={busy} confirmLabel={`Send ${selectedWithEmail.length} emails`} description={`${selectedWithEmail.length} selected guests with valid email addresses will receive their personalized invitation. ${selectedCandidates.length-selectedWithEmail.length} selected guests without email will be skipped.`} onCancel={() => setConfirmEmail(false)} onConfirm={() => void emailInvitations()} open={confirmEmail} title="Send invitation emails?" tone="primary" /> : null}
      <ConfirmDialog
        busy={busy}
        confirmLabel="Save invitation design"
        description="This QR position and invitation artwork will be used for future individual and bulk invitation generation."
        onCancel={() => setPendingTemplate(null)}
        onConfirm={() => void saveTemplate()}
        open={pendingTemplate !== null}
        title="Update invitation design?"
        tone="primary"
      />
      <div className="rounded-2xl border border-ink/10 bg-white p-4 lg:sticky lg:top-6">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <p className="font-semibold text-ink">Live invitation preview</p>
            <p className="text-xs text-ink/45">
              QR placement as guests will receive it
            </p>
          </div>
          <span className="rounded-full bg-sage/10 px-3 py-1 text-xs font-semibold text-sage">
            Preview
          </span>
        </div>
        <div className="relative overflow-hidden rounded-xl">
          <Image
            alt="Wedding invitation with QR code preview"
            className="h-auto w-full contrast-[1.08] saturate-[1.04]"
            height={4800}
            priority
            src="/invitation-template-enhanced-v2.png"
            width={3584}
          />
          <div className="absolute z-10 bg-[#f8ebe7]" style={{ height: `${(135 / 2400) * 100}%`, left: `${(565 / 1792) * 100}%`, top: `${(1960 / 2400) * 100}%`, width: `${(570 / 1792) * 100}%` }} />
          <p
            className="absolute z-20 flex items-center justify-center truncate text-center font-bold text-[#27112b]"
            style={{ fontSize: "clamp(8px, 1.5vw, 18px)", height: `${(58 / 2400) * 100}%`, left: `${(565 / 1792) * 100}%`, top: `${(1970 / 2400) * 100}%`, width: `${(570 / 1792) * 100}%` }}
          >
            Sample Guest
          </p>
          {previewQr ? (
            <Image
              alt="Sample invitation QR code"
              className="absolute z-10 object-contain"
              height={400}
              src={previewQr}
              style={{
                height: `${(previewQrSize / 2400) * 100}%`,
                left: `${(layout.qr_x / 1792) * 100}%`,
                top: `${(layout.qr_y / 2400) * 100}%`,
                width: `${(previewQrSize / 1792) * 100}%`,
              }}
              unoptimized
              width={400}
            />
          ) : null}
          <p
            className="absolute z-20 flex items-center justify-center font-bold text-[#27112b]"
            style={{
              fontSize: "clamp(6px, 1vw, 12px)",
              height: `${(42 / 2400) * 100}%`,
              left: `${(565 / 1792) * 100}%`,
              top: `${(2032 / 2400) * 100}%`,
              width: `${(570 / 1792) * 100}%`,
            }}
          >
            Table No: 05&nbsp;&nbsp;•&nbsp;&nbsp;Admits 2
          </p>
        </div>
      </div>
    </div>
  );
}

function Field({
  label,
  name,
  onChange,
  value,
}: {
  label: string;
  name: string;
  onChange: (value: number) => void;
  value: number;
}) {
  return (
    <label className="text-xs font-semibold text-ink/50">
      {label}
      <input
        className="mt-1 h-10 w-full rounded-lg border border-ink/15 px-3 text-ink"
        min="0"
        name={name}
        onChange={(event) => onChange(Number(event.target.value))}
        required
        type="number"
        value={value}
      />
    </label>
  );
}
