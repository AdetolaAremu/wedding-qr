"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError, login } from "@/lib/browser-api";

export function LoginForm() {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    const formData = new FormData(event.currentTarget);

    try {
      await login({
        email: String(formData.get("email") ?? ""),
        password: String(formData.get("password") ?? ""),
        remember: formData.get("remember") === "on",
      });
      router.replace("/events");
      router.refresh();
    } catch (caughtError) {
      const message =
        caughtError instanceof ApiError
          ? (caughtError.errors.email?.[0] ?? caughtError.message)
          : "Unable to sign in. Please try again.";
      setError(message);
      setIsSubmitting(false);
    }
  }

  return (
    <form className="flex flex-col gap-5" onSubmit={handleSubmit}>
      <div className="flex flex-col gap-2">
        <label className="text-sm font-semibold text-ink" htmlFor="email">
          Email address
        </label>
        <input
          autoComplete="email"
          className="h-12 rounded-xl border border-ink/15 bg-white/80 px-4 text-ink outline-none transition focus:border-wine focus:ring-4 focus:ring-wine/10"
          id="email"
          name="email"
          placeholder="you@example.com"
          required
          type="email"
        />
      </div>

      <div className="flex flex-col gap-2">
        <label className="text-sm font-semibold text-ink" htmlFor="password">
          Password
        </label>
        <input
          autoComplete="current-password"
          className="h-12 rounded-xl border border-ink/15 bg-white/80 px-4 text-ink outline-none transition focus:border-wine focus:ring-4 focus:ring-wine/10"
          id="password"
          name="password"
          required
          type="password"
        />
      </div>

      <label className="flex items-center gap-3 text-sm text-ink/65">
        <input
          className="size-4 accent-wine"
          name="remember"
          type="checkbox"
        />
        Keep me signed in on this device
      </label>

      {error ? (
        <p
          aria-live="polite"
          className="rounded-xl border border-wine/15 bg-wine/5 px-4 py-3 text-sm text-wine"
          role="alert"
        >
          {error}
        </p>
      ) : null}

      <button
        className="mt-1 h-12 rounded-xl bg-wine px-5 font-semibold text-white shadow-lg shadow-wine/20 transition hover:bg-wine/90 disabled:cursor-not-allowed disabled:opacity-60"
        disabled={isSubmitting}
        type="submit"
      >
        {isSubmitting ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
