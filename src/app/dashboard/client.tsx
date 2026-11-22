"use client"

import { useEffect, useState, useTransition } from "react"
import { logout } from "@/app/session-actions"
import { Modal } from "@/components/modal"
import { Header } from "@/components/header"
import { StudyTimeSettings } from "@/components/study-time-settings"
import { AssignmentTime } from "@/components/assignment-time"
import { buildWorkForecasts, type WorkForecast as Forecast } from "@/lib/work-forecast"
import { WorkForecast } from "@/components/work-forecast"
import { formatDue } from "@/lib/deadline-label"
import { RemainingTime } from "@/components/remaining-time"
import { AssignmentNotes, type AssignmentNoteData } from "@/components/assignment-notes"
import { TASK_TYPES, TASK_LABELS, TYPE_DIFFICULTY, isTaskType, type PersonalEstimates, type TaskType } from "@/lib/task-estimates"
import { useCurrentTime } from "@/hooks/use-current-time"
import { useTimeZone } from "@/hooks/use-time-zone"
import {
  createCourse,
  updateCourse,
  createAssignment,
  updateAssignment,
  updateProgress,
  deleteAssignment,
  deleteCourse,
} from "@/app/actions"

type Course = { id: string; name: string; color: string }

type Assignment = {
  id: string
  courseId: string
  title: string
  description: string | null
  dueDate: Date
  difficulty: string
  progressPercent: number
  estimatedHours: number | null
  taskType: string
  autoEstimate: boolean
  actualSeconds: number
  timerStartedAt: Date | null
  completed: boolean
  notes: AssignmentNoteData[]
  recommendedStart: Date | null
  course: { name: string; color: string }
}

type Filter = "all" | "active" | "overdue" | "done"

const DIFFICULTY: Record<string, { label: string; stripe: string; text: string }> = {
  GREEN: { label: "Light", stripe: "bg-green-500", text: "text-green-700" },
  YELLOW: { label: "Medium", stripe: "bg-yellow-500", text: "text-yellow-700" },
  RED: { label: "Heavy", stripe: "bg-red-500", text: "text-red-700" },
}

