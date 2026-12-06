"use client";

import Image from "next/image";
import { FormEvent, useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  ApiError,
  getGeneration,
  saveCardTemplate,
  startCardGeneration,
} from "@/lib/browser-api";
import type { GenerationJob } from "@/lib/browser-api";
import { ConfirmDialog } from "@/components/confirm-dialog";

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export function InvitationStudio({ eventId }: { eventId: number }) {
  const [job, setJob] = useState<GenerationJob | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewQr, setPreviewQr] = useState<string | null>(null);
  const [confirmGeneration, setConfirmGeneration] = useState(false);
  const [pendingTemplate, setPendingTemplate] = useState<FormData | null>(null);
  const [layout, setLayout] = useState({ qr_x: 1288, qr_y: 1928, qr_size: 205 });

  useEffect(() => {
    void QRCode.toDataURL("wedding-qr-layout-preview", {
      errorCorrectionLevel: "H",
      margin: 2,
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
      setJob(await startCardGeneration(eventId));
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

  const progress = job?.total
    ? Math.round(((job.completed + job.failed) / job.total) * 100)
    : 0;
  const previewQrSize = layout.qr_size;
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
            Adds a secure unique QR code to the wedding invitation for every
            active guest.
          </p>
          <button
            className="mt-5 w-full rounded-xl bg-wine px-4 py-3 font-semibold text-white disabled:opacity-50"
            disabled={
              busy || job?.status === "processing" || job?.status === "pending"
            }
            onClick={() => setConfirmGeneration(true)}
            type="button"
          >
            Generate all QR invitations
          </button>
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
        description="A personalized invitation and unique QR code will be generated for every active guest. This may take some time and will run in the background."
        onCancel={() => setConfirmGeneration(false)}
        onConfirm={() => void generate()}
        open={confirmGeneration}
        title="Generate all invitations?"
        tone="primary"
      />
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
            height={2400}
            priority
            src="/Gemini_Generated_Image_18oblr18oblr18ob.jpeg"
            width={1792}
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
