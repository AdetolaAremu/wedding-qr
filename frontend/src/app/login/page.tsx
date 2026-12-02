import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";
import { LoginForm } from "./login-form";

export const instant = false;

export default async function LoginPage() {
  if (await getAuthenticatedUser()) {
    redirect("/events");
  }

  return (
    <main className="relative grid min-h-screen overflow-hidden bg-ivory lg:grid-cols-[1.05fr_0.95fr]">
      <section className="relative hidden overflow-hidden bg-ink p-14 text-ivory lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -left-32 top-24 size-96 rounded-full bg-wine/50 blur-3xl" />
        <div className="absolute -right-20 bottom-0 size-80 rounded-full bg-gold/25 blur-3xl" />
        <Link
          className="relative text-xs font-semibold tracking-[0.24em] uppercase"
          href="/"
        >
          Wedding Guest Access
        </Link>
        <div className="relative flex max-w-xl flex-col gap-5">
          <p className="text-sm tracking-[0.18em] text-gold uppercase">
            Thoughtful hospitality
          </p>
          <h1 className="font-serif text-6xl leading-[1.05] tracking-[-0.03em]">
            Every arrival deserves a gracious welcome.
          </h1>
          <p className="max-w-lg text-lg leading-8 text-ivory/65">
            Manage invitations, officers, and venue admission from one secure
            place.
          </p>
        </div>
        <p className="relative text-sm text-ivory/45">
          Secure access for event administrators and admission officers.
        </p>
      </section>

      <section className="flex items-center justify-center px-6 py-14 sm:px-12">
        <div className="flex w-full max-w-md flex-col gap-8">
          <div className="flex flex-col gap-3">
            <Link
              className="text-xs font-semibold tracking-[0.2em] text-wine uppercase lg:hidden"
              href="/"
            >
              Wedding Guest Access
            </Link>
            <h2 className="font-serif text-4xl text-ink">Welcome back</h2>
            <p className="leading-7 text-ink/60">
              Sign in with the account assigned to your events.
            </p>
          </div>
          <LoginForm />
        </div>
      </section>
    </main>
  );
}
