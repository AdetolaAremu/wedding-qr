"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError, transitionEvent } from "@/lib/browser-api";
import type { EventRecord, EventStatus } from "@/types/events";

type TargetStatus = Exclude<EventStatus, "draft">;

export function LifecycleControls({ event }: { event: EventRecord }) {
  const router = useRouter();
  const [pendingStatus, setPendingStatus] = useState<TargetStatus | null>(null);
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
    if (target === "cancelled" && !window.confirm("Cancel this event? This status is final.")) {
      return;
    }

    setPendingStatus(target);
    setError(null);

    try {
      await transitionEvent(event.id, target);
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
            onClick={() => changeStatus(action.target)}
            type="button"
          >
            {pendingStatus === action.target ? "Updating…" : action.label}
          </button>
        ))}
      </div>
      {error ? <p className="text-sm text-wine">{error}</p> : null}
    </div>
  );
}
