export function computeStart(due: Date, hours: number | null, dailyHours: number) {
  if (hours === null) return null
  if (!Number.isFinite(due.getTime()) || !Number.isFinite(hours) || hours <= 0 || !Number.isFinite(dailyHours) || dailyHours < 0.25 || dailyHours > 24) {
    throw new Error("Invalid planning values")
  }
  const days = Math.ceil(hours / dailyHours)
  return new Date(due.getTime() - days * 86_400_000)
}
