"use client"

import { useMemo, useState, useSyncExternalStore } from "react"
import { logout } from "@/app/session-actions"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { Modal } from "@/components/modal"
import { Header } from "@/components/header"
import { buildWorkForecasts, type WorkForecast as Forecast } from "@/lib/work-forecast"
import { WorkForecast } from "@/components/work-forecast"
import { RemainingTime } from "@/components/remaining-time"
import { AssignmentNotes, type AssignmentNoteData } from "@/components/assignment-notes"
import { useCurrentTime } from "@/hooks/use-current-time"
import { TASK_LABELS, isTaskType } from "@/lib/task-estimates"

type Assignment = {
  id: string
  title: string
  description: string | null
  dueDate: Date
  difficulty: string
  progressPercent: number
  taskType: string
  actualSeconds: number
  estimatedHours: number | null
  recommendedStart: Date | null
  completed: boolean
  notes: AssignmentNoteData[]
  course: { name: string; color: string }
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
]

const DIFFICULTY: Record<
  string,
  { label: string; dot: string; text: string }
> = {
  GREEN: { label: "Light", dot: "bg-green-500", text: "text-green-700" },
  YELLOW: { label: "Medium", dot: "bg-yellow-500", text: "text-yellow-700" },
  RED: { label: "Heavy", dot: "bg-red-500", text: "text-red-700" },
}

function startOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), 1)
}

function addMonths(d: Date, n: number) {
  return new Date(d.getFullYear(), d.getMonth() + n, 1)
}

function isSameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

function dayKey(d: Date) {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
}

const subscribeToClient = () => () => undefined
const getClientReady = () => true
const getServerReady = () => false

// Calendar dates use the browser timezone. Render them only after hydration so
// server-local dates cannot leave a wrong month, task day or Today highlight.
export function CalendarClient(props: Parameters<typeof CalendarBrowser>[0]) {
  const ready = useSyncExternalStore(subscribeToClient, getClientReady, getServerReady)
  if (!ready) return (
    <div className="h-dvh flex flex-col bg-white [&>header]:shrink-0">
      <Header user={props.user} onSignOut={logout} />
      <p role="status" className="max-w-6xl mx-auto px-6 py-8 text-sm text-slate-500">Loading calendar...</p>
    </div>
  )
  return <CalendarBrowser {...props} />
}

