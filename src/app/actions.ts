"use server"

import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { computeStart } from "@/lib/planning"
import { isValidId, validateCourse } from "@/lib/validation"
import { isTaskType, trackedSeconds } from "@/lib/task-estimates"
import { loadPersonalEstimates, refreshPersonalEstimates, lockStudyUser } from "@/lib/personal-estimates"

export async function saveDailyHours(dailyHours: number) {
  const s = await auth()
  if (!s?.user?.id) return { error: "Your session expired. Sign in again." }
  if (typeof dailyHours !== "number" || !Number.isFinite(dailyHours) || dailyHours < 0.25 || dailyHours > 24) {
    return { error: "Enter daily study hours between 0.25 and 24." }
  }

  await prisma.$transaction(async (tx) => {
    await lockStudyUser(tx, s.user.id)
    await tx.user.update({ where: { id: s.user.id }, data: { dailyHours } })
    const assignments = await tx.assignment.findMany({
      where: { userId: s.user.id },
      select: { id: true, dueDate: true, estimatedHours: true },
    })
    for (const assignment of assignments) {
      await tx.assignment.update({
        where: { id: assignment.id },
        data: { recommendedStart: computeStart(assignment.dueDate, assignment.estimatedHours, dailyHours) },
      })
    }
  })

  revalidatePath("/dashboard")
  revalidatePath("/calendar")
  return { success: true }
}

export async function createCourse(name: string, color: string) {
  const s = await auth()
  if (!s?.user?.id) return { error: "Your session expired. Sign in again." }
  const error = validateCourse(name, color)
  if (error) return { error }
  await prisma.course.create({ data: { name: name.trim(), color, userId: s.user.id } })
  revalidatePath("/dashboard")
  revalidatePath("/calendar")
  return { success: true }
}

export async function updateCourse(id: string, name: string, color: string) {
  const s = await auth()
  if (!s?.user?.id) return { error: "Your session expired. Sign in again." }
  if (!isValidId(id)) return { error: "Choose a valid course." }
  const error = validateCourse(name, color)
  if (error) return { error }

  const result = await prisma.course.updateMany({
    where: { id, userId: s.user.id },
    data: { name: name.trim(), color },
  })
  if (!result.count) return { error: "Course not found." }

  revalidatePath("/dashboard")
  revalidatePath("/calendar")
  return { success: true }
}

export async function deleteCourse(id: string) {
  const s = await auth()
  if (!s?.user?.id) return { error: "Your session expired. Sign in again." }
  if (!isValidId(id)) return { error: "Choose a valid course." }
  const userId = s.user.id
  const result = await prisma.$transaction(async (tx) => {
    await lockStudyUser(tx, userId)
    const deleted = await tx.course.deleteMany({ where: { id, userId } })
    if (!deleted.count) return { error: "Course not found." }
    await refreshPersonalEstimates(tx, userId)
    return { success: true }
  })
  revalidatePath("/dashboard")
  revalidatePath("/calendar")
  return result
}

type AssignmentData = {
  title: string
  description?: string
  courseId: string
  dueDate: string
  difficulty: string
  estimatedHours?: number
  taskType?: string
  autoEstimate?: boolean
}

function validateAssignment(data: AssignmentData) {
  if (!data || typeof data !== "object" || Array.isArray(data)) return "Invalid assignment."
  if (typeof data.title !== "string" || !data.title.trim() || data.title.trim().length > 200) {
    return "Enter a title between 1 and 200 characters."
  }
  if (data.description !== undefined && (typeof data.description !== "string" || data.description.length > 2000)) {
    return "Description must be no longer than 2000 characters."
  }
  if (!isValidId(data.courseId)) return "Choose a course."
  if (typeof data.dueDate !== "string" || !Number.isFinite(new Date(data.dueDate).getTime())) {
    return "Choose a valid due date."
  }
  if (!["GREEN", "YELLOW", "RED"].includes(data.difficulty)) return "Choose a valid difficulty."
  if (data.taskType !== undefined && !isTaskType(data.taskType)) return "Choose a valid task type."
  if (data.autoEstimate !== undefined && typeof data.autoEstimate !== "boolean") return "Choose an estimate mode."
  if (!data.autoEstimate && data.estimatedHours !== undefined && (typeof data.estimatedHours !== "number" || !Number.isFinite(data.estimatedHours) || data.estimatedHours < 0.01 || data.estimatedHours > 200)) {
    return "Estimated hours must be between 0.01 and 200."
  }
}

async function saveAssignmentData(id: string | null, data: AssignmentData) {
  const s = await auth()
  if (!s?.user?.id) return { error: "Your session expired. Sign in again." }
  const userId = s.user.id
  const error = validateAssignment(data)
  if (error) return { error }

  const result = await prisma.$transaction(async (tx) => {
    await lockStudyUser(tx, userId)
    const course = await tx.course.findFirst({ where: { id: data.courseId, userId }, select: { id: true } })
    if (!course) return { error: "Course not found." }
    if (id && !(await tx.assignment.findFirst({ where: { id, userId }, select: { id: true } }))) {
      return { error: "Assignment not found." }
    }
    const user = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { dailyHours: true } })
    const taskType = isTaskType(data.taskType) ? data.taskType : "ASSIGNMENT"
    const autoEstimate = data.autoEstimate ?? false
    const estimates = autoEstimate ? await loadPersonalEstimates(tx, userId) : null
    const hours = estimates ? estimates[taskType].hours : data.estimatedHours ?? null
    const due = new Date(data.dueDate)
    const values = {
      title: data.title.trim(), description: data.description?.trim() || null,
      courseId: data.courseId, dueDate: due, difficulty: data.difficulty,
      taskType, autoEstimate, estimatedHours: hours,
      recommendedStart: computeStart(due, hours, user.dailyHours),
    }
    if (id) {
      await tx.assignment.updateMany({ where: { id, userId }, data: values })
      await refreshPersonalEstimates(tx, userId)
    } else {
      await tx.assignment.create({ data: { ...values, userId } })
    }
    return { success: true }
  })
  revalidatePath("/dashboard")
  revalidatePath("/calendar")
  return result
}

