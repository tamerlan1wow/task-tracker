"use client"

import { useState, useTransition } from "react"
import { signOut } from "next-auth/react"
import { Header } from "@/components/header"
import {
  createCourse,
  createAssignment,
  updateProgress,
  deleteAssignment,
  deleteCourse,
} from "@/app/actions"

type Course = { id: string; name: string; color: string }

type Assignment = {
  id: string
  title: string
  description: string | null
  dueDate: Date
  difficulty: string
  progressPercent: number
  estimatedHours: number | null
  recommendedStart: Date | null
  course: { name: string; color: string }
}

type Filter = "all" | "active" | "overdue" | "done"

const DIFFICULTY: Record<string, { label: string; stripe: string; text: string }> = {
  GREEN: { label: "Light", stripe: "bg-green-500", text: "text-green-700" },
  YELLOW: { label: "Medium", stripe: "bg-yellow-500", text: "text-yellow-700" },
  RED: { label: "Heavy", stripe: "bg-red-500", text: "text-red-700" },
}

function formatDue(date: Date) {
  const ms = new Date(date).getTime() - Date.now()
  const days = Math.ceil(ms / 86_400_000)
  if (days < 0) return { label: `Overdue · ${-days}d`, cls: "text-red-600" }
  if (days === 0) return { label: "Due today", cls: "text-orange-600" }
  if (days === 1) return { label: "Due tomorrow", cls: "text-orange-600" }
  if (days <= 3) return { label: `${days} days left`, cls: "text-orange-600" }
  return { label: `${days} days left`, cls: "text-slate-500" }
}

export function DashboardClient({
  user,
  courses,
  assignments,
}: {
  user: { name: string; email: string }
  courses: Course[]
  assignments: Assignment[]
}) {
  const [pending, startTransition] = useTransition()
  const [filter, setFilter] = useState<Filter>("all")
  const [courseDialogOpen, setCourseDialogOpen] = useState(false)
  const [assignmentDialogOpen, setAssignmentDialogOpen] = useState(false)

  const visible = assignments.filter((a) => {
    const isDone = a.progressPercent >= 100
    const isOverdue = new Date(a.dueDate).getTime() < Date.now() && !isDone
    if (filter === "done") return isDone
    if (filter === "overdue") return isOverdue
    if (filter === "active") return !isDone && !isOverdue
    return true
  })

  const stats = {
    total: assignments.length,
    active: assignments.filter((a) => a.progressPercent < 100).length,
    overdue: assignments.filter(
      (a) => new Date(a.dueDate).getTime() < Date.now() && a.progressPercent < 100
    ).length,
    done: assignments.filter((a) => a.progressPercent >= 100).length,
  }

  return (
    <div className="min-h-screen bg-white">
      <Header user={user} onSignOut={() => signOut({ callbackUrl: "/login" })} />

      <div className="max-w-6xl mx-auto px-6">
        <section className="grid grid-cols-2 md:grid-cols-4 border-b border-slate-200">
          <Stat label="Total" value={stats.total} />
          <Stat label="Active" value={stats.active} border accent="text-blue-600" />
          <Stat label="Overdue" value={stats.overdue} border accent="text-red-600" />
          <Stat label="Completed" value={stats.done} border accent="text-green-600" />
        </section>

        <main className="grid md:grid-cols-[240px_1fr] gap-10 py-8">
          <aside>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xs uppercase tracking-wider text-slate-400 font-medium">
                Courses
              </h2>
              <button
                onClick={() => setCourseDialogOpen(true)}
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
                      className="text-slate-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity text-xs"
                      disabled={pending}
                      onClick={() => startTransition(() => deleteCourse(c.id))}
                      title="Delete"
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            )}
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
                onClick={() => setAssignmentDialogOpen(true)}
                className="h-9 px-4 rounded-md bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 shadow-sm shadow-blue-600/20 disabled:opacity-30 disabled:cursor-not-allowed disabled:shadow-none transition"
              >
                New assignment
              </button>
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
                    pending={pending}
                    onProgress={(p) =>
                      startTransition(() => updateProgress(a.id, p))
                    }
                    onDelete={() =>
                      startTransition(() => deleteAssignment(a.id))
                    }
                  />
                ))}
              </div>
            )}
          </section>
        </main>
      </div>

      <NewCourseDialog open={courseDialogOpen} onOpenChange={setCourseDialogOpen} />
      <NewAssignmentDialog
        open={assignmentDialogOpen}
        onOpenChange={setAssignmentDialogOpen}
        courses={courses}
      />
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
  pending,
  onProgress,
  onDelete,
}: {
  assignment: Assignment
  pending: boolean
  onProgress: (percent: number) => void
  onDelete: () => void
}) {
  const diff = DIFFICULTY[assignment.difficulty] ?? DIFFICULTY.GREEN
  const due = formatDue(assignment.dueDate)
  const isDone = assignment.progressPercent >= 100

  return (
    <div className="relative py-5 group">
      <div className={`absolute left-0 top-5 bottom-5 w-px ${diff.stripe}`} />

      <div className="pl-5">
        <div className="flex items-start justify-between gap-6">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span
                className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                style={{ background: assignment.course.color }}
              />
              <span className="truncate">{assignment.course.name}</span>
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
          </div>

          <div className="text-right flex-shrink-0">
            <p className={`text-sm ${due.cls}`}>{due.label}</p>
            {assignment.recommendedStart && !isDone && (
              <p className="text-xs text-blue-600 mt-1">
                Start{" "}
                {new Date(assignment.recommendedStart).toLocaleDateString(
                  "en-US",
                  { month: "short", day: "numeric" }
                )}
              </p>
            )}
          </div>
        </div>

        <div className="mt-3 flex items-center gap-4 opacity-0 group-hover:opacity-100 transition-opacity">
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
          <button
            disabled={pending}
            onClick={onDelete}
            className="text-xs text-slate-500 hover:text-red-600 transition disabled:opacity-40 ml-auto"
          >
            Delete
          </button>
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
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 backdrop-blur-sm p-4"
      onClick={() => onOpenChange(false)}
    >
      <div
        className="w-full max-w-md rounded-lg bg-white shadow-xl border border-slate-200 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  )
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
      <label className="block text-xs uppercase tracking-wider text-slate-400 font-medium mb-2">
        {label}
      </label>
      {children}
      {hint && <p className="text-xs text-slate-400 mt-1.5">{hint}</p>}
    </div>
  )
}

