import { remainingHours } from "@/lib/task-estimates"

export function RemainingTime({ estimatedHours, progressPercent, className = "text-xs" }: {
  estimatedHours: number | null
  progressPercent: number
  className?: string
}) {
  const hours = remainingHours(estimatedHours, progressPercent)
  const label = hours === null ? "Add an estimate"
    : hours === 0 ? "Completed"
    : hours < 0.01 ? "<0.01 h remaining"
    : `~${Number(hours.toFixed(2))} h remaining`

  return (
    <span className={`${className} ${hours === 0 ? "text-green-600" : "text-slate-500"}`}>
      {label}
    </span>
  )
}
