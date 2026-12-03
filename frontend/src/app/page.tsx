import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";

export const instant = false;

export default async function Home() {
  const user = await getAuthenticatedUser();
  if (user) {
    const officerAssignment = user.event_assignments.find((assignment) => assignment.role === "access_officer");
    const isAdministrator = user.platform_role === "platform_administrator" || user.event_assignments.some((assignment) => assignment.role === "event_administrator");
    if (!isAdministrator && officerAssignment) redirect(`/admit/${officerAssignment.event_id}`);
    redirect("/admin");
  }

  return (
    <main className="relative flex min-h-screen items-center overflow-hidden bg-ink px-6 py-16 text-white sm:px-10">
      <div className="absolute -left-32 top-16 size-80 rounded-full bg-wine/10 blur-3xl" />
      <div className="absolute -right-20 bottom-0 size-96 rounded-full bg-gold/15 blur-3xl" />

      <section className="relative mx-auto grid w-full max-w-6xl gap-12 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
        <div className="flex flex-col gap-8">
          <div className="flex items-center gap-3 text-xs font-semibold tracking-[0.24em] text-gold uppercase">
            <span className="h-px w-10 bg-gold" />
            Wedding Guest Access
          </div>

          <div className="flex flex-col gap-5">
            <h1 className="max-w-4xl font-serif text-5xl leading-[1.05] tracking-[-0.03em] sm:text-7xl">
              Scan. Verify. Welcome the guest.
            </h1>
            <p className="max-w-2xl text-lg leading-8 text-white/60">
              The fast entrance desk for wedding access officers. Use any phone camera to verify QR invitations and prevent duplicate admission.
            </p>
          </div>

          <div className="flex flex-wrap gap-3 text-sm text-white/70">
            {[
              "Phone camera scanning",
              "One-time admission",
              "Live attendance",
            ].map((feature) => (
              <span
                key={feature}
                className="rounded-full border border-white/10 bg-white/5 px-4 py-2"
              >
                {feature}
              </span>
            ))}
          </div>
        </div>

        <aside className="rounded-3xl border border-white/10 bg-white/5 p-7 shadow-2xl backdrop-blur-xl">
          <p className="text-xs font-semibold tracking-[0.18em] text-gold uppercase">Access officer</p>
          <h2 className="mt-2 font-serif text-3xl">Open the entrance desk</h2>
          <p className="mt-3 text-sm leading-6 text-white/55">Sign in with the officer account assigned to your entrance. Your scanner opens automatically.</p>
          <Link className="mt-7 block rounded-xl bg-sage px-5 py-4 text-center font-bold text-ink" href="/login">Sign in to scan invitations</Link>
          <div className="mt-6 border-t border-white/10 pt-5 text-center"><Link className="text-sm font-semibold text-gold" href="/login?area=admin">Event administrator? Open admin console →</Link></div>
        </aside>
      </section>
    </main>
  );
}
