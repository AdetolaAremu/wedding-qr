"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError, transitionEvent } from "@/lib/browser-api";
import type { EventRecord, EventStatus } from "@/types/events";
import { ConfirmDialog } from "@/components/confirm-dialog";

type TargetStatus = Exclude<EventStatus, "draft">;

export function LifecycleControls({ event }: { event: EventRecord }) {
  const router = useRouter();
  const [pendingStatus, setPendingStatus] = useState<TargetStatus | null>(null);
  const [confirmation, setConfirmation] = useState<TargetStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  const actions: Array<{ label: string; target: TargetStatus; tone: string }> = [];

  if (event.status === "draft") {
    actions.push({ label: "Activate event", target: "active", tone: "bg-sage text-white" });
    actions.push({ label: "Cancel event", target: "cancelled", tone: "border border-wine/20 text-wine" });
  }

  if (event.status === "active") {
    actions.push({ label: "Complete event", target: "completed", tone: "bg-ink text-white" });
    actions.push({ label: "Cancel event", target: "cancelled", tone: "border border-wine/20 text-wine" });
  }

  async function changeStatus(target: TargetStatus) {
    setPendingStatus(target);
    setError(null);

    try {
      await transitionEvent(event.id, target);
      setConfirmation(null);
      router.refresh();
    } catch (caughtError) {
      setError(caughtError instanceof ApiError ? caughtError.message : "Unable to update the event status.");
    } finally {
      setPendingStatus(null);
    }
  }

  if (actions.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-3">
        {actions.map((action) => (
          <button
            className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:opacity-50 ${action.tone}`}
            disabled={pendingStatus !== null}
            key={action.target}
            onClick={() => setConfirmation(action.target)}
            type="button"
          >
            {pendingStatus === action.target ? "Updating…" : action.label}
          </button>
        ))}
      </div>
      {error ? <p className="text-sm text-wine">{error}</p> : null}
      <ConfirmDialog
        busy={pendingStatus !== null}
        confirmLabel={confirmation === "active" ? "Activate event" : confirmation === "completed" ? "Complete event" : "Cancel event"}
        description={confirmation === "active" ? "Access officers will immediately be able to verify invitations and admit guests. Confirm that invitations and officer assignments are ready." : confirmation === "completed" ? "Admissions will stop and the event will be marked complete. This lifecycle change is final." : "Admissions will stop and the event will be cancelled. This lifecycle change is final and cannot be undone."}
        onCancel={() => setConfirmation(null)}
        onConfirm={() => { if (confirmation) void changeStatus(confirmation); }}
        open={confirmation !== null}
        title={confirmation === "active" ? "Activate this event?" : confirmation === "completed" ? "Complete this event?" : "Cancel this event?"}
        tone={confirmation === "cancelled" ? "danger" : "primary"}
      />
    </div>
  );
}
