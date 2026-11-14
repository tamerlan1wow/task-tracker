"use client"

import Link from "next/link"

export default function ErrorPage({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <main role="alert" className="max-w-xl mx-auto px-6 py-16">
      <h1 className="text-2xl font-semibold text-slate-900">Could not load this page</h1>
      <p className="mt-3 text-sm text-slate-500">Please check your connection and try again. If the problem continues, contact the operator of this installation.</p>
      <div className="mt-6 flex gap-6 items-center text-sm">
        <button onClick={retry} className="rounded-md bg-blue-600 text-white px-4 py-2">Try again</button>
        <Link href="/dashboard" className="text-blue-600">Dashboard</Link>
        <Link href="/login" className="text-blue-600">Sign in</Link>
      </div>
    </main>
  )
}
