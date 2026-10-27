"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Logo } from "./logo"

export function Header({
  user,
  onSignOut,
}: {
  user?: { name: string; email: string } | null
  onSignOut?: () => void
}) {
  const pathname = usePathname()

  const linkCls = (href: string) =>
    `text-sm transition ${
      pathname === href
        ? "text-blue-600 font-medium"
        : "text-slate-500 hover:text-slate-900"
    }`

  return (
    <header className="border-b border-slate-200 bg-white/80 backdrop-blur sticky top-0 z-30">
      <div className="max-w-6xl mx-auto px-6 h-20 flex items-center justify-between">
        <div className="flex items-center gap-8">
          <Logo size="md" href={user ? "/dashboard" : "/"} />

          {user && (
            <nav className="hidden md:flex items-center gap-6">
              <Link href="/dashboard" className={linkCls("/dashboard")}>
                Dashboard
              </Link>
              <Link href="/calendar" className={linkCls("/calendar")}>
                Calendar
              </Link>
            </nav>
          )}
        </div>

        <nav className="flex items-center gap-6">
          {user ? (
            <>
              <span className="hidden sm:inline text-xs text-slate-400">
                {user.name || user.email}
              </span>
              <button
                onClick={onSignOut}
                className="text-sm text-slate-500 hover:text-blue-600 transition"
              >
                Sign out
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
    </header>
  )
}