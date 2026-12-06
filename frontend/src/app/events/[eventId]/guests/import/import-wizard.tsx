"use client";

import { ChangeEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError, confirmGuestImport, uploadGuestImport } from "@/lib/browser-api";
import type { ImportJob } from "@/types/imports";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { SuccessDialog } from "@/components/success-dialog";

export function ImportWizard({ eventId }: { eventId: number }) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [job, setJob] = useState<ImportJob | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmImport, setConfirmImport] = useState(false);
  const [importedCount, setImportedCount] = useState<number | null>(null);

  async function upload() {
    if (!file) return;
    setIsUploading(true);
    setError(null);
    try {
      setJob(await uploadGuestImport(eventId, file));
    } catch (caught) {
      setError(caught instanceof ApiError ? Object.values(caught.errors)[0]?.[0] ?? caught.message : "Unable to preview the import.");
    } finally {
      setIsUploading(false);
    }
  }

  async function confirm() {
    if (!job) return;
    setIsConfirming(true);
    setError(null);
    try {
      const completed = await confirmGuestImport(eventId, job.id);
      setJob(completed);
      setConfirmImport(false);
      setImportedCount(completed.summary.imported);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Unable to confirm the import.");
    } finally {
      setIsConfirming(false);
    }
  }

  function selectFile(event: ChangeEvent<HTMLInputElement>) {
    setFile(event.target.files?.[0] ?? null);
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-2xl border border-ink/10 bg-white/65 p-6">
        <h2 className="font-serif text-2xl text-ink">1. Choose a spreadsheet</h2>
        <p className="mt-2 text-sm leading-6 text-ink/50">
          <strong>Full name</strong>, <strong>phone number</strong>, and <strong>invited by</strong> are required. Set Additional Guests to 0, 1, or 2. The named guest is always admitted in addition to that number.
        </p>
        <a
          className="mt-3 inline-block text-sm font-semibold text-wine underline underline-offset-4"
          href={`${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000"}/api/v1/events/${eventId}/imports/template`}
        >
          Download Excel template
        </a>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <input
            accept=".csv,.xlsx"
            className="max-w-full text-sm text-ink/60"
            onChange={selectFile}
            type="file"
          />
          <button
            className="rounded-xl bg-wine px-5 py-3 font-semibold text-white disabled:opacity-50"
            disabled={!file || isUploading}
            onClick={upload}
            type="button"
          >
            {isUploading ? "Preparing preview…" : "Preview import"}
          </button>
        </div>
      </section>

      {error ? <p className="rounded-xl bg-wine/10 p-4 text-sm text-wine">{error}</p> : null}

      {job ? (
        <section className="flex flex-col gap-5">
          <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-ink/10 bg-white/65 p-6">
            <div>
              <h2 className="font-serif text-2xl text-ink">2. Review and confirm</h2>
              <p className="mt-2 text-sm text-ink/55">{job.original_filename} · {job.status.replace("_", " ")}</p>
            </div>
            <div className="flex flex-wrap gap-2 text-sm">
              <Count label="Valid" value={job.summary.valid} />
              <Count label="Invalid" value={job.summary.invalid} />
              <Count label="Duplicate" value={job.summary.duplicate} />
              {job.status === "completed" ? <Count label="Imported" value={job.summary.imported} /> : null}
            </div>
          </div>

          {job.status === "preview_ready" ? (
            <button
              className="w-fit rounded-xl bg-wine px-5 py-3 font-semibold text-white disabled:opacity-50"
              disabled={job.summary.valid === 0 || isConfirming}
              onClick={() => setConfirmImport(true)}
              type="button"
            >
              {isConfirming ? "Importing…" : `Import ${job.summary.valid} valid guest${job.summary.valid === 1 ? "" : "s"}`}
            </button>
          ) : job.status === "completed" ? (
            <button
              className="w-fit rounded-xl border border-ink/15 px-5 py-3 font-semibold text-ink"
              onClick={() => router.push(`/admin/events/${eventId}/guests`)}
              type="button"
            >
              View imported guests
            </button>
          ) : null}

          {job.rows?.length ? (
            <div className="overflow-x-auto rounded-2xl border border-ink/10 bg-white/65">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-ink/10 text-xs tracking-wide text-ink/50 uppercase">
                  <tr>
                    <th className="px-4 py-3">Row</th>
                    <th className="px-4 py-3">Guest</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Details</th>
                  </tr>
                </thead>
                <tbody>
                  {job.rows.map((row) => (
                    <tr className="border-b border-ink/5 last:border-0" key={row.id}>
                      <td className="px-4 py-3 text-ink/50">{row.row_number}</td>
                      <td className="px-4 py-3 font-semibold text-ink">{row.data.full_name ?? "Missing name"}</td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2 py-1 text-xs font-semibold ${row.status === "valid" || row.status === "imported" ? "bg-sage/10 text-sage" : row.status === "invalid" ? "bg-wine/10 text-wine" : "bg-gold/10 text-gold"}`}>
                          {row.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-ink/55">
                        {Object.values(row.errors).flat().join(" ") ||
                          [row.data.phone, row.data.email, row.data.additional_guests !== null && row.data.additional_guests !== undefined ? `Admits ${Number(row.data.additional_guests) + 1}` : null, row.data.category, row.data.table_number ? `Table ${row.data.table_number}` : null].filter(Boolean).join(" · ") ||
                          "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
          <ConfirmDialog busy={isConfirming} confirmLabel={`Import ${job.summary.valid} guests`} description={`${job.summary.valid} valid spreadsheet rows will be added to this event. Invalid and duplicate rows will be skipped.`} onCancel={() => setConfirmImport(false)} onConfirm={() => void confirm()} open={confirmImport} title="Confirm guest import?" tone="primary" />
        </section>
      ) : null}
      <SuccessDialog description={importedCount === null ? "" : `${importedCount} guest${importedCount === 1 ? " was" : "s were"} imported successfully and can now be managed from the guest list.`} onClose={() => setImportedCount(null)} onPrimary={() => router.push(`/admin/events/${eventId}/guests`)} open={importedCount !== null} primaryLabel="View imported guests" title="Guest import complete" />
    </div>
  );
}

function Count({ label, value }: { label: string; value: number }) {
  return (
    <span className="rounded-full border border-ink/10 px-3 py-1.5 text-ink/60">
      <strong className="text-ink">{value}</strong> {label}
    </span>
  );
}
