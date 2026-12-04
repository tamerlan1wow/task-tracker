"use client"

import { loginWithCredentials } from "@/app/session-actions"
import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Logo } from "@/components/logo"

export default function RegisterPage() {
  const router = useRouter()
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    setError("")

    const fd = new FormData(e.currentTarget)
    const name = fd.get("name") as string
    const email = fd.get("email") as string
    const password = fd.get("password") as string

    try {
      if (new TextEncoder().encode(password).length > 72) {
        setError("Password must be at most 72 UTF-8 bytes. Use fewer characters.")
        return
      }
      const normalizedEmail = email.trim().toLowerCase()
      const res = await fetch("/api/register", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), email: normalizedEmail, password }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => null)
        setError(typeof data?.error === "string" ? data.error : "Registration failed. Please try again.")
        return
      }
      const result = await loginWithCredentials(normalizedEmail, password)
      if (!result || result.error) {
        setError("Account created. Please use the Sign in link below.")
        return
      }
      router.replace("/dashboard")
      router.refresh()
    } catch {
      setError("Could not complete registration. Check your connection and try again. If your account was created, use Sign in below.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="min-h-screen flex items-center justify-center px-4 py-10 bg-cover bg-center bg-no-repeat relative"
      style={{ backgroundImage: "url('/images/login-bg.jpg')" }}
    >
      <div className="absolute inset-0 bg-slate-900/50" />

      <div className="relative w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl p-8 sm:p-10">
        <div className="flex justify-center mb-6">
          <Logo size="lg" href={null} />
        </div>

        <h1 className="text-2xl font-bold text-slate-900 text-center">
          Create your account
        </h1>
        <p className="mt-2 text-sm text-slate-500 text-center">
          Plan your studies with your own courses and tasks.
        </p>

        <p className="mt-4 text-sm text-slate-500">
          Before entering your details, read <Link href="/privacy" className="text-blue-600 hover:text-blue-700 underline">how your data is used</Link>. We store your account and study data to provide your personal planner.
        </p>

        <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-5">
          <div>
            <label htmlFor="register-name" className="mb-2 block text-xs uppercase tracking-wider text-slate-400 font-medium">
              Name
            </label>
            <input
              type="text"
              name="name"
              id="register-name"
              disabled={loading}
              autoComplete="name"
              maxLength={100}
              required
              placeholder="Your name"
              className="w-full h-11 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 transition"
            />
          </div>

          <div>
            <label htmlFor="register-email" className="mb-2 block text-xs uppercase tracking-wider text-slate-400 font-medium">
              Email
            </label>
            <input
              type="email"
              name="email"
              id="register-email"
              disabled={loading}
              autoComplete="email"
              maxLength={254}
              required
              placeholder="you@example.com"
              className="w-full h-11 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 transition"
            />
          </div>

          <div>
            <label htmlFor="register-password" className="mb-2 block text-xs uppercase tracking-wider text-slate-400 font-medium">
              Password
            </label>
            <input
              type="password"
              name="password"
              id="register-password"
              disabled={loading}
              autoComplete="new-password"
              maxLength={72}
              required
              minLength={6}
              placeholder="6 characters or more, up to 72 UTF-8 bytes"
              className="w-full h-11 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 transition"
            />
          </div>

          {error && (
            <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-600">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="h-11 w-full rounded-md bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 shadow-sm shadow-blue-600/20 disabled:opacity-50 transition"
          >
            {loading ? "Creating…" : "Create account"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-500">
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-medium text-blue-600 hover:text-blue-700"
          >
            Sign in
          </Link>
        </p>
      </div>
    </div>
  )
}