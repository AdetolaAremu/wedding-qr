"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Html5Qrcode as Html5QrcodeType } from "html5-qrcode";
import { admitInvitation, ApiError, recordGuestMovement, verifyInvitation } from "@/lib/browser-api";
import type { AdmissionResult, InvitationVerification } from "@/lib/browser-api";
import { ConfirmDialog } from "@/components/confirm-dialog";

export function AdmissionScanner({ eventId, eventIsActive }: { eventId: number; eventIsActive: boolean }) {
  const scanner = useRef<Html5QrcodeType | null>(null);
  const scanLock = useRef(false);
  const [token, setToken] = useState<string | null>(null);
  const [verification, setVerification] = useState<InvitationVerification | null>(null);
  const [admission, setAdmission] = useState<AdmissionResult | null>(null);
  const [cameraState, setCameraState] = useState<"idle" | "starting" | "running" | "error">("idle");
  const [isWorking, setIsWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmAdmission, setConfirmAdmission] = useState(false);

  const stopCamera = useCallback(async () => {
    const current = scanner.current;
    scanner.current = null;
    if (current?.isScanning) await current.stop().catch(() => undefined);
    try {
      current?.clear();
    } catch {
      // The scanner container may already be cleared during route cleanup.
    }
    setCameraState("idle");
  }, []);

  const inspectToken = useCallback(async (value: string) => {
    if (scanLock.current) return;
    scanLock.current = true;
    setIsWorking(true);
    setError(null);
    setToken(value);
    await stopCamera();
    try {
      setVerification(await verifyInvitation(eventId, value));
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Unable to verify this invitation.");
      scanLock.current = false;
    } finally {
      setIsWorking(false);
    }
  }, [eventId, stopCamera]);

  const startCamera = useCallback(async () => {
    if (!eventIsActive) return;
    setVerification(null);
    setAdmission(null);
    setToken(null);
    setError(null);
    scanLock.current = false;
    setCameraState("starting");
    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const instance = new Html5Qrcode("qr-reader");
      scanner.current = instance;
      await instance.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 250, height: 250 } },
        (decodedText) => void inspectToken(decodedText),
        () => undefined,
      );
      setCameraState("running");
    } catch {
      scanner.current = null;
      setCameraState("error");
      setError("Camera access failed. Allow camera permission and make sure this site is using HTTPS.");
    }
  }, [eventIsActive, inspectToken]);

  useEffect(() => () => { void stopCamera(); }, [stopCamera]);

  async function admit() {
    if (!token) return;
    setIsWorking(true);
    setError(null);
    try {
      setAdmission(await admitInvitation(eventId, token, crypto.randomUUID()));
      setConfirmAdmission(false);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Unable to admit this guest.");
    } finally {
      setIsWorking(false);
    }
  }

  async function move(direction: "in" | "out") {
    if (!token || !verification) return;
    setIsWorking(true); setError(null);
    try {
      const { data } = await recordGuestMovement(eventId, token, direction);
      setVerification({ ...verification, presence_status: data.presence_status, message: data.message });
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Unable to update guest movement.");
    } finally { setIsWorking(false); }
  }

  const result = admission ?? verification;
  const successful = admission?.admitted === true || (verification?.valid === true && !verification.admitted);
  const alreadyUsed = verification?.admitted === true || admission?.reason === "already_admitted";

  return (
    <section className="flex flex-col gap-5">
      {!eventIsActive ? (
        <div className="rounded-2xl border border-gold/30 bg-gold/10 p-5 text-gold">Admissions are unavailable until this event is active.</div>
      ) : null}

      {!result ? (
        <div className="overflow-hidden rounded-3xl border border-gold/25 bg-gradient-to-b from-white/10 to-white/5 p-4 shadow-2xl shadow-black/20">
          <div className="relative min-h-72 overflow-hidden rounded-2xl bg-black/40">
            <div id="qr-reader" className="min-h-72 w-full" />
            {cameraState !== "running" ? (
              <div className="absolute inset-0 grid place-items-center p-6 text-center text-white/55">
                {cameraState === "starting" ? <div><span className="mx-auto block size-10 animate-spin rounded-full border-2 border-white/20 border-t-gold" /><p className="mt-4">Starting rear camera…</p></div> : <div><span className="mx-auto grid size-16 place-items-center rounded-2xl border border-gold/30 bg-gold/10 text-3xl text-gold">⌗</span><p className="mt-4 font-semibold text-white/70">Camera is ready to scan</p><p className="mt-1 text-xs text-white/35">Place the invitation QR inside the frame</p></div>}
              </div>
            ) : null}
          </div>
          <button className="mt-4 flex min-h-16 w-full items-center justify-center gap-3 rounded-2xl bg-gold px-6 py-4 text-lg font-black text-ink shadow-lg shadow-gold/15 transition active:scale-[0.98] disabled:opacity-40" disabled={!eventIsActive || cameraState === "starting"} onClick={() => void startCamera()} type="button">
            <span className="text-2xl">⌗</span>{cameraState === "running" ? "Restart QR scanner" : "Scan guest QR code"}
          </button>
          <p className="mt-3 text-center text-xs text-white/35">The guest will not be admitted until you confirm their details.</p>
        </div>
      ) : (
        <div className={`rounded-3xl border p-6 ${admission?.admitted ? "border-sage/40 bg-sage/10" : alreadyUsed || !successful ? "border-wine/40 bg-wine/10" : "border-gold/40 bg-white/5"}`}>
          <div className={`mb-4 grid size-14 place-items-center rounded-full text-2xl font-black ${admission?.admitted ? "bg-sage text-white" : alreadyUsed || !successful ? "bg-wine text-white" : "bg-gold text-ink"}`}>{admission?.admitted ? "✓" : alreadyUsed || !successful ? "!" : "✓"}</div>
          <p className="text-xs font-bold tracking-[0.2em] text-white/50 uppercase">
            {admission?.admitted ? "Admitted" : alreadyUsed ? "Already used" : verification?.valid ? "Valid invitation" : "Entry denied"}
          </p>
          <h2 className="mt-3 font-serif text-4xl">{result.guest_name ?? "Unknown invitation"}</h2>
          <p className="mt-2 text-white/65">{result.message}</p>
          {result.reference ? <p className="mt-4 font-mono text-sm text-gold">{result.reference}</p> : null}
          <div className="mt-4 flex flex-wrap gap-2 text-sm text-white/60">
            {result.category ? <span className="rounded-full bg-white/10 px-3 py-1">{result.category}</span> : null}
            {result.table_number ? <span className="rounded-full bg-white/10 px-3 py-1">Table {result.table_number}</span> : null}
            {verification?.admission_allowance ? <span className="rounded-full bg-gold/15 px-3 py-1 font-bold text-gold">{verification.admission_allowance === 2 ? "Guest +1" : "1 person"}</span> : null}
          </div>
          <div className="mt-6 flex gap-3">
            {verification?.valid && !verification.admitted && !admission ? (
              <button className="flex min-h-16 flex-[1.35] items-center justify-center gap-2 rounded-2xl bg-[#9bc77c] px-6 py-4 text-lg font-black text-ink shadow-lg shadow-sage/20 ring-2 ring-white/10 transition active:scale-[0.98] disabled:opacity-50" disabled={isWorking} onClick={() => setConfirmAdmission(true)} type="button">
                <span className="text-2xl">✓</span>{isWorking ? "Admitting…" : "Admit this guest"}
              </button>
            ) : null}
            {verification?.admitted && verification.presence_status === "inside" ? <button className="flex-1 rounded-2xl bg-gold px-5 py-4 font-bold text-ink disabled:opacity-50" disabled={isWorking} onClick={() => void move("out")} type="button">Mark stepped out</button> : null}
            {verification?.admitted && verification.presence_status === "outside" ? <button className="flex-1 rounded-2xl bg-[#9bc77c] px-5 py-4 font-bold text-ink disabled:opacity-50" disabled={isWorking} onClick={() => void move("in")} type="button">Step back in</button> : null}
            <button className="flex-1 rounded-2xl border border-white/20 px-5 py-4 font-semibold" onClick={() => void startCamera()} type="button">Scan next</button>
          </div>
        </div>
      )}

      {isWorking && !result ? <p className="text-center text-sm text-white/50">Checking invitation…</p> : null}
      {error ? <p className="rounded-xl bg-wine/20 p-4 text-sm text-white">{error}</p> : null}

      <ConfirmDialog busy={isWorking} confirmLabel={verification?.admission_allowance === 2 ? "Admit guest +1" : "Admit guest"} description={`${verification?.guest_name ?? "This guest"}${verification?.admission_allowance === 2 ? " and one additional guest" : ""} will be recorded as admitted. This QR invitation cannot be admitted again after confirmation.`} onCancel={() => setConfirmAdmission(false)} onConfirm={() => void admit()} open={confirmAdmission} title={verification?.admission_allowance === 2 ? "Admit 2 people?" : "Confirm guest admission?"} tone="primary" />

    </section>
  );
}
