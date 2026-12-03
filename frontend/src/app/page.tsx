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
    <main className="relative min-h-screen overflow-hidden bg-ivory">
      <div className="absolute -left-40 top-24 size-96 rounded-full bg-wine/8 blur-3xl" />
      <div className="absolute -right-28 top-0 size-[30rem] rounded-full bg-gold/12 blur-3xl" />

      <div className="relative mx-auto flex min-h-screen w-full max-w-7xl flex-col px-6 py-7 sm:px-10 lg:px-14">
        <header className="flex items-center justify-between border-b border-ink/10 pb-6">
          <div>
            <p className="font-serif text-xl text-ink">Wedding Guest Access</p>
            <p className="mt-1 text-xs font-semibold tracking-[0.18em] text-gold uppercase">Entrance desk</p>
          </div>
          <Link className="rounded-full border border-ink/15 bg-white/60 px-5 py-2.5 text-sm font-semibold text-ink transition hover:border-wine/30 hover:text-wine" href="/login?area=admin">
            Admin console
          </Link>
        </header>

        <section className="grid flex-1 gap-14 py-12 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:py-16">
          <div className="flex flex-col items-start">
            <div className="inline-flex items-center gap-2 rounded-full border border-sage/20 bg-sage/8 px-4 py-2 text-xs font-bold tracking-[0.14em] text-sage uppercase">
              <span className="size-2 rounded-full bg-sage" />
              Ready for guest arrival
            </div>
            <h1 className="mt-7 max-w-3xl font-serif text-5xl leading-[1.02] tracking-[-0.04em] text-ink sm:text-7xl">
              A smoother welcome at the door.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-8 text-ink/60">
              Scan each invitation with your phone, confirm the guest, and admit them in seconds. No separate scanner or mobile app required.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link className="rounded-xl bg-wine px-7 py-4 font-bold text-white shadow-xl shadow-wine/15 transition hover:-translate-y-0.5 hover:bg-wine/90" href="/login">
                Sign in and start scanning
              </Link>
              <span className="text-sm text-ink/45">Android and iPhone supported</span>
            </div>
            <div className="mt-10 grid w-full max-w-xl grid-cols-3 gap-3 border-t border-ink/10 pt-6">
              <Feature value="01" label="Scan QR" />
              <Feature value="02" label="Verify guest" />
              <Feature value="03" label="Admit once" />
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-md">
            <div className="absolute -inset-5 rotate-3 rounded-[2.5rem] bg-gold/15" />
            <div className="relative rounded-[2.25rem] border border-ink/10 bg-white p-4 shadow-[0_30px_90px_rgba(65,44,35,0.16)]">
              <div className="rounded-[1.75rem] bg-[#f2eee7] p-5">
                <div className="flex items-center justify-between">
                  <div><p className="text-xs font-bold tracking-wider text-sage uppercase">Event active</p><p className="mt-1 text-sm font-semibold text-ink">Main entrance</p></div>
                  <span className="grid size-10 place-items-center rounded-full bg-sage/10 text-sage">●</span>
                </div>
                <div className="relative mt-5 grid aspect-square place-items-center overflow-hidden rounded-2xl bg-ink">
                  <div className="absolute inset-8 rounded-2xl border-2 border-white/70">
                    <span className="absolute -left-0.5 -top-0.5 size-8 border-l-4 border-t-4 border-gold" />
                    <span className="absolute -right-0.5 -top-0.5 size-8 border-r-4 border-t-4 border-gold" />
                    <span className="absolute -bottom-0.5 -left-0.5 size-8 border-b-4 border-l-4 border-gold" />
                    <span className="absolute -bottom-0.5 -right-0.5 size-8 border-b-4 border-r-4 border-gold" />
                  </div>
                  <div className="grid size-24 grid-cols-5 gap-1 rounded-xl bg-white p-3">
                    {[1,0,1,1,1,1,0,0,1,0,1,1,1,0,1,0,1,0,1,0,1,1,1,0,1].map((cell, index) => <span className={cell ? "bg-ink" : "bg-transparent"} key={index} />)}
                  </div>
                </div>
                <p className="mt-5 text-center text-sm font-semibold text-ink">Position the invitation QR inside the frame</p>
                <p className="mt-1 text-center text-xs text-ink/45">Guest details appear before admission</p>
                <div className="mt-5 rounded-xl bg-sage px-5 py-3 text-center text-sm font-bold text-white">Camera ready</div>
              </div>
            </div>
            <div className="absolute -bottom-5 -left-5 rounded-2xl border border-ink/10 bg-white px-4 py-3 shadow-lg"><p className="text-xs text-ink/45">Live attendance</p><p className="mt-1 font-serif text-2xl text-wine">128 admitted</p></div>
          </div>
        </section>
      </div>
    </main>
  );
}

function Feature({ value, label }: { value: string; label: string }) {
  return <div><span className="font-serif text-xl text-gold">{value}</span><p className="mt-1 text-sm font-semibold text-ink/60">{label}</p></div>;
}
