"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError, createEvent, updateEvent } from "@/lib/browser-api";
import type { EventInput, EventRecord } from "@/types/events";

type EventFormProps = {
  event?: EventRecord;
};

function dateTimeLocalValue(value?: string): string {
  if (!value) {
    return "";
  }

  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60_000;

  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

export function EventForm({ event }: EventFormProps) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [message, setMessage] = useState<string | null>(null);

  async function handleSubmit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    setIsSubmitting(true);
    setErrors({});
    setMessage(null);

    const formData = new FormData(formEvent.currentTarget);
    const capacityValue = String(formData.get("capacity") ?? "").trim();
    const startsAt = String(formData.get("starts_at") ?? "");
    const input: EventInput = {
      name: String(formData.get("name") ?? ""),
      couple_names: String(formData.get("couple_names") ?? ""),
      starts_at: new Date(startsAt).toISOString(),
      timezone: String(formData.get("timezone") ?? "Africa/Lagos"),
      venue: String(formData.get("venue") ?? ""),
      capacity: capacityValue ? Number(capacityValue) : null,
    };

    try {
      const savedEvent = event
        ? await updateEvent(event.id, input)
        : await createEvent(input);
      router.replace(`/admin/events/${savedEvent.id}`);
      router.refresh();
    } catch (caughtError) {
      if (caughtError instanceof ApiError) {
        setErrors(caughtError.errors);
        setMessage(caughtError.message);
      } else {
        setMessage("Unable to save this event. Please try again.");
      }
      setIsSubmitting(false);
    }
  }

  function fieldError(field: string) {
    return errors[field]?.[0] ?? null;
  }

  const inputClassName =
    "h-12 rounded-xl border border-ink/15 bg-white px-4 text-ink outline-none transition focus:border-wine focus:ring-4 focus:ring-wine/10";

  return (
    <form className="flex flex-col gap-6" onSubmit={handleSubmit}>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field error={fieldError("name")} label="Event name" name="name">
          <input
            className={inputClassName}
            defaultValue={event?.name}
            id="name"
            name="name"
            placeholder="Ada & Tunde Wedding"
            required
          />
        </Field>
        <Field
          error={fieldError("couple_names")}
          label="Couple names"
          name="couple_names"
        >
          <input
            className={inputClassName}
            defaultValue={event?.couple_names}
            id="couple_names"
            name="couple_names"
            placeholder="Ada & Tunde"
            required
          />
        </Field>
      </div>

      <Field error={fieldError("venue")} label="Venue" name="venue">
        <input
          className={inputClassName}
          defaultValue={event?.venue}
          id="venue"
          name="venue"
          placeholder="The Grand Hall, Lagos"
          required
        />
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field error={fieldError("starts_at")} label="Date and time" name="starts_at">
          <input
            className={inputClassName}
            defaultValue={dateTimeLocalValue(event?.starts_at)}
            id="starts_at"
            name="starts_at"
            required
            type="datetime-local"
          />
        </Field>
        <Field error={fieldError("timezone")} label="Timezone" name="timezone">
          <select
            className={inputClassName}
            defaultValue={event?.timezone ?? "Africa/Lagos"}
            id="timezone"
            name="timezone"
          >
            <option value="Africa/Lagos">West Africa Time — Lagos</option>
            <option value="Europe/London">London</option>
            <option value="America/New_York">New York</option>
          </select>
        </Field>
      </div>

      <Field
        error={fieldError("capacity")}
        hint="Optional. This does not automatically admit extra guests."
        label="Venue capacity"
        name="capacity"
      >
        <input
          className={inputClassName}
          defaultValue={event?.capacity ?? ""}
          id="capacity"
          min="1"
          name="capacity"
          placeholder="500"
          type="number"
        />
      </Field>

      {message && Object.keys(errors).length === 0 ? (
        <p className="rounded-xl border border-wine/15 bg-wine/5 px-4 py-3 text-sm text-wine">
          {message}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-3 border-t border-ink/10 pt-6">
        <button
          className="rounded-xl bg-wine px-6 py-3 font-semibold text-white shadow-lg shadow-wine/15 transition hover:bg-wine/90 disabled:opacity-60"
          disabled={isSubmitting}
          type="submit"
        >
          {isSubmitting ? "Saving…" : event ? "Save changes" : "Create event"}
        </button>
        <button
          className="rounded-xl px-5 py-3 font-semibold text-ink/55 transition hover:bg-ink/5 hover:text-ink"
          onClick={() => router.back()}
          type="button"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

function Field({
  children,
  error,
  hint,
  label,
  name,
}: {
  children: React.ReactNode;
  error: string | null;
  hint?: string;
  label: string;
  name: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      <label className="text-sm font-semibold text-ink" htmlFor={name}>
        {label}
      </label>
      {children}
      {error ? <p className="text-sm text-wine">{error}</p> : null}
      {hint && !error ? <p className="text-xs text-ink/45">{hint}</p> : null}
    </div>
  );
}