const inputCls =
  "w-full h-10 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 transition"

function NewCourseDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
}) {
  const [pending, startTransition] = useTransition()
  const [name, setName] = useState("")
  const [color, setColor] = useState("#3b82f6")

  function reset() {
    setName("")
    setColor("#3b82f6")
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogHeader>New course</DialogHeader>
      <DialogBody>
        <Field label="Name">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Mathematics"
            className={inputCls}
          />
        </Field>

        <Field label="Color">
          <div className="flex gap-3 items-center">
            <input
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="w-10 h-10 rounded-md border border-slate-200 cursor-pointer bg-white p-1"
            />
            <span className="text-xs text-slate-400 font-mono">{color}</span>
          </div>
        </Field>

        <div className="flex gap-2 pt-2">
          <button
            onClick={() => onOpenChange(false)}
            className="flex-1 h-10 rounded-md border border-slate-200 bg-white text-sm text-slate-700 hover:bg-slate-50 transition"
          >
            Cancel
          </button>
          <button
            disabled={pending || !name.trim()}
            onClick={() =>
              startTransition(async () => {
                await createCourse(name.trim(), color)
                reset()
                onOpenChange(false)
              })
            }
            className="flex-1 h-10 rounded-md bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 shadow-sm shadow-blue-600/20 disabled:opacity-30 disabled:shadow-none transition"
          >
            Create
          </button>
        </div>
      </DialogBody>
    </Dialog>
  )
}

function NewAssignmentDialog({
  open,
  onOpenChange,
  courses,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  courses: Course[]
}) {
  const [pending, startTransition] = useTransition()
  const [form, setForm] = useState({
    title: "",
    description: "",
    courseId: courses[0]?.id ?? "",
    dueDate: "",
    difficulty: "GREEN",
    estimatedHours: 4,
  })

  const validCourseId =
    courses.find((c) => c.id === form.courseId)?.id ?? courses[0]?.id ?? ""

  function reset() {
    setForm({
      title: "",
      description: "",
      courseId: courses[0]?.id ?? "",
      dueDate: "",
      difficulty: "GREEN",
      estimatedHours: 4,
    })
  }

  const canSubmit =
    form.title.trim().length > 0 &&
    validCourseId.length > 0 &&
    form.dueDate.length > 0 &&
    !pending

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogHeader>New assignment</DialogHeader>
      <DialogBody>
        <Field label="Title">
          <input
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Lab #3"
            className={inputCls}
          />
        </Field>

        <Field label="Description">
          <textarea
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            rows={2}
            placeholder="Optional"
            className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 transition resize-none"
          />
        </Field>

        <Field label="Course">
          <select
            value={validCourseId}
            onChange={(e) => setForm({ ...form, courseId: e.target.value })}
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
              className={inputCls}
            />
          </Field>
          <Field label="Difficulty">
            <select
              value={form.difficulty}
              onChange={(e) => setForm({ ...form, difficulty: e.target.value })}
              className={inputCls}
            >
              <option value="GREEN">Light</option>
              <option value="YELLOW">Medium</option>
              <option value="RED">Heavy</option>
            </select>
          </Field>
        </div>

        <Field label="Estimated hours" hint="Used to suggest a start date.">
          <input
            type="number"
            min={1}
            max={200}
            value={form.estimatedHours}
            onChange={(e) =>
              setForm({ ...form, estimatedHours: Number(e.target.value) })
            }
            className={inputCls}
          />
        </Field>

        <div className="flex gap-2 pt-2">
          <button
            onClick={() => onOpenChange(false)}
            className="flex-1 h-10 rounded-md border border-slate-200 bg-white text-sm text-slate-700 hover:bg-slate-50 transition"
          >
            Cancel
          </button>
          <button
            disabled={!canSubmit}
            onClick={() =>
              startTransition(async () => {
                await createAssignment({
                  title: form.title.trim(),
                  description: form.description.trim() || undefined,
                  courseId: validCourseId,
                  dueDate: form.dueDate,
                  difficulty: form.difficulty,
                  estimatedHours: form.estimatedHours,
                })
                reset()
                onOpenChange(false)
              })
            }
            className="flex-1 h-10 rounded-md bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 shadow-sm shadow-blue-600/20 disabled:opacity-30 disabled:shadow-none transition"
          >
            Create
          </button>
        </div>
      </DialogBody>
    </Dialog>
  )
}