export function DashboardClient({
  user,
  courses,
  assignments,
  initialNow,
  dailyHours,
  estimates,
}: {
  user: { name: string; email: string }
  courses: Course[]
  assignments: Assignment[]
  initialNow: number
  dailyHours: number
  estimates: PersonalEstimates
}) {
  const now = useCurrentTime(initialNow, assignments.some((task) => task.timerStartedAt) ? 1000 : 60_000)
  const forecasts = buildWorkForecasts(assignments, dailyHours, now)
  const [pending, startTransition] = useTransition()
  const [actionError, setActionError] = useState("")
  const [retryAction, setRetryAction] = useState<(() => Promise<{ error?: string }>) | null>(null)
  function runAction(action: () => Promise<{ error?: string }>) {
    setActionError("")
    setRetryAction(null)
    startTransition(async () => {
      try {
        const result = await action()
        if (result.error) { setActionError(result.error); setRetryAction(() => action) }
      } catch {
        setActionError("Could not save this change. Check your connection and try again.")
        setRetryAction(() => action)
      }
    })
  }
  const [filter, setFilter] = useState<Filter>("all")
  const [courseFilter, setCourseFilter] = useState("")
  const selectedCourse = courses.some((course) => course.id === courseFilter) ? courseFilter : ""
  const [courseDialogOpen, setCourseDialogOpen] = useState(false)
  const [editingCourse, setEditingCourse] = useState<Course | null>(null)
  const [assignmentDialogOpen, setAssignmentDialogOpen] = useState(false)
  const [editingAssignment, setEditingAssignment] = useState<Assignment | null>(null)

  useEffect(() => {
    let scrollTimer: number | undefined
    const reveal = (event?: Event) => {
      const target = event instanceof CustomEvent && typeof event.detail === "string" ? event.detail : window.location.hash.slice(1)
      if (!target.startsWith("assignment-")) return
      setFilter("all")
      setCourseFilter("")
      window.clearTimeout(scrollTimer)
      scrollTimer = window.setTimeout(() => document.getElementById(target)?.scrollIntoView({ block: "center", behavior: "smooth" }), 0)
    }
    const initial = window.setTimeout(reveal, 0)
    window.addEventListener("hashchange", reveal)
    window.addEventListener("show-assignment", reveal)
    return () => {
      window.clearTimeout(initial)
      window.clearTimeout(scrollTimer)
      window.removeEventListener("hashchange", reveal)
      window.removeEventListener("show-assignment", reveal)
    }
  }, [])

  const visible = assignments.filter((a) => {
    if (selectedCourse && a.courseId !== selectedCourse) return false
    const isDone = a.progressPercent >= 100
    const isOverdue = new Date(a.dueDate).getTime() < now && !isDone
    if (filter === "done") return isDone
    if (filter === "overdue") return isOverdue
    if (filter === "active") return !isDone && !isOverdue
    return true
  })

  const stats = {
    total: assignments.length,
    active: assignments.filter((a) => a.progressPercent < 100).length,
    overdue: assignments.filter(
      (a) => new Date(a.dueDate).getTime() < now && a.progressPercent < 100
    ).length,
    done: assignments.filter((a) => a.progressPercent >= 100).length,
  }

  return (
    <div className="min-h-screen bg-white">
      <Header user={user} onSignOut={logout} />

      <div className="max-w-6xl mx-auto px-6">
        <section className="grid grid-cols-2 md:grid-cols-4 border-b border-slate-200">
          <Stat label="Total" value={stats.total} />
          <Stat label="Active" value={stats.active} border accent="text-blue-600" />
          <Stat label="Overdue" value={stats.overdue} border accent="text-red-600" />
          <Stat label="Completed" value={stats.done} border accent="text-green-600" />
        </section>

        {actionError && <div role="alert" className="mt-5 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-600">
          {actionError} {retryAction && <button disabled={pending} onClick={() => runAction(retryAction)} className="ml-2 underline disabled:opacity-40">Try again</button>}
        </div>}
        <main className="grid md:grid-cols-[240px_1fr] gap-10 py-8">
          <aside>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xs uppercase tracking-wider text-slate-400 font-medium">
                Courses
              </h2>
              <button
                onClick={() => {
                  setEditingCourse(null)
                  setCourseDialogOpen(true)
                }}
                className="text-xs text-blue-600 hover:text-blue-700 font-medium transition"
              >
                + Add
              </button>
            </div>

            {courses.length === 0 ? (
              <p className="text-sm text-slate-400 leading-relaxed">
                No courses yet.
              </p>
            ) : (
              <ul className="space-y-1">
                {courses.map((c) => (
                  <li
                    key={c.id}
                    className="group flex items-center gap-2.5 py-1.5"
                  >
                    <span
                      className="w-2 h-2 rounded-full flex-shrink-0"
                      style={{ background: c.color }}
                    />
                    <span className="text-sm text-slate-700 flex-1 truncate">
                      {c.name}
                    </span>
                    <button
                      className="text-xs text-slate-400 hover:text-blue-600 transition disabled:opacity-40"
                      disabled={pending}
                      onClick={() => {
                        setEditingCourse(c)
                        setCourseDialogOpen(true)
                      }}
                      aria-label={`Edit ${c.name}`}
                    >
                      Edit
                    </button>
                    <button
                      className="text-xs text-slate-400 hover:text-red-600 transition disabled:opacity-40"
                      disabled={pending}
                      onClick={() => runAction(() => deleteCourse(c.id))}
                      aria-label={`Delete ${c.name}`}
                    >
                      Delete
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <StudyTimeSettings dailyHours={dailyHours} />
          </aside>

          <section>
            <div className="flex items-center justify-between flex-wrap gap-3 mb-6">
              <div className="flex gap-6">
                {(["all", "active", "overdue", "done"] as Filter[]).map((f) => (
                  <button
                    key={f}
                    onClick={() => setFilter(f)}
                    className={`text-sm pb-1 border-b-2 transition ${
                      filter === f
                        ? "border-blue-600 text-blue-600 font-medium"
                        : "border-transparent text-slate-400 hover:text-slate-700"
                    }`}
                  >
                    {f === "all" && "All"}
                    {f === "active" && "Active"}
                    {f === "overdue" && "Overdue"}
                    {f === "done" && "Completed"}
                  </button>
                ))}
              </div>

              <button
                disabled={courses.length === 0}
                onClick={() => {
                  setEditingAssignment(null)
                  setAssignmentDialogOpen(true)
                }}
                className="h-9 px-4 rounded-md bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 shadow-sm shadow-blue-600/20 disabled:opacity-30 disabled:cursor-not-allowed disabled:shadow-none transition"
              >
                New assignment
              </button>
            </div>

            <div className="mb-5 max-w-full">
              <label htmlFor="course-filter" className="sr-only">Filter by course</label>
              <select
                id="course-filter"
                value={selectedCourse}
                onChange={(event) => setCourseFilter(event.target.value)}
                className="h-9 max-w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 transition"
              >
                <option value="">All courses</option>
                {courses.map((course) => (
                  <option key={course.id} value={course.id}>{course.name}</option>
                ))}
              </select>
            </div>
            {visible.length === 0 ? (
              <div className="border border-dashed border-slate-200 rounded-lg py-16 text-center">
                <p className="text-sm text-slate-400">
                  {courses.length === 0
                    ? "Add a course to get started."
                    : "Nothing here."}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {visible.map((a) => (
                  <AssignmentRow
                    key={a.id}
                    assignment={a}
                    forecast={forecasts[a.id]}
                    now={now}
                    pending={pending}
                    onEdit={() => {
                      setEditingAssignment(a)
                      setAssignmentDialogOpen(true)
                    }}
                    onProgress={(p) =>
                      runAction(() => updateProgress(a.id, p))
                    }
                    onDelete={() =>
                      runAction(() => deleteAssignment(a.id))
                    }
                  />
                ))}
              </div>
            )}
          </section>
        </main>
      </div>

      {courseDialogOpen && (
        <CourseDialog
          open
          onOpenChange={setCourseDialogOpen}
          course={editingCourse}
        />
      )}
      {assignmentDialogOpen && (
        <AssignmentDialog
          open
          onOpenChange={setAssignmentDialogOpen}
          courses={courses}
          assignment={editingAssignment}
          estimates={estimates}
        />
      )}
    </div>
  )
}

function Stat({
  label,
  value,
  border,
  accent,
}: {
  label: string
  value: number
  border?: boolean
  accent?: string
}) {
  return (
    <div className={`py-6 ${border ? "md:border-l border-slate-200 md:pl-6" : ""}`}>
      <p className="text-xs uppercase tracking-wider text-slate-400 font-medium">
        {label}
      </p>
      <p
        className={`mt-1 text-3xl font-semibold tabular-nums tracking-tight ${
          accent ?? "text-slate-900"
        }`}
      >
        {value}
      </p>
    </div>
  )
}

function AssignmentRow({
  assignment,
  forecast,
  now,
  pending,
  onEdit,
  onProgress,
  onDelete,
}: {
  assignment: Assignment
  forecast: Forecast
  now: number
  pending: boolean
  onEdit: () => void
  onProgress: (percent: number) => void
  onDelete: () => void
}) {
  const timeZone = useTimeZone()
  const diff = DIFFICULTY[assignment.difficulty] ?? DIFFICULTY.GREEN
  const due = formatDue(new Date(assignment.dueDate), now, timeZone)
  const isDone = assignment.progressPercent >= 100

  return (
    <div id={`assignment-${assignment.id}`} className="relative py-5 group scroll-mt-28">
      <div className={`absolute left-0 top-5 bottom-5 w-px ${diff.stripe}`} />

      <div className="pl-5">
        <div className="flex flex-col sm:flex-row items-start justify-between gap-3 sm:gap-6">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400">
              <span
                className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                style={{ background: assignment.course.color }}
              />
              <span className="truncate">{assignment.course.name}</span>
              <span>·</span>
              <span>{isTaskType(assignment.taskType) ? TASK_LABELS[assignment.taskType] : "Assignment"}</span>
              <span>·</span>
              <span className={diff.text}>{diff.label}</span>
              {assignment.estimatedHours != null && (
                <>
                  <span>·</span>
                  <span>~{assignment.estimatedHours}h</span>
                </>
              )}
            </div>

            <h3
              className={`mt-1 text-[15px] font-medium ${
                isDone ? "line-through text-slate-400" : "text-slate-900"
              }`}
            >
              {assignment.title}
            </h3>

            {assignment.description && (
              <p className="mt-1 text-sm text-slate-500 leading-relaxed">
                {assignment.description}
              </p>
            )}

            <div className="mt-3 flex items-center gap-3">
              <div className="flex-1 h-1 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className={`h-full transition-all ${
                    isDone ? "bg-green-500" : "bg-blue-600"
                  }`}
                  style={{ width: `${assignment.progressPercent}%` }}
                />
              </div>
              <span className="text-xs text-slate-400 tabular-nums w-10 text-right">
                {assignment.progressPercent}%
              </span>
            </div>
            <div className="mt-2">
              <RemainingTime estimatedHours={assignment.estimatedHours} progressPercent={assignment.progressPercent} />
              <WorkForecast forecast={forecast} started={assignment.progressPercent > 0 || assignment.actualSeconds > 0 || !!assignment.timerStartedAt} />
            </div>
          </div>

          <div className="sm:text-right flex-shrink-0">
            <p className={`text-sm ${due.cls}`}>{due.label}</p>
            {assignment.recommendedStart && !isDone && (
              <p className="text-xs text-blue-600 mt-1">
                Initial start{" "}
                {new Date(assignment.recommendedStart).toLocaleDateString(
                  "en-US",
                  { month: "short", day: "numeric", timeZone }
                )}
              </p>
            )}
          </div>
        </div>

        <AssignmentNotes assignmentId={assignment.id} notes={assignment.notes} />

        <AssignmentTime
          id={assignment.id}
          actualSeconds={assignment.actualSeconds}
          timerStartedAt={assignment.timerStartedAt}
          completed={isDone}
          now={now}
        />

        <div className="mt-3 flex items-center gap-4 md:opacity-0 md:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
          {!isDone ? (
            <>
              <button
                disabled={pending}
                onClick={() =>
                  onProgress(Math.min(100, assignment.progressPercent + 25))
                }
                className="text-xs text-slate-500 hover:text-blue-600 transition disabled:opacity-40"
              >
                +25%
              </button>
              <button
                disabled={pending}
                onClick={() => onProgress(100)}
                className="text-xs text-slate-500 hover:text-blue-600 transition disabled:opacity-40"
              >
                Complete
              </button>
            </>
          ) : (
            <button
              disabled={pending}
              onClick={() => onProgress(0)}
              className="text-xs text-slate-500 hover:text-blue-600 transition disabled:opacity-40"
            >
              Reopen
            </button>
          )}
          <div className="ml-auto flex items-center gap-4">
            <button
              disabled={pending}
              onClick={onEdit}
              aria-label={`Edit ${assignment.title}`}
              className="text-xs text-slate-500 hover:text-blue-600 transition disabled:opacity-40"
            >
              Edit
            </button>
            <button
              disabled={pending}
              onClick={onDelete}
              className="text-xs text-slate-500 hover:text-red-600 transition disabled:opacity-40"
            >
              Delete
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

function Dialog({
  open,
  onOpenChange,
  children,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  children: React.ReactNode
}) {
  if (!open) return null
  return <Modal onClose={() => onOpenChange(false)}>{children}</Modal>
}

function DialogHeader({ children }: { children: React.ReactNode }) {
  return (
    <div className="px-6 pt-6 pb-4 border-b border-slate-100">
      <h2 className="text-base font-semibold text-slate-900">{children}</h2>
    </div>
  )
}

function DialogBody({ children }: { children: React.ReactNode }) {
  return <div className="px-6 py-5 space-y-4">{children}</div>
}

function Field({
  label,
  hint,
  children,
}: {
  label: string
  hint?: string
  children: React.ReactNode
}) {
  return (
    <div>
      <label className="block">
        <span className="block text-xs uppercase tracking-wider text-slate-400 font-medium mb-2">{label}</span>
        {children}
      </label>
      {hint && <p className="text-xs text-slate-400 mt-1.5">{hint}</p>}
    </div>
  )
}

const inputCls =
  "w-full h-10 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 transition"

function CourseDialog({
  open,
  onOpenChange,
  course,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  course: Course | null
}) {
  const [pending, startTransition] = useTransition()
  const [name, setName] = useState(course?.name ?? "")
  const [color, setColor] = useState(course?.color ?? "#3b82f6")
  const [error, setError] = useState("")

  function saveCourse() {
    setError("")
    startTransition(async () => {
      try {
        const result = course ? await updateCourse(course.id, name, color) : await createCourse(name.trim(), color)
        if (result.error) {
          setError(result.error)
          return
        }
        onOpenChange(false)
      } catch {
        setError("Could not save the course. Please try again.")
      }
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogHeader>{course ? "Edit course" : "New course"}</DialogHeader>
      <DialogBody>
        <Field label="Name">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Mathematics"
            maxLength={100}
            disabled={pending}
            className={inputCls}
          />
        </Field>

        <Field label="Color">
          <div className="flex gap-3 items-center">
            <input
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              disabled={pending}
              className="w-10 h-10 rounded-md border border-slate-200 cursor-pointer bg-white p-1"
            />
            <span className="text-xs text-slate-400 font-mono">{color}</span>
          </div>
        </Field>

        {error && <p className="text-sm text-red-600" role="alert">{error}</p>}

        <div className="flex gap-2 pt-2">
          <button
            onClick={() => onOpenChange(false)}
            className="flex-1 h-10 rounded-md border border-slate-200 bg-white text-sm text-slate-700 hover:bg-slate-50 transition"
          >
            Cancel
          </button>
          <button
            disabled={pending || !name.trim()}
            onClick={saveCourse}
            className="flex-1 h-10 rounded-md bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 shadow-sm shadow-blue-600/20 disabled:opacity-30 disabled:shadow-none transition"
          >
            {course ? "Save changes" : "Create"}
          </button>
        </div>
      </DialogBody>
    </Dialog>
  )
}

function localDateTime(value: Date) {
  const date = new Date(value)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16)
}

function AssignmentDialog({
  open,
  onOpenChange,
  courses,
  assignment,
  estimates,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  courses: Course[]
  assignment: Assignment | null
  estimates: PersonalEstimates
}) {
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState("")
  const [form, setForm] = useState({
    title: assignment?.title ?? "",
    description: assignment?.description ?? "",
    courseId: assignment?.courseId ?? courses[0]?.id ?? "",
    dueDate: assignment ? localDateTime(assignment.dueDate) : "",
    taskType: (isTaskType(assignment?.taskType) ? assignment.taskType : "ASSIGNMENT") as TaskType,
    autoEstimate: assignment?.autoEstimate ?? true,
    difficulty: assignment?.difficulty ?? "RED",
    estimatedHours: assignment ? assignment.estimatedHours?.toString() ?? "" : "4",
  })

  const personal = estimates[form.taskType]
  const hours = form.autoEstimate ? personal.hours : form.estimatedHours === "" ? undefined : Number(form.estimatedHours)
  const canSubmit =
    form.title.trim().length > 0 &&
    courses.some((course) => course.id === form.courseId) &&
    form.dueDate.length > 0 &&
    (hours === undefined || (Number.isFinite(hours) && hours >= 0.01 && hours <= 200)) &&
    !pending

  function saveAssignment() {
    setError("")
    startTransition(async () => {
      try {
        const dueDate = assignment && form.dueDate === localDateTime(assignment.dueDate)
          ? new Date(assignment.dueDate).toISOString()
          : new Date(form.dueDate).toISOString()
        const data = {
          title: form.title.trim(),
          description: form.description.trim() || undefined,
          courseId: form.courseId,
          dueDate,
          difficulty: form.difficulty,
          estimatedHours: hours,
          taskType: form.taskType,
          autoEstimate: form.autoEstimate,
        }
        const result = assignment
          ? await updateAssignment(assignment.id, data)
          : await createAssignment(data)
        if (result.error) {
          setError(result.error)
          return
        }
        onOpenChange(false)
      } catch {
        setError("Could not save the assignment. Please try again.")
      }
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogHeader>{assignment ? "Edit assignment" : "New assignment"}</DialogHeader>
      <DialogBody>
        <Field label="Type">
          <select
            aria-label="Task type"
            value={form.taskType}
            disabled={pending}
            onChange={(event) => {
              const taskType = event.target.value as TaskType
              setForm({ ...form, taskType, difficulty: TYPE_DIFFICULTY[taskType] })
            }}
            className={inputCls}
          >
            {TASK_TYPES.map((type) => <option key={type} value={type}>{TASK_LABELS[type]}</option>)}
          </select>
        </Field>

        <Field label="Title">
          <input
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Lab #3"
            maxLength={200}
            disabled={pending}
            className={inputCls}
          />
        </Field>

        <Field label="Description">
          <textarea
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            rows={2}
            placeholder="Optional"
            maxLength={2000}
            disabled={pending}
            className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 transition resize-none"
          />
        </Field>

        <Field label="Course">
          <select
            value={form.courseId}
            onChange={(e) => setForm({ ...form, courseId: e.target.value })}
            disabled={pending}
            className={inputCls}
          >
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Due">
            <input
              type="datetime-local"
              value={form.dueDate}
              onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
              disabled={pending}
              className={inputCls}
            />
          </Field>
          <Field label="Difficulty">
            <select
              value={form.difficulty}
              onChange={(e) => setForm({ ...form, difficulty: e.target.value })}
              disabled={pending}
              className={inputCls}
            >
              <option value="GREEN">Light</option>
              <option value="YELLOW">Medium</option>
              <option value="RED">Heavy</option>
            </select>
          </Field>
        </div>

        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox" checked={form.autoEstimate} disabled={pending}
            onChange={(event) => setForm({ ...form, autoEstimate: event.target.checked, estimatedHours: String(hours ?? personal.hours) })}
          />
          Estimate automatically
        </label>
        <Field label="Estimated hours" hint={form.autoEstimate
          ? personal.samples ? `Based on ${personal.samples} completed ${personal.samples === 1 ? "task" : "tasks"} of this type.` : "Starting estimate. Edit this value to use your own hours."
          : "Your manual estimate will not be changed automatically."}>
          <input
            type="number"
            min={0.01}
            max={200}
            step="any"
            value={form.autoEstimate ? personal.hours : form.estimatedHours}
            onChange={(e) => setForm({ ...form, estimatedHours: e.target.value, autoEstimate: false })}
            disabled={pending}
            className={inputCls}
          />
        </Field>

        {error && <p className="text-sm text-red-600" role="alert">{error}</p>}

        <div className="flex gap-2 pt-2">
          <button
            onClick={() => onOpenChange(false)}
            className="flex-1 h-10 rounded-md border border-slate-200 bg-white text-sm text-slate-700 hover:bg-slate-50 transition"
          >
            Cancel
          </button>
          <button
            disabled={!canSubmit}
            onClick={saveAssignment}
            className="flex-1 h-10 rounded-md bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 shadow-sm shadow-blue-600/20 disabled:opacity-30 disabled:shadow-none transition"
          >
            {assignment ? "Save changes" : "Create"}
          </button>
        </div>
      </DialogBody>
    </Dialog>
  )
}
