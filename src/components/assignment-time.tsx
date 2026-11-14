"use client"

import { useState, useTransition } from "react"
import { startTimer, pauseTimer, saveActualTime } from "@/app/actions"
import { trackedSeconds } from "@/lib/task-estimates"

type TimeResult = { error?: string; success?: boolean }

export function AssignmentTime({ id, actualSeconds, timerStartedAt, completed, now }: {
  id: string
  actualSeconds: number
  timerStartedAt: Date | null
  completed: boolean
  now: number
}) {
  const [pending, startTransition] = useTransition()
  const [editing, setEditing] = useState(false)
  const [hours, setHours] = useState("")
  const [error, setError] = useState("")
  const seconds = trackedSeconds(actualSeconds, timerStartedAt, now)
  const time = [Math.floor(seconds / 3600), Math.floor((seconds % 3600) / 60), seconds % 60]
    .map((part) => String(part).padStart(2, "0")).join(":")

  function run(operation: () => Promise<TimeResult>) {
    setError("")
    startTransition(async () => {
      try {
        const result = await operation()
        if (result.error) {
          setError(result.error)
          return
        }
        setEditing(false)
      } catch {
        setError("Could not save work time. Please try again.")
      }
    })
  }

  return (
    <div className="mt-3">
      <div className="flex items-center flex-wrap gap-4 text-xs">
        <span className="text-slate-400 tabular-nums">Work time: {time}</span>
        {!completed && (
          <button
            disabled={pending}
            onClick={() => run(() => timerStartedAt ? pauseTimer(id) : startTimer(id))}
            className="text-blue-600 hover:text-blue-700 disabled:opacity-40 transition"
          >{timerStartedAt ? "Pause" : "Start timer"}</button>
        )}
        <button
          disabled={pending}
          onClick={() => {
            setHours(String(Math.round((seconds / 3600) * 100) / 100))
            setError("")
            setEditing(true)
          }}
          className="text-slate-500 hover:text-blue-600 disabled:opacity-40 transition"
        >Edit time</button>
      </div>
      {timerStartedAt && <p className="text-xs text-slate-400 mt-1">Pause the timer when you take a break.</p>}
      {completed && actualSeconds < 60 && <p className="text-xs text-slate-400 mt-1">Add at least 1 minute of actual work time to improve future estimates.</p>}
      {editing && (
        <form className="mt-3 flex items-end gap-2 flex-wrap" onSubmit={(event) => {
          event.preventDefault()
          run(() => saveActualTime(id, Number(hours)))
        }}>
          <div>
            <label htmlFor={`actual-hours-${id}`} className="block text-xs text-slate-500 mb-1">Actual hours</label>
            <input
              id={`actual-hours-${id}`} type="number" min={0} max={200} step="any" required
              value={hours} disabled={pending} onChange={(event) => setHours(event.target.value)}
              className="w-28 h-8 rounded-md border border-slate-200 px-2 text-sm focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20"
            />
          </div>
          <p className="w-full text-xs text-slate-400">Saving replaces the recorded time and stops this timer.</p>
          <button disabled={pending} type="submit" className="h-8 px-3 rounded-md bg-blue-600 text-white text-xs hover:bg-blue-700 disabled:opacity-40">Save time</button>
          <button type="button" onClick={() => setEditing(false)} className="h-8 px-3 text-xs text-slate-500 hover:text-slate-700">Cancel</button>
        </form>
      )}
      {error && <p role="alert" className="mt-2 text-xs text-red-600">{error}</p>}
    </div>
  )
}
