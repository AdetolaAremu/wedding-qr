import { connection } from "next/server";

export const instant = false;

type ApiHealth = {
  service: string;
  status: "ok";
};

async function getApiHealth(): Promise<ApiHealth | null> {
  const apiUrl = process.env.API_URL ?? "http://localhost:8000";

  try {
    const response = await fetch(`${apiUrl}/api/v1/health`, {
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    });

    if (!response.ok) {
      return null;
    }

    const payload = (await response.json()) as { data: ApiHealth };

    return payload.data;
  } catch {
    return null;
  }
}

export default async function Home() {
  await connection();
  const apiHealth = await getApiHealth();
  const isApiOnline = apiHealth?.status === "ok";

  return (
    <main className="relative flex min-h-screen items-center overflow-hidden px-6 py-16 sm:px-10">
      <div className="absolute -left-32 top-16 size-80 rounded-full bg-wine/10 blur-3xl" />
      <div className="absolute -right-20 bottom-0 size-96 rounded-full bg-gold/15 blur-3xl" />

      <section className="relative mx-auto grid w-full max-w-6xl gap-12 lg:grid-cols-[1.4fr_0.6fr] lg:items-end">
        <div className="flex flex-col gap-8">
          <div className="flex items-center gap-3 text-xs font-semibold tracking-[0.24em] text-wine uppercase">
            <span className="h-px w-10 bg-gold" />
            Wedding Guest Access
          </div>

          <div className="flex flex-col gap-5">
            <h1 className="max-w-4xl font-serif text-5xl leading-[1.05] tracking-[-0.03em] text-ink sm:text-7xl">
              A gracious welcome, with every guest accounted for.
            </h1>
            <p className="max-w-2xl text-lg leading-8 text-ink/65">
              Create personal invitations, manage your guest list, and keep
              venue admission smooth from one secure workspace.
            </p>
          </div>

          <div className="flex flex-wrap gap-3 text-sm text-ink/70">
            {[
              "Personal QR invitations",
              "One-time admission",
              "Live attendance",
            ].map((feature) => (
              <span
                key={feature}
                className="rounded-full border border-ink/10 bg-white/55 px-4 py-2 shadow-sm backdrop-blur"
              >
                {feature}
              </span>
            ))}
          </div>
        </div>

        <aside className="rounded-3xl border border-white/70 bg-white/65 p-6 shadow-[0_24px_80px_rgba(57,40,30,0.12)] backdrop-blur-xl">
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-col gap-1">
              <p className="text-xs font-semibold tracking-[0.18em] text-ink/45 uppercase">
                Foundation status
              </p>
              <h2 className="font-serif text-2xl text-ink">System connection</h2>
            </div>
            <span
              className={`mt-1 size-3 rounded-full ${
                isApiOnline
                  ? "bg-sage shadow-[0_0_0_6px_rgba(102,116,91,0.12)]"
                  : "bg-gold shadow-[0_0_0_6px_rgba(185,141,74,0.12)]"
              }`}
            />
          </div>

          <div className="mt-8 border-t border-ink/10 pt-5">
            <p className="text-sm font-medium text-ink">
              {isApiOnline ? "Laravel API connected" : "Laravel API unavailable"}
            </p>
            <p className="mt-1 text-sm leading-6 text-ink/55">
              {isApiOnline
                ? `${apiHealth.service} is ready for requests.`
                : "Start the backend server to complete the local connection."}
            </p>
          </div>
        </aside>
      </section>
    </main>
  );
}
