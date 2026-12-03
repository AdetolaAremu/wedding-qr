"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import type { Html5Qrcode as Html5QrcodeType } from "html5-qrcode";
import { admitGuestManually, admitInvitation, ApiError, searchAdmissionGuests, verifyInvitation } from "@/lib/browser-api";
import type { AdmissionGuest, AdmissionResult, InvitationVerification } from "@/lib/browser-api";

export function AdmissionScanner({ eventId, eventIsActive }: { eventId: number; eventIsActive: boolean }) {
  const scanner = useRef<Html5QrcodeType | null>(null);
  const scanLock = useRef(false);
  const [token, setToken] = useState<string | null>(null);
  const [verification, setVerification] = useState<InvitationVerification | null>(null);
  const [admission, setAdmission] = useState<AdmissionResult | null>(null);
  const [cameraState, setCameraState] = useState<"idle" | "starting" | "running" | "error">("idle");
  const [isWorking, setIsWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [matches, setMatches] = useState<AdmissionGuest[]>([]);
  const [isSearching, setIsSearching] = useState(false);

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
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Unable to admit this guest.");
    } finally {
      setIsWorking(false);
    }
  }

  async function searchGuests(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = String(new FormData(event.currentTarget).get("search") ?? "").trim();
    if (value.length < 2) return;
    setIsSearching(true);
    setError(null);
    try {
      setMatches(await searchAdmissionGuests(eventId, value));
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Unable to search for guests.");
    } finally {
      setIsSearching(false);
    }
  }

  async function admitMatch(match: AdmissionGuest) {
    setIsWorking(true);
    setError(null);
    try {
      setAdmission(await admitGuestManually(eventId, match.invitation_id));
      setVerification(null);
      setMatches([]);
      await stopCamera();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Unable to admit this guest.");
    } finally {
      setIsWorking(false);
    }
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
        <div className="overflow-hidden rounded-3xl border border-white/10 bg-white/5 p-4">
          <div className="relative min-h-72 overflow-hidden rounded-2xl bg-black/40">
            <div id="qr-reader" className="min-h-72 w-full" />
            {cameraState !== "running" ? (
              <div className="absolute inset-0 grid place-items-center p-6 text-center text-white/55">
                {cameraState === "starting" ? "Starting rear camera…" : "Start the camera and position the QR code inside the frame."}
              </div>
            ) : null}
          </div>
          <button className="mt-4 w-full rounded-xl bg-wine px-5 py-3 font-semibold disabled:opacity-40" disabled={!eventIsActive || cameraState === "starting"} onClick={() => void startCamera()} type="button">
            {cameraState === "running" ? "Restart camera" : "Scan QR code"}
          </button>
        </div>
      ) : (
        <div className={`rounded-3xl border p-6 ${admission?.admitted ? "border-sage/40 bg-sage/10" : alreadyUsed || !successful ? "border-wine/40 bg-wine/10" : "border-gold/40 bg-white/5"}`}>
          <p className="text-xs font-bold tracking-[0.2em] text-white/50 uppercase">
            {admission?.admitted ? "Admitted" : alreadyUsed ? "Already used" : verification?.valid ? "Valid invitation" : "Entry denied"}
          </p>
          <h2 className="mt-3 font-serif text-4xl">{result.guest_name ?? "Unknown invitation"}</h2>
          <p className="mt-2 text-white/65">{result.message}</p>
          {result.reference ? <p className="mt-4 font-mono text-sm text-gold">{result.reference}</p> : null}
          <div className="mt-4 flex flex-wrap gap-2 text-sm text-white/60">
            {result.category ? <span className="rounded-full bg-white/10 px-3 py-1">{result.category}</span> : null}
            {result.table_number ? <span className="rounded-full bg-white/10 px-3 py-1">Table {result.table_number}</span> : null}
          </div>
          <div className="mt-6 flex gap-3">
            {verification?.valid && !verification.admitted && !admission ? (
              <button className="flex-1 rounded-xl bg-sage px-5 py-3 font-bold text-ink disabled:opacity-50" disabled={isWorking} onClick={() => void admit()} type="button">
                {isWorking ? "Admitting…" : "Admit guest"}
              </button>
            ) : null}
            <button className="flex-1 rounded-xl border border-white/20 px-5 py-3 font-semibold" onClick={() => void startCamera()} type="button">Scan next</button>
          </div>
        </div>
      )}

      {isWorking && !result ? <p className="text-center text-sm text-white/50">Checking invitation…</p> : null}
      {error ? <p className="rounded-xl bg-wine/20 p-4 text-sm text-white">{error}</p> : null}

      <form className="flex gap-2" onSubmit={searchGuests}>
        <input className="min-w-0 flex-1 rounded-xl border border-white/15 bg-white/5 px-4 text-sm text-white outline-none placeholder:text-white/30" name="search" placeholder="Search name, phone or reference" />
        <button className="rounded-xl border border-white/20 px-4 py-3 text-sm font-semibold disabled:opacity-50" disabled={isSearching} type="submit">{isSearching ? "Searching…" : "Search"}</button>
      </form>
      {matches.length ? (
        <div className="flex flex-col gap-2 rounded-2xl border border-white/10 bg-white/5 p-3">
          {matches.map((match) => (
            <div className="flex items-center justify-between gap-3 rounded-xl bg-black/20 p-3" key={match.invitation_id}>
              <div className="min-w-0">
                <p className="truncate font-semibold">{match.guest_name}</p>
                <p className="truncate text-xs text-white/45">{[match.phone, match.reference, match.table_number ? `Table ${match.table_number}` : null].filter(Boolean).join(" · ")}</p>
              </div>
              <button className="shrink-0 rounded-lg bg-sage px-3 py-2 text-xs font-bold text-ink disabled:opacity-40" disabled={match.admitted || match.status !== "active" || isWorking || !eventIsActive} onClick={() => void admitMatch(match)} type="button">
                {match.admitted ? "Admitted" : match.status !== "active" ? "Cancelled" : "Admit"}
              </button>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}
