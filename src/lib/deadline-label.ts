export function formatDue(date: Date, now: number, timeZone: string) {
  const ms = date.getTime() - now
  if (ms < 0) return { label: `Overdue · ${Math.max(1, Math.ceil(-ms / 86_400_000))}d`, cls: "text-red-600" }
  const calendarDay = (value: Date) => {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(value)
    const field = (name: string) => Number(parts.find((part) => part.type === name)?.value)
    return Date.UTC(field("year"), field("month") - 1, field("day"))
  }
  const days = Math.round((calendarDay(date) - calendarDay(new Date(now))) / 86_400_000)
  if (days === 0) return { label: "Due today", cls: "text-orange-600" }
  if (days === 1) return { label: "Due tomorrow", cls: "text-orange-600" }
  return { label: `${days} days left`, cls: days <= 3 ? "text-orange-600" : "text-slate-500" }
}
