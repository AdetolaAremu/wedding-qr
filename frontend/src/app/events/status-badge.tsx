import type { EventStatus } from "@/types/events";

const styles: Record<EventStatus, string> = {
  draft: "bg-gold/10 text-gold",
  active: "bg-sage/10 text-sage",
  completed: "bg-ink/8 text-ink/60",
  cancelled: "bg-wine/8 text-wine/70",
};

export function StatusBadge({ status }: { status: EventStatus }) {
  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold tracking-wide capitalize ${styles[status]}`}
    >
      {status}
    </span>
  );
}