function CalendarBrowser({
  user,
  assignments,
  initialNow,
  dailyHours,
}: {
  user: { name: string; email: string }
  assignments: Assignment[]
  initialNow: number
  dailyHours: number
}) {
  const now = useCurrentTime(initialNow)
  const forecasts = buildWorkForecasts(assignments, dailyHours, now)
  const [month, setMonth] = useState(() => startOfMonth(new Date(initialNow)))
  const [expandedDays, setExpandedDays] = useState<Set<string>>(new Set())
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const selected = assignments.find((assignment) => assignment.id === selectedId)

  const today = new Date(now)

  const days = useMemo(() => {
    const first = startOfMonth(month)
    const last = new Date(month.getFullYear(), month.getMonth() + 1, 0)
    const startWeekday = (first.getDay() + 6) % 7 // Monday = 0
    const gridStart = new Date(first)
    gridStart.setDate(gridStart.getDate() - startWeekday)
    const total = Math.ceil((startWeekday + last.getDate()) / 7) * 7
    const arr: Date[] = []
    for (let i = 0; i < total; i++) {
      const d = new Date(gridStart)
      d.setDate(d.getDate() + i)
      arr.push(d)
    }
    return arr
  }, [month])

  const byDay = useMemo(() => {
    const map = new Map<string, Assignment[]>()
    for (const a of assignments) {
      const d = new Date(a.dueDate)
      const k = dayKey(d)
      if (!map.has(k)) map.set(k, [])
      map.get(k)!.push(a)
    }
    return map
  }, [assignments])

  const monthCount = assignments.filter((a) => {
    const d = new Date(a.dueDate)
    return (
      d.getMonth() === month.getMonth() &&
      d.getFullYear() === month.getFullYear()
    )
  }).length

  return (
    <div className="h-dvh flex flex-col bg-white [&>header]:shrink-0">
      <Header user={user} onSignOut={logout} />

      <div className="max-w-6xl w-full mx-auto px-6 py-4 sm:py-6 flex-1 min-h-0 flex flex-col">
        <div className="flex items-center justify-between flex-wrap gap-3 mb-4 shrink-0">
          <div className="flex items-baseline flex-wrap gap-x-4 gap-y-1">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              {MONTHS[month.getMonth()]} {month.getFullYear()}
            </h1>
            <span className="text-xs text-slate-400">
              {monthCount} {monthCount === 1 ? "assignment" : "assignments"}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setMonth(startOfMonth(new Date()))}
              className="text-xs text-blue-600 hover:text-blue-700 font-medium px-3 h-8 rounded-md border border-slate-200 hover:bg-slate-50 transition"
            >
              Today
            </button>
            <button
              onClick={() => setMonth(addMonths(month, -1))}
              className="w-8 h-8 rounded-md border border-slate-200 hover:bg-slate-50 flex items-center justify-center transition"
              aria-label="Previous month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => setMonth(addMonths(month, 1))}
              className="w-8 h-8 rounded-md border border-slate-200 hover:bg-slate-50 flex items-center justify-center transition"
              aria-label="Next month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
        <p className="sm:hidden mb-3 shrink-0 text-xs text-slate-500">Swipe the calendar sideways to read all days.</p>
        <div role="region" aria-label="Monthly calendar" tabIndex={0} className="flex-1 min-h-0 overflow-x-auto rounded-lg border border-slate-200">
        <div className="min-w-[700px] h-full flex flex-col">
          <div className="grid grid-cols-7 shrink-0 bg-slate-50 border-b border-slate-200">
            {WEEKDAYS.map((d) => (
              <div
                key={d}
                className="py-2 px-3 text-xs uppercase tracking-wider text-slate-400 font-medium text-center"
              >
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 flex-1 min-h-0" style={{ gridTemplateRows: "repeat(" + days.length / 7 + ", minmax(0, 1fr))" }}>
            {days.map((day, idx) => {
              const items = byDay.get(dayKey(day)) ?? []
              const isCurrentMonth = day.getMonth() === month.getMonth()
              const isToday = isSameDay(day, today)

              return (
                <div
                  key={idx}
                  className={`min-h-0 flex flex-col overflow-hidden p-2 border-r border-b border-slate-200 [&:nth-child(7n)]:border-r-0 ${
                    isCurrentMonth ? "bg-white" : "bg-slate-50/50"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5 shrink-0">
                    <span
                      className={`text-xs font-medium ${
                        isToday
                          ? "w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center"
                          : isCurrentMonth
                          ? "text-slate-700"
                          : "text-slate-300"
                      }`}
                    >
                      {day.getDate()}
                    </span>
                    {items.length > 0 && (
                      <span className="text-[10px] text-slate-400">
                        {items.length}
                      </span>
                    )}
                  </div>

                  <div className="space-y-0.5 min-h-0 overflow-y-auto">
                    {(expandedDays.has(dayKey(day)) ? items : items.slice(0, 3)).map((a) => {
                      const diff =
                        DIFFICULTY[a.difficulty] ?? DIFFICULTY.GREEN
                      return (
                        <button
                          key={a.id}
                          onClick={() => setSelectedId(a.id)}
                          className="w-full text-left flex items-center gap-1.5 px-1.5 py-0.5 rounded hover:bg-slate-100 transition group"
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${diff.dot}`}
                          />
                          <span
                            className={`text-[11px] truncate ${
                              a.progressPercent >= 100
                                ? "line-through text-slate-400"
                                : "text-slate-700 group-hover:text-slate-900"
                            }`}
                          >
                            {a.title}
                          </span>
                        </button>
                      )
                    })}
                    {items.length > 3 && (
                      <button
                        aria-expanded={expandedDays.has(dayKey(day))}
                        aria-label={`${expandedDays.has(dayKey(day)) ? "Show fewer assignments" : `Show ${items.length - 3} more assignments`} for ${day.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}`}
                        onClick={() => setExpandedDays((current) => {
                          const next = new Set(current)
                          if (next.has(dayKey(day))) next.delete(dayKey(day)); else next.add(dayKey(day))
                          return next
                        })}
                        className="text-[11px] text-blue-600 pl-3 py-1 hover:underline"
                      >
                        {expandedDays.has(dayKey(day)) ? "Show fewer" : `+${items.length - 3} more`}
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 sm:gap-x-6 mt-3 shrink-0 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-green-500" />
            Light
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-yellow-500" />
            Medium
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-red-500" />
            Heavy
          </div>
          <span className="text-slate-300">·</span>
          <span>Click any assignment to see full details</span>
        </div>
      </div>

      {selected && (
        <AssignmentDetail
          assignment={selected}
          forecast={forecasts[selected.id]}
          now={now}
          onClose={() => setSelectedId(null)}
        />
      )}
    </div>
  )
}


function AssignmentDetail({
  assignment,
  forecast,
  now,
  onClose,
}: {
  assignment: Assignment
  forecast: Forecast
  now: number
  onClose: () => void
}) {
  const diff = DIFFICULTY[assignment.difficulty] ?? DIFFICULTY.GREEN
  const due = new Date(assignment.dueDate)
  const isDone = assignment.progressPercent >= 100
  const isOverdue = due.getTime() < now && !isDone
  const recommended = assignment.recommendedStart
    ? new Date(assignment.recommendedStart)
    : null

  return (
    <Modal onClose={onClose} label={assignment.title}>
        <div className="px-6 pt-6 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2 text-xs text-slate-400 mb-2">
            <span
              className="w-1.5 h-1.5 rounded-full"
              style={{ background: assignment.course.color }}
            />
            <span>{assignment.course.name}</span>
            <span>·</span>
            <span className={diff.text}>{diff.label}</span>
          </div>
          <h2
            className={`text-lg font-semibold ${
              isDone ? "line-through text-slate-400" : "text-slate-900"
            }`}
          >
            {assignment.title}
          </h2>
          {assignment.description && (
            <p className="mt-2 text-sm text-slate-500 leading-relaxed">
              {assignment.description}
            </p>
          )}
        </div>
        <div className="px-6 py-5 space-y-4">
          <Row label="Status">
            <StatusBadge isDone={isDone} isOverdue={isOverdue} />
          </Row>

          <Row label="Due date">
            <span className="text-sm text-slate-900">
              {due.toLocaleDateString("en-US", {
                weekday: "short",
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </span>
            <span className="text-sm text-slate-400 ml-2">
              {due.toLocaleTimeString("en-US", {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          </Row>

          {recommended && !isDone && (
            <Row label="Initial start">
              <span className="text-sm text-blue-600">
                {recommended.toLocaleDateString("en-US", {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                })}
              </span>
            </Row>
          )}

          <Row label="Type">
            <span className="text-sm text-slate-900">{isTaskType(assignment.taskType) ? TASK_LABELS[assignment.taskType] : "Assignment"}</span>
          </Row>
          <Row label="Work time">
            <span className="text-sm text-slate-900">{(assignment.actualSeconds / 3600).toFixed(2)} h recorded</span>
          </Row>
          <Row label="Difficulty">
            <span className={`text-sm ${diff.text}`}>{diff.label}</span>
          </Row>

          {assignment.estimatedHours != null && (
            <Row label="Estimated time">
              <span className="text-sm text-slate-900">
                ~{assignment.estimatedHours} h
              </span>
            </Row>
          )}

          <Row label="Remaining">
            <RemainingTime estimatedHours={assignment.estimatedHours} progressPercent={assignment.progressPercent} className="text-sm" />
            <WorkForecast forecast={forecast} started={assignment.progressPercent > 0 || assignment.actualSeconds > 0} />
          </Row>

          <AssignmentNotes assignmentId={assignment.id} notes={assignment.notes} />

          <Row label="Progress">
            <div className="flex items-center gap-3 w-full">
              <div className="flex-1 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className={`h-full transition-all ${
                    isDone ? "bg-green-500" : "bg-blue-600"
                  }`}
                  style={{ width: `${assignment.progressPercent}%` }}
                />
              </div>
              <span className="text-xs text-slate-500 tabular-nums w-10 text-right">
                {assignment.progressPercent}%
              </span>
            </div>
          </Row>
        </div>
        <div className="px-6 pb-6">
          <button
            onClick={onClose}
            className="w-full h-10 rounded-md border border-slate-200 bg-white text-sm text-slate-700 hover:bg-slate-50 transition"
          >
            Close
          </button>
        </div>
    </Modal>
  )
}

function Row({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="grid grid-cols-[110px_1fr] gap-3 items-center">
      <span className="text-xs uppercase tracking-wider text-slate-400 font-medium">
        {label}
      </span>
      <div className="flex items-center">{children}</div>
    </div>
  )
}

function StatusBadge({
  isDone,
  isOverdue,
}: {
  isDone: boolean
  isOverdue: boolean
}) {
  if (isDone)
    return (
      <span className="text-sm text-green-600 inline-flex items-center gap-1.5">
        <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
        Completed
      </span>
    )
  if (isOverdue)
    return (
      <span className="text-sm text-red-600 inline-flex items-center gap-1.5">
        <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
        Overdue
      </span>
    )
  return (
    <span className="text-sm text-blue-600 inline-flex items-center gap-1.5">
      <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
      Active
    </span>
  )
}