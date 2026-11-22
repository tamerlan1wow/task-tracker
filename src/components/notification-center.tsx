"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { Bell } from "lucide-react"

type Reminder = {
  id: string
  readAt: string | null
  scheduledFor: string
  assignment: { id: string; title: string; dueDate: string; course: { name: string } }
}
type Inbox = { notifications: Reminder[]; unreadCount: number }

export function NotificationCenter() {
  const [open, setOpen] = useState(false)
  const [inbox, setInbox] = useState<Inbox>({ notifications: [], unreadCount: 0 })
  const [error, setError] = useState("")
  const [loaded, setLoaded] = useState(false)
  const [busy, setBusy] = useState(false)
  const container = useRef<HTMLDivElement>(null)
  const requestVersion = useRef(0)
  const mutating = useRef(false)
  const router = useRouter()

  const request = useCallback(async (method: "POST" | "PATCH" | "DELETE", body?: { id?: string; all?: boolean }) => {
    if (method === "POST" && mutating.current) return true
    if (method !== "POST") mutating.current = true
    const version = ++requestVersion.current
    try {
      const response = await fetch("/api/notifications", {
        method, cache: "no-store", headers: { "Content-Type": "application/json" },
        ...(body ? { body: JSON.stringify(body) } : {}),
      })
      if (!response.ok) throw new Error("Could not load notifications.")
      const data: Inbox = await response.json()
      if (version === requestVersion.current) { setInbox(data); setLoaded(true); setError("") }
      return true
    } catch {
      if (version === requestVersion.current) setError("Could not load notifications. Please try again.")
      return false
    } finally { if (method !== "POST") mutating.current = false }
  }, [])

  useEffect(() => {
    const refresh = () => { if (document.visibilityState === "visible") void request("POST") }
    const initialRefresh = window.setTimeout(refresh, 0)
    const timer = window.setInterval(refresh, 60_000)
    window.addEventListener("focus", refresh)
    document.addEventListener("visibilitychange", refresh)
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !container.current?.contains(event.target)) setOpen(false)
    }
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false) }
    document.addEventListener("pointerdown", closeOutside)
    document.addEventListener("keydown", escape)
    return () => {
      window.clearTimeout(initialRefresh)
      window.clearInterval(timer)
      window.removeEventListener("focus", refresh)
      document.removeEventListener("visibilitychange", refresh)
      document.removeEventListener("pointerdown", closeOutside)
      document.removeEventListener("keydown", escape)
    }
  }, [request])

  async function updateInbox(method: "PATCH" | "DELETE", body: { id?: string; all?: boolean }) {
    setBusy(true)
    const success = await request(method, body)
    setBusy(false)
    return success
  }

  async function openAssignment(notification: Reminder) {
    if (!notification.readAt && !(await updateInbox("PATCH", { id: notification.id }))) return
    setOpen(false)
    const target = `assignment-${notification.assignment.id}`
    router.push(`/dashboard#${target}`)
    window.dispatchEvent(new CustomEvent("show-assignment", { detail: target }))
  }

  return (
    <div ref={container} className="relative">
      <button
        type="button" aria-label="Notifications" aria-expanded={open}
        onClick={() => { setOpen(!open); if (!open) void request("POST") }}
        className="relative w-9 h-9 rounded-md border border-slate-200 text-slate-500 hover:text-blue-600 hover:bg-slate-50 flex items-center justify-center transition"
      >
        <Bell className="w-4 h-4" />
        {inbox.unreadCount > 0 && <span aria-label={`${inbox.unreadCount} unread notifications`} className="absolute -top-2 -right-2 min-w-4 h-4 px-1 rounded-full bg-blue-600 text-white text-[10px] leading-4 text-center">{inbox.unreadCount > 99 ? "99+" : inbox.unreadCount}</span>}
      </button>
      {open && (
        <section aria-label="Notifications panel" className="fixed left-6 right-6 top-28 w-auto sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-3 sm:w-80 max-w-[calc(100vw-3rem)] rounded-lg border border-slate-200 bg-white shadow-xl z-50">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-slate-900">Notifications</h2>
            <div className="flex items-center justify-end gap-3">
              {inbox.unreadCount > 0 && <button disabled={busy} onClick={() => void updateInbox("PATCH", { all: true })} className="text-xs text-blue-600 hover:text-blue-700 disabled:opacity-40">Mark all read</button>}
              {inbox.notifications.length > 0 && <button disabled={busy} onClick={() => void updateInbox("DELETE", { all: true })} className="text-xs text-red-500 hover:text-red-600 disabled:opacity-40">Delete all</button>}
            </div>
          </div>
          <div className="max-h-80 overflow-y-auto">
            {!loaded && !error && <p role="status" className="p-4 text-sm text-slate-400">Loading notifications...</p>}
            {loaded && !error && inbox.notifications.length === 0 && <p className="p-4 text-sm text-slate-400">No start reminders right now.</p>}
            <ul className="divide-y divide-slate-100">
              {inbox.notifications.map((notification) => (
                <li key={notification.id} className={`p-4 ${notification.readAt ? "bg-white" : "bg-blue-50/50"}`}>
                  <button disabled={busy} onClick={() => void openAssignment(notification)} aria-label={`Open ${notification.assignment.title}`} className="text-left w-full text-sm font-medium text-slate-900 hover:text-blue-600 break-words disabled:opacity-40">Start {notification.assignment.title}</button>
                  <p className="text-xs text-slate-500 mt-1 break-words">{notification.assignment.course.name}</p>
                  <p className="text-xs text-slate-400 mt-1">Recommended start: {new Date(notification.scheduledFor).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</p>
                  {!notification.readAt ? <button disabled={busy} onClick={() => void updateInbox("PATCH", { id: notification.id })} className="text-xs text-blue-600 hover:text-blue-700 mt-2 disabled:opacity-40">Mark as read</button> : <p className="text-xs text-slate-400 mt-2">Read</p>}
                  <button disabled={busy} onClick={() => void updateInbox("DELETE", { id: notification.id })} aria-label={`Delete notification for ${notification.assignment.title}`} className="block text-xs text-red-500 hover:text-red-600 mt-2 disabled:opacity-40">Delete</button>
                </li>
              ))}
            </ul>
          </div>
          {error && <div className="p-4 border-t border-slate-100"><p role="alert" className="text-xs text-red-600">{error}</p><button onClick={() => void request("POST")} className="text-xs text-blue-600 mt-2">Retry</button></div>}
        </section>
      )}
    </div>
  )
}