export async function createAssignment(data: AssignmentData) {
  return saveAssignmentData(null, data)
}

export async function updateAssignment(id: string, data: AssignmentData) {
  if (!isValidId(id)) return { error: "Choose a valid assignment." }
  return saveAssignmentData(id, data)
}

export async function startTimer(id: string) {
  const s = await auth()
  if (!s?.user?.id) return { error: "Your session expired. Sign in again." }
  if (!isValidId(id)) return { error: "Choose a valid assignment." }
  const userId = s.user.id
  const result = await prisma.$transaction(async (tx) => {
    await lockStudyUser(tx, userId)
    const assignment = await tx.assignment.findFirst({ where: { id, userId } })
    if (!assignment) return { error: "Assignment not found." }
    if (assignment.completed) return { error: "Reopen this assignment before starting a timer." }
    if (assignment.timerStartedAt) return { success: true }
    const running = await tx.assignment.findFirst({ where: { userId, timerStartedAt: { not: null } }, select: { id: true } })
    if (running) return { error: "Pause your current timer first." }
    await tx.assignment.update({ where: { id }, data: { timerStartedAt: new Date() } })
    return { success: true }
  })
  revalidatePath("/dashboard")
  return result
}

export async function pauseTimer(id: string) {
  const s = await auth()
  if (!s?.user?.id) return { error: "Your session expired. Sign in again." }
  if (!isValidId(id)) return { error: "Choose a valid assignment." }
  const userId = s.user.id
  const result = await prisma.$transaction(async (tx) => {
    await lockStudyUser(tx, userId)
    const assignment = await tx.assignment.findFirst({ where: { id, userId } })
    if (!assignment) return { error: "Assignment not found." }
    if (assignment.timerStartedAt) {
      await tx.assignment.update({ where: { id }, data: {
        actualSeconds: trackedSeconds(assignment.actualSeconds, assignment.timerStartedAt, Date.now()),
        timerStartedAt: null,
      } })
    }
    return { success: true }
  })
  revalidatePath("/dashboard")
  return result
}

export async function saveActualTime(id: string, hours: number) {
  const s = await auth()
  if (!s?.user?.id) return { error: "Your session expired. Sign in again." }
  if (!isValidId(id)) return { error: "Choose a valid assignment." }
  if (typeof hours !== "number" || !Number.isFinite(hours) || hours < 0 || hours > 200) {
    return { error: "Actual hours must be between 0 and 200." }
  }
  const userId = s.user.id
  const result = await prisma.$transaction(async (tx) => {
    await lockStudyUser(tx, userId)
    const assignment = await tx.assignment.findFirst({ where: { id, userId } })
    if (!assignment) return { error: "Assignment not found." }
    await tx.assignment.update({ where: { id }, data: {
      actualSeconds: Math.round(hours * 3600), timerStartedAt: null,
      completedAt: assignment.completed ? assignment.completedAt ?? new Date() : null,
    } })
    await refreshPersonalEstimates(tx, userId)
    return { success: true }
  })
  revalidatePath("/dashboard")
  revalidatePath("/calendar")
  return result
}

export async function updateProgress(id: string, percent: number) {
  const s = await auth()
  if (!s?.user?.id) return { error: "Your session expired. Sign in again." }
  if (!isValidId(id)) return { error: "Choose a valid assignment." }
  if (!Number.isInteger(percent) || percent < 0 || percent > 100) return { error: "Progress must be between 0 and 100." }
  const userId = s.user.id
  const result = await prisma.$transaction(async (tx) => {
    await lockStudyUser(tx, userId)
    const assignment = await tx.assignment.findFirst({ where: { id, userId } })
    if (!assignment) return { error: "Assignment not found." }
    const completed = percent >= 100
    await tx.assignment.update({ where: { id }, data: {
      progressPercent: percent, completed,
      completedAt: completed ? assignment.completedAt ?? new Date() : null,
      actualSeconds: completed ? trackedSeconds(assignment.actualSeconds, assignment.timerStartedAt, Date.now()) : assignment.actualSeconds,
      timerStartedAt: completed ? null : assignment.timerStartedAt,
    } })
    await refreshPersonalEstimates(tx, userId)
    return { success: true }
  })
  revalidatePath("/dashboard")
  revalidatePath("/calendar")
  return result
}

export async function deleteAssignment(id: string) {
  const s = await auth()
  if (!s?.user?.id) return { error: "Your session expired. Sign in again." }
  if (!isValidId(id)) return { error: "Choose a valid assignment." }
  const userId = s.user.id
  const result = await prisma.$transaction(async (tx) => {
    await lockStudyUser(tx, userId)
    const deleted = await tx.assignment.deleteMany({ where: { id, userId } })
    if (!deleted.count) return { error: "Assignment not found." }
    await refreshPersonalEstimates(tx, userId)
    return { success: true }
  })
  revalidatePath("/dashboard")
  revalidatePath("/calendar")
  return result
}
