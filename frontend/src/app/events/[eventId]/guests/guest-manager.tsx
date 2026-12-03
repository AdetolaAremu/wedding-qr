"use client";

import { FormEvent, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { ApiError, cancelInvitee, generateInvitation, regenerateInvitation, saveInvitee } from "@/lib/browser-api";
import type { GeneratedInvitation } from "@/lib/browser-api";
import type { Invitee, InviteePagination } from "@/types/invitees";

export function GuestManager({
  eventId,
  eventName,
  coupleNames,
  eventDate,
  eventVenue,
  invitees,
  pagination,
  initialFilters,
}: {
  eventId: number;
  eventName: string;
  coupleNames: string;
  eventDate: string;
  eventVenue: string;
  invitees: Invitee[];
  pagination: InviteePagination;
  initialFilters: Record<string, string | undefined>;
}) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingId, setPendingId] = useState<number | null>(null);
  const [editing, setEditing] = useState<Invitee | null>(null);
  const [card, setCard] = useState<{ guest: Invitee; invitation: GeneratedInvitation; image: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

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
    if (!window.confirm(`Cancel ${invitee.full_name}'s invitation? This cannot be undone.`)) return;
    setPendingId(invitee.id);
    setError(null);
    try {
      await cancelInvitee(eventId, invitee.id);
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
      const image = await createAccessCardImage(eventName, coupleNames, eventDate, eventVenue, invitee, qr);
      setCard({ guest: invitee, invitation, image });
      router.refresh();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Unable to generate the invitation.");
    } finally {
      setPendingId(null);
    }
  }

  async function regenerateCard() {
    if (!card || !window.confirm("Regenerate this QR code? The previous QR will stop working immediately.")) return;
    setPendingId(card.guest.id);
    try {
      const invitation = await regenerateInvitation(eventId, card.invitation.id);
      const qr = await QRCode.toDataURL(invitation.token, { errorCorrectionLevel: "H", margin: 2, width: 720 });
      const image = await createAccessCardImage(eventName, coupleNames, eventDate, eventVenue, card.guest, qr);
      setCard({ ...card, invitation, image });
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
          <input className={`${inputClass} min-w-48 flex-1`} defaultValue={initialFilters.search} name="search" placeholder="Name, phone or reference" />
          <input className={inputClass} defaultValue={initialFilters.category} name="category" placeholder="Category" />
          <input className={inputClass} defaultValue={initialFilters.table_number} name="table_number" placeholder="Table" />
          <select className={inputClass} defaultValue={initialFilters.status ?? ""} name="status">
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <button className="rounded-xl border border-ink/15 px-4 text-sm font-semibold text-ink" type="submit">Search</button>
        </form>

        {invitees.length ? invitees.map((invitee) => (
          <article className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-ink/10 bg-white/65 p-5" key={invitee.id}>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-ink">{invitee.full_name}</h3>
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${invitee.status === "active" ? "bg-sage/10 text-sage" : "bg-wine/10 text-wine"}`}>{invitee.status}</span>
              </div>
              <p className="mt-1 text-sm text-ink/50">
                {[invitee.phone, invitee.category, invitee.table_number ? `Table ${invitee.table_number}` : null, invitee.invitation?.reference].filter(Boolean).join(" · ") || "No additional details"}
              </p>
            </div>
            <div className="flex gap-2">
              {invitee.status === "active" ? (
                <button className="rounded-lg bg-ink px-3 py-2 text-sm font-semibold text-white disabled:opacity-50" disabled={pendingId === invitee.id} onClick={() => showInvitation(invitee)} type="button">
                  {pendingId === invitee.id ? "Preparing…" : invitee.invitation ? "View card" : "Generate card"}
                </button>
              ) : null}
              <button className="rounded-lg border border-ink/15 px-3 py-2 text-sm font-semibold text-ink/60" onClick={() => setEditing(invitee)} type="button">Edit</button>
              {invitee.status === "active" ? (
                <button className="rounded-lg border border-wine/20 px-3 py-2 text-sm font-semibold text-wine disabled:opacity-50" disabled={pendingId === invitee.id} onClick={() => cancel(invitee)} type="button">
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
          <section className="w-full max-w-4xl rounded-3xl border border-[#d7c28f] bg-[#fbf5f2] p-6 shadow-2xl sm:p-8" onClick={(event) => event.stopPropagation()}>
            <p className="mb-4 text-center font-serif text-sm italic text-[#66745b]">Access card preview</p>
            <Image
              alt={`Access card for ${card.guest.full_name}`}
              className="h-auto w-full rounded-xl"
              height={680}
              src={card.image}
              unoptimized
              width={1400}
            />
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <a className="rounded-xl bg-[#536246] px-4 py-3 text-sm font-semibold text-white" download={`access-card-${card.guest.id}.png`} href={card.image}>Download access card</a>
              <button className="rounded-xl border border-[#d7c28f] px-4 py-3 text-sm font-semibold text-[#536246]" onClick={() => void regenerateCard()} type="button">Regenerate</button>
              <button className="rounded-xl border border-[#d9d2c8] px-4 py-3 text-sm font-semibold text-[#514841]" onClick={() => setCard(null)} type="button">Close</button>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}

async function createAccessCardImage(
  eventName: string,
  coupleNames: string,
  eventDate: string,
  eventVenue: string,
  guest: Invitee,
  qr: string,
): Promise<string> {
  const canvas = document.createElement("canvas");
  canvas.width = 1400;
  canvas.height = 680;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Unable to create the access card image.");

  const background = context.createLinearGradient(0, 0, canvas.width, canvas.height);
  background.addColorStop(0, "#fbf3f2");
  background.addColorStop(1, "#fffdfa");
  context.fillStyle = background;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = "#d4bd80";
  context.lineWidth = 2;
  context.strokeRect(42, 42, canvas.width - 84, canvas.height - 84);
  context.strokeStyle = "#e7dcbf";
  context.lineWidth = 1;
  context.strokeRect(54, 54, canvas.width - 108, canvas.height - 108);

  context.textAlign = "center";
  context.fillStyle = "#66745b";
  context.font = "italic 30px Georgia";
  context.fillText("WEDDING ACCESS CARD", 490, 120);
  context.font = "italic 26px Georgia";
  context.fillText("Celebrating", 490, 170);
  context.fillStyle = "#3d4935";
  fitCardText(context, coupleNames, 490, 235, 770, 57, 34, "Georgia", "normal");
  context.strokeStyle = "#d4bd80";
  context.beginPath();
  context.moveTo(250, 270);
  context.lineTo(730, 270);
  context.stroke();
  context.fillStyle = "#66745b";
  fitCardText(context, eventName, 490, 310, 770, 30, 22, "Georgia", "italic");
  context.font = "24px Georgia";
  context.fillText(eventDate, 490, 350);
  fitCardText(context, eventVenue, 490, 385, 770, 24, 18, "Georgia");
  context.font = "600 21px Arial";
  context.fillText("HONOURED GUEST", 490, 445);
  context.fillStyle = "#332a28";
  fitCardText(context, guest.full_name, 490, 500, 770, 48, 30, "Georgia", "italic");

  context.fillStyle = "#ffffff";
  context.fillRect(940, 150, 350, 350);
  context.strokeStyle = "#d4bd80";
  context.lineWidth = 2;
  context.strokeRect(940, 150, 350, 350);

  const qrImage = new window.Image();
  qrImage.src = qr;
  await qrImage.decode();
  context.drawImage(qrImage, 958, 168, 314, 314);

  context.textAlign = "center";
  context.fillStyle = "#66745b";
  context.font = "italic 23px Georgia";
  context.fillText("Scan for entry", 1115, 535);
  context.fillText("Please present this card at the entrance", 490, 592);

  return canvas.toDataURL("image/png");
}

function fitCardText(
  context: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  fontSize: number,
  minFontSize: number,
  fontFamily = "Arial",
  fontStyle = "normal",
) {
  let size = fontSize;
  context.font = `${fontStyle} ${size}px ${fontFamily}`;
  while (context.measureText(text).width > maxWidth && size > minFontSize) {
    size -= 2;
    context.font = `${fontStyle} ${size}px ${fontFamily}`;
  }
  context.fillText(text, x, y, maxWidth);
}
