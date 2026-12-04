import { remainingHours } from "./task-estimates"

type PlannedAssignment = {
  id: string
  dueDate: Date
  estimatedHours: number | null
  progressPercent: number
  completed: boolean
}

export type WorkForecast = {
  status: "completed" | "unknown" | "on-track" | "at-risk"
  remainingHours: number | null
  resumeBy: Date | null
  finishAt: Date | null
  reason?: "missing-estimate" | "earlier-estimate" | "invalid-date"
}

export function buildWorkForecasts(assignments: PlannedAssignment[], dailyHours: number, now: number) {
  if (!Number.isFinite(dailyHours) || dailyHours < 0.25 || dailyHours > 24 || !Number.isFinite(now)) {
    throw new Error("Invalid forecast settings")
  }
  const result: Record<string, WorkForecast> = {}
  let cumulativeHours = 0
  let unknownEarlierWork = false
  const ordered = [...assignments].sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime() || a.id.localeCompare(b.id))
  for (const assignment of ordered) {
    const hours = assignment.completed ? 0 : remainingHours(assignment.estimatedHours, assignment.progressPercent)
    const due = new Date(assignment.dueDate).getTime()
    if (hours === 0) {
      result[assignment.id] = { status: "completed", remainingHours: 0, resumeBy: null, finishAt: null }
      continue
    }
    if (hours === null || !Number.isFinite(due)) {
      unknownEarlierWork = true
      result[assignment.id] = { status: "unknown", remainingHours: hours, resumeBy: null, finishAt: null, reason: hours === null ? "missing-estimate" : "invalid-date" }
      continue
    }
    cumulativeHours += hours
    const resumeBy = null
    if (unknownEarlierWork) {
      result[assignment.id] = { status: "unknown", remainingHours: hours, resumeBy, finishAt: null, reason: "earlier-estimate" }
      continue
    }
    const finishAt = new Date(now + cumulativeHours / dailyHours * 86_400_000)
    result[assignment.id] = { status: finishAt.getTime() <= due ? "on-track" : "at-risk", remainingHours: hours, resumeBy, finishAt }
  }
  let latestFinish: number | null = Infinity
  for (const assignment of [...ordered].reverse()) {
    const forecast = result[assignment.id]
    if (forecast.status === "completed") continue
    const due = new Date(assignment.dueDate).getTime()
    if (forecast.remainingHours === null || !Number.isFinite(due)) { latestFinish = null; continue }
    if (latestFinish === null) continue
    const latestStart: number = Math.min(due, latestFinish) - forecast.remainingHours / dailyHours * 86_400_000
    forecast.resumeBy = new Date(latestStart)
    latestFinish = latestStart
  }
  return result
}
