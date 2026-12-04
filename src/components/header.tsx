"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useState } from "react"
import { Logo } from "./logo"
import { NotificationCenter } from "./notification-center"

export function Header({
  user,
  onSignOut,
}: {
  user?: { name: string; email: string } | null
  onSignOut?: () => void | Promise<void>
}) {
  const pathname = usePathname()
  const router = useRouter()
  const [signingOut, setSigningOut] = useState(false)
  const [error, setError] = useState("")
  async function handleSignOut() {
    setSigningOut(true)
    setError("")
    try {
      await onSignOut?.()
      router.replace("/login")
      router.refresh()
    } catch { setError("Could not sign out. Check your connection and try again.") }
    finally { setSigningOut(false) }
  }

  const linkCls = (href: string) =>
    `text-sm transition ${
      pathname === href
        ? "text-blue-600 font-medium"
        : "text-slate-500 hover:text-slate-900"
    }`

  return (
    <header className="border-b border-slate-200 bg-white/80 backdrop-blur sticky top-0 z-30">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between">
        <div className="flex items-center gap-8">
          <Logo size="md" href={user ? "/dashboard" : "/"} />

          {user && (
            <nav aria-label="Main" className="hidden md:flex items-center gap-6">
              <Link href="/dashboard" aria-current={pathname === "/dashboard" ? "page" : undefined} className={linkCls("/dashboard")}>
                Dashboard
              </Link>
              <Link href="/calendar" aria-current={pathname === "/calendar" ? "page" : undefined} className={linkCls("/calendar")}>
                Calendar
              </Link>
              <Link href="/privacy" className={linkCls("/privacy")}>Privacy</Link>
            </nav>
          )}
        </div>

        <nav className="flex items-center gap-3 sm:gap-6" aria-label="Account">
          {user ? (
            <>
              <NotificationCenter key={user.email} />
              <span className="hidden sm:inline text-xs text-slate-400">
                {user.name || user.email}
              </span>
              <button
                onClick={() => void handleSignOut()}
                disabled={signingOut}
                className="text-sm text-slate-500 hover:text-blue-600 transition"
              >
                {signingOut ? "Signing out…" : "Sign out"}
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="text-sm text-slate-500 hover:text-blue-600 transition"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className="h-10 px-5 inline-flex items-center rounded-md bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 shadow-sm shadow-blue-600/20 transition"
              >
                Get started
              </Link>
            </>
          )}
        </nav>
      </div>
      {error && <p role="alert" className="px-4 pb-3 text-xs text-red-600">{error}</p>}
      {user && (
        <nav aria-label="Mobile main" className="flex md:hidden items-center gap-6 px-4 pb-4">
          <Link href="/dashboard" aria-current={pathname === "/dashboard" ? "page" : undefined} className={linkCls("/dashboard")}>Dashboard</Link>
          <Link href="/calendar" aria-current={pathname === "/calendar" ? "page" : undefined} className={linkCls("/calendar")}>Calendar</Link>
          <Link href="/privacy" className={linkCls("/privacy")}>Privacy</Link>
        </nav>
      )}
    </header>
  )
}