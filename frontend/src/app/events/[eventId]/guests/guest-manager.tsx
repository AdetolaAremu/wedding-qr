"use client";

import { FormEvent, useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { ApiError, cancelInvitee, generateInvitation, regenerateInvitation, saveInvitee } from "@/lib/browser-api";
import type { GeneratedInvitation } from "@/lib/browser-api";
import type { Invitee, InviteePagination } from "@/types/invitees";
import { ConfirmDialog } from "@/components/confirm-dialog";

export function GuestManager({
  eventId,
  invitees,
  pagination,
  initialFilters,
}: {
  eventId: number;
  invitees: Invitee[];
  pagination: InviteePagination;
  initialFilters: Record<string, string | undefined>;
}) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingId, setPendingId] = useState<number | null>(null);
  const [editing, setEditing] = useState<Invitee | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Invitee | null>(null);
  const [confirmRegeneration, setConfirmRegeneration] = useState(false);
  const [card, setCard] = useState<{ guest: Invitee; invitation: GeneratedInvitation; image: string; pdf: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [searchValue, setSearchValue] = useState(initialFilters.search ?? "");

  useEffect(() => {
    const value = searchValue.trim();
    if (value === (initialFilters.search ?? "").trim()) return;

    const timer = window.setTimeout(() => {
      const params = new URLSearchParams();
      Object.entries(initialFilters).forEach(([key, filterValue]) => {
        if (filterValue && key !== "search" && key !== "page") params.set(key, filterValue);
      });
      if (value) params.set("search", value);
      router.replace(`/admin/events/${eventId}/guests${params.size ? `?${params.toString()}` : ""}`);
    }, 1_000);

    return () => window.clearTimeout(timer);
  }, [eventId, initialFilters, router, searchValue]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setError(null);
    const form = event.currentTarget;
    const data = new FormData(form);

    try {
      await saveInvitee(eventId, {
        full_name: String(data.get("full_name") ?? ""),
        phone: String(data.get("phone") ?? ""),
        category: String(data.get("category") ?? ""),
        table_number: String(data.get("table_number") ?? ""),
        plus_one: data.get("plus_one") === "yes",
      }, editing?.id);
      form.reset();
      setEditing(null);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof ApiError ? Object.values(caught.errors)[0]?.[0] ?? caught.message : "Unable to save guest.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function cancel(invitee: Invitee) {
    setPendingId(invitee.id);
    setError(null);
    try {
      await cancelInvitee(eventId, invitee.id);
      setCancelTarget(null);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Unable to update guest.");
    } finally {
      setPendingId(null);
    }
  }

  async function showInvitation(invitee: Invitee) {
    setPendingId(invitee.id);
    setError(null);
    try {
      const invitation = await generateInvitation(eventId, invitee.id);
      const qr = await QRCode.toDataURL(invitation.token, {
        errorCorrectionLevel: "H",
        margin: 2,
        width: 720,
      });
      const image = await createInvitationImage(qr, `Dear ${invitee.full_name}`, invitee.table_number);
      const pdf = await createInvitationPdf(image);
      setCard({ guest: invitee, invitation, image, pdf });
      router.refresh();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Unable to generate the invitation.");
    } finally {
      setPendingId(null);
    }
  }

  async function regenerateCard() {
    if (!card) return;
    setPendingId(card.guest.id);
    try {
      const invitation = await regenerateInvitation(eventId, card.invitation.id);
      const qr = await QRCode.toDataURL(invitation.token, { errorCorrectionLevel: "H", margin: 2, width: 720 });
      const image = await createInvitationImage(qr, `Dear ${card.guest.full_name}`, card.guest.table_number);
      const pdf = await createInvitationPdf(image);
      setCard({ ...card, invitation, image, pdf });
      setConfirmRegeneration(false);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Unable to regenerate this invitation.");
    } finally {
      setPendingId(null);
    }
  }

  function filter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const params = new URLSearchParams();
    for (const field of ["search", "status", "category", "table_number"]) {
      const value = String(data.get(field) ?? "").trim();
      if (value) params.set(field, value);
    }
    router.push(`/admin/events/${eventId}/guests${params.size ? `?${params.toString()}` : ""}`);
  }

  function goToPage(page: number) {
    const params = new URLSearchParams();
    Object.entries(initialFilters).forEach(([key, value]) => {
      if (value && key !== "page") params.set(key, value);
    });
    params.set("page", String(page));
    router.push(`/admin/events/${eventId}/guests?${params.toString()}`);
  }

  const inputClass = "h-11 rounded-xl border border-ink/15 bg-white px-3 text-sm outline-none focus:border-wine focus:ring-4 focus:ring-wine/10";

  return (
    <div className="grid gap-8 lg:grid-cols-[0.75fr_1.25fr]">
      <form className="flex h-fit flex-col gap-4 rounded-2xl border border-ink/10 bg-white/65 p-6" onSubmit={submit}>
        <div>
          <h2 className="font-serif text-2xl text-ink">{editing ? "Edit guest" : "Add guest"}</h2>
          <p className="mt-2 text-sm leading-6 text-ink/50">Name is required. Guests may share the same name, so include distinguishing details where possible.</p>
        </div>
        <input className={inputClass} name="full_name" defaultValue={editing?.full_name ?? ""} key={`name-${editing?.id ?? "new"}`} placeholder="Full name" required />
        <input className={inputClass} name="phone" defaultValue={editing?.phone ?? ""} key={`phone-${editing?.id ?? "new"}`} placeholder="Phone number" />
        <input className={inputClass} name="category" defaultValue={editing?.category ?? ""} key={`category-${editing?.id ?? "new"}`} placeholder="Category, e.g. Family" />
        <input className={inputClass} name="table_number" defaultValue={editing?.table_number ?? ""} key={`table-${editing?.id ?? "new"}`} placeholder="Table number" />
        <select className={inputClass} defaultValue={editing?.plus_one ? "yes" : "no"} key={`plus-one-${editing?.id ?? "new"}`} name="plus_one"><option value="no">Plus one: No</option><option value="yes">Plus one: Yes</option></select>
        {error ? <p className="text-sm text-wine">{error}</p> : null}
        <div className="flex gap-3">
          <button className="flex-1 rounded-xl bg-wine px-4 py-3 font-semibold text-white disabled:opacity-50" disabled={isSubmitting} type="submit">
            {isSubmitting ? "Saving…" : editing ? "Save changes" : "Add guest"}
          </button>
          {editing ? (
            <button className="rounded-xl border border-ink/15 px-4 py-3 font-semibold text-ink/60" onClick={() => setEditing(null)} type="button">Cancel</button>
          ) : null}
        </div>
      </form>

      <section className="flex min-w-0 flex-col gap-4">
        <form className="flex flex-wrap gap-3" onSubmit={filter}>
          <input className={`${inputClass} min-w-48 flex-1`} name="search" onChange={(event) => setSearchValue(event.target.value)} placeholder="Name, phone or reference" value={searchValue} />
          <input className={inputClass} defaultValue={initialFilters.category} name="category" placeholder="Category" />
          <input className={inputClass} defaultValue={initialFilters.table_number} name="table_number" placeholder="Table" />
          <select className={inputClass} defaultValue={initialFilters.status ?? ""} name="status">
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <button className="rounded-xl border border-ink/15 px-4 text-sm font-semibold text-ink" type="submit">Apply filters</button>
        </form>

        {invitees.length ? invitees.map((invitee) => (
          <article className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-ink/10 bg-white/65 p-5" key={invitee.id}>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-ink">{invitee.full_name}{invitee.plus_one ? " +1" : ""}</h3>
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${invitee.status === "active" ? "bg-sage/10 text-sage" : "bg-wine/10 text-wine"}`}>{invitee.status}</span>
              </div>
              <p className="mt-1 text-sm text-ink/50">
                {[invitee.phone, invitee.category, invitee.table_number ? `Table ${invitee.table_number}` : null, invitee.invitation?.reference].filter(Boolean).join(" · ") || "No additional details"}
              </p>
            </div>
            <div className="flex gap-2">
              {invitee.status === "active" ? (
                <button className="rounded-lg bg-ink px-3 py-2 text-sm font-semibold text-white disabled:opacity-50" disabled={pendingId === invitee.id} onClick={() => showInvitation(invitee)} type="button">
                  {pendingId === invitee.id ? "Preparing…" : invitee.invitation ? "View invitation" : "Generate invitation"}
                </button>
              ) : null}
              <button className="rounded-lg border border-ink/15 px-3 py-2 text-sm font-semibold text-ink/60" onClick={() => setEditing(invitee)} type="button">Edit</button>
              {invitee.status === "active" ? (
                <button className="rounded-lg border border-wine/20 px-3 py-2 text-sm font-semibold text-wine disabled:opacity-50" disabled={pendingId === invitee.id} onClick={() => setCancelTarget(invitee)} type="button">
                  {pendingId === invitee.id ? "Cancelling…" : "Cancel guest"}
                </button>
              ) : null}
            </div>
          </article>
        )) : (
          <div className="rounded-2xl border border-dashed border-ink/20 p-8 text-center text-ink/50">No guests match this view.</div>
        )}
        {pagination.last_page > 1 ? (
          <div className="flex items-center justify-between border-t border-ink/10 pt-4 text-sm text-ink/55">
            <span>{pagination.total} guests · Page {pagination.current_page} of {pagination.last_page}</span>
            <div className="flex gap-2">
              <button className="rounded-lg border border-ink/15 px-3 py-2 disabled:opacity-40" disabled={pagination.current_page <= 1} onClick={() => goToPage(pagination.current_page - 1)} type="button">Previous</button>
              <button className="rounded-lg border border-ink/15 px-3 py-2 disabled:opacity-40" disabled={pagination.current_page >= pagination.last_page} onClick={() => goToPage(pagination.current_page + 1)} type="button">Next</button>
            </div>
          </div>
        ) : null}
      </section>

      {card ? (
        <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-ink/70 p-5" onClick={() => setCard(null)} role="presentation">
          <section className="w-full max-w-lg rounded-3xl border border-[#d7c28f] bg-[#fbf5f2] p-5 shadow-2xl sm:p-7" onClick={(event) => event.stopPropagation()}>
            <p className="mb-4 text-center font-serif text-sm italic text-[#66745b]">Personalized invitation preview</p>
            <Image
              alt={`Wedding invitation for ${card.guest.full_name}`}
              className="h-auto w-full rounded-xl"
              height={1280}
              src={card.image}
              unoptimized
              width={906}
            />
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <a className="rounded-xl bg-[#536246] px-4 py-3 text-sm font-semibold text-white" download={`wedding-invitation-${card.guest.id}.pdf`} href={card.pdf}>Download PDF</a>
              <button className="rounded-xl border border-[#d7c28f] px-4 py-3 text-sm font-semibold text-[#536246]" onClick={() => setConfirmRegeneration(true)} type="button">Regenerate</button>
              <button className="rounded-xl border border-[#d9d2c8] px-4 py-3 text-sm font-semibold text-[#514841]" onClick={() => setCard(null)} type="button">Close</button>
            </div>
          </section>
        </div>
      ) : null}
      <ConfirmDialog busy={cancelTarget ? pendingId === cancelTarget.id : false} confirmLabel="Cancel invitation" description={cancelTarget ? `${cancelTarget.full_name}'s invitation will stop working immediately and the guest can no longer be admitted. This cannot be undone.` : ""} onCancel={() => setCancelTarget(null)} onConfirm={() => { if (cancelTarget) void cancel(cancelTarget); }} open={cancelTarget !== null} title="Cancel this guest?" tone="danger" />
      <ConfirmDialog busy={card ? pendingId === card.guest.id : false} confirmLabel="Regenerate QR" description="The current QR code will stop working immediately. Only the newly generated invitation can be used for admission." onCancel={() => setConfirmRegeneration(false)} onConfirm={() => void regenerateCard()} open={confirmRegeneration} title="Regenerate this QR code?" tone="danger" />
    </div>
  );
}

async function createInvitationImage(
  qr: string,
  guestLabel: string,
  tableNumber: string | null,
): Promise<string> {
  const scale = 2;
  const canvas = document.createElement("canvas");
  canvas.width = 906 * scale;
  canvas.height = 1280 * scale;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Unable to create the invitation image.");

  const backgroundImage = new window.Image();
  backgroundImage.src = "/image.png";
  await backgroundImage.decode();
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.filter = "contrast(1.08) saturate(1.04)";
  context.drawImage(backgroundImage, 0, 0, canvas.width, canvas.height);
  context.filter = "none";
  context.fillStyle = "#3d4935";
  context.font = "700 48px Arial";
  context.textAlign = "center";
  context.fillText(guestLabel.slice(0, 48), 453 * scale, 92 * scale, 620 * scale);

  const qrImage = new window.Image();
  qrImage.src = qr;
  await qrImage.decode();
  context.drawImage(qrImage, 60 * scale, 983 * scale, 92 * scale, 92 * scale);

  if (tableNumber) {
    const pillX = 60 * scale;
    const pillY = 1081 * scale;
    const pillWidth = 92 * scale;
    const pillHeight = 21 * scale;
    context.fillStyle = "#3d562a";
    context.beginPath();
    context.roundRect(pillX, pillY, pillWidth, pillHeight, pillHeight / 2);
    context.fill();
    context.fillStyle = "#ffffff";
    context.font = "700 16px Arial";
    context.fillText(`TABLE ${tableNumber.toUpperCase()}`, pillX + pillWidth / 2, pillY + 28, pillWidth - 12);
  }

  return canvas.toDataURL("image/png");
}

async function createInvitationPdf(image: string): Promise<string> {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ format: "a4", orientation: "portrait", unit: "mm", compress: true });
  pdf.addImage(image, "PNG", 0, 0, 210, 297, undefined, "FAST");

  return pdf.output("datauristring");
}
