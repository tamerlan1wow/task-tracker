"use client"
import { useState, useTransition } from "react"
import { saveDailyHours } from "@/app/actions"
export function StudyTimeSettings({ dailyHours }: { dailyHours: number }) {
  const [hours, setHours] = useState(String(dailyHours))
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState("")
  const [saved, setSaved] = useState(false)
  const value = Number(hours)
  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    setSaved(false)
    startTransition(async () => {
      try {
        const result = await saveDailyHours(value)
        if (result.error) {
          setError(result.error)
          return
        }
        setSaved(true)
      } catch {
        setError("Could not save study time. Please try again.")
      }
    })
  }
  return (
    <form onSubmit={save} className="mt-8 border-t border-slate-200 pt-6">
      <h2 className="text-xs uppercase tracking-wider text-slate-400 font-medium mb-4">Study time</h2>
      <label htmlFor="daily-hours" className="block text-sm text-slate-700 mb-2">Hours per day</label>
      <div className="flex gap-2">
        <input
          id="daily-hours"
          type="number"
          min={0.25}
          max={24}
          step="any"
          required
          value={hours}
          disabled={pending}
          onChange={(event) => {
            setHours(event.target.value)
            setSaved(false)
            setError("")
          }}
          className="w-full min-w-0 h-9 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 transition"
        />
        <button
          type="submit"
          aria-label="Save study time"
          disabled={pending || !hours || !Number.isFinite(value) || value < 0.25 || value > 24 || value === dailyHours}
          className="h-9 px-4 rounded-md bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-30 transition"
        >Save</button>
      </div>
      <p className="text-xs text-slate-400 mt-2 leading-relaxed">Used to plan the start date of each assignment. Saving updates your existing assignments.</p>
      {error && <p role="alert" className="text-xs text-red-600 mt-2">{error}</p>}
      {saved && <p role="status" className="text-xs text-green-600 mt-2">Study time saved.</p>}
    </form>
  )
}
