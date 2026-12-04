export const TASK_TYPES = ["ASSIGNMENT", "DISCUSSION", "VIDEO"] as const
export type TaskType = (typeof TASK_TYPES)[number]
export const TASK_LABELS = { ASSIGNMENT: "Assignment", DISCUSSION: "Discussion", VIDEO: "Video" }
export const DEFAULT_HOURS = { ASSIGNMENT: 2, DISCUSSION: 1, VIDEO: 0.5 }
export const TYPE_DIFFICULTY = { ASSIGNMENT: "RED", DISCUSSION: "YELLOW", VIDEO: "GREEN" }
export type PersonalEstimates = Record<TaskType, { hours: number; samples: number }>

export function isTaskType(value: unknown): value is TaskType {
  return TASK_TYPES.some((type) => type === value)
}

export function estimateHours(type: TaskType, seconds: number[]) {
  const samples = seconds.filter((value) => Number.isFinite(value) && value >= 60 && value <= 720_000).slice(0, 10)
  const total = samples.reduce((sum, value) => sum + value / 3600, 0)
  return Math.round(((DEFAULT_HOURS[type] * 2 + total) / (2 + samples.length)) * 100) / 100
}

export function trackedSeconds(seconds: number, startedAt: Date | null, now: number) {
  if (!startedAt) return seconds
  return seconds + Math.max(0, Math.floor((now - new Date(startedAt).getTime()) / 1000))
}

export function remainingHours(estimatedHours: number | null, progressPercent: number) {
  if (!Number.isFinite(progressPercent)) return null
  if (progressPercent >= 100) return 0
  if (estimatedHours === null || !Number.isFinite(estimatedHours) || estimatedHours <= 0) return null
  const progress = Math.max(0, progressPercent)
  return estimatedHours * (1 - progress / 100)
}
