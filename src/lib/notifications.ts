import type { Prisma } from "@prisma/client"
import { prisma } from "./prisma"
import { lockStudyUser } from "./personal-estimates"
import { buildWorkForecasts } from "./work-forecast"

function eligibleAssignments(userId: string, now: Date): Prisma.AssignmentWhereInput {
  return {
    userId, completed: false, progressPercent: 0, actualSeconds: 0, timerStartedAt: null,
    dueDate: { gt: now },
  }
}

async function reminderTargets(db: Prisma.TransactionClient, userId: string, now: Date) {
  const [settings, assignments] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { dailyHours: true } }),
    db.assignment.findMany({
      where: { userId, completed: false },
      select: { id: true, dueDate: true, estimatedHours: true, progressPercent: true, completed: true,
        recommendedStart: true, actualSeconds: true, timerStartedAt: true },
    }),
  ])
  if (!settings) return []
  const forecasts = buildWorkForecasts(assignments, settings.dailyHours, now.getTime())
  return assignments.flatMap((assignment) => {
    if (assignment.progressPercent !== 0 || assignment.actualSeconds !== 0 || assignment.timerStartedAt || assignment.dueDate <= now) return []
    const scheduledFor = forecasts[assignment.id]?.resumeBy ?? assignment.recommendedStart
    return scheduledFor && scheduledFor <= now ? [{ assignmentId: assignment.id, scheduledFor }] : []
  })
}

export async function synchronizeNotifications(userId: string) {
  const now = new Date()
  await prisma.$transaction(async (tx) => {
    await lockStudyUser(tx, userId)
    const targets = await reminderTargets(tx, userId, now)
    for (const target of targets) {
      const where = { userId_assignmentId_kind: { userId, assignmentId: target.assignmentId, kind: "START_WORK" } }
      const existing = await tx.notification.findUnique({ where })
      if (!existing) {
        await tx.notification.create({ data: { userId, ...target } })
      } else if (existing.scheduledFor.getTime() !== target.scheduledFor.getTime()) {
        await tx.notification.update({ where: { id: existing.id }, data: {
          scheduledFor: target.scheduledFor, readAt: null, createdAt: now,
        } })
      }
    }
  })
}

export async function loadNotifications(userId: string) {
  const now = new Date()
  const targets = await reminderTargets(prisma, userId, now)
  if (!targets.length) return { notifications: [], unreadCount: 0 }
  const where: Prisma.NotificationWhereInput = {
    userId, kind: "START_WORK", dismissedAt: null, assignment: eligibleAssignments(userId, now), OR: targets,
  }
  const [notifications, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where,
      select: {
        id: true, scheduledFor: true, createdAt: true, readAt: true,
        assignment: { select: { id: true, title: true, dueDate: true, course: { select: { name: true } } } },
      },
      orderBy: [{ readAt: { sort: "asc", nulls: "first" } }, { createdAt: "desc" }], take: 50,
    }),
    prisma.notification.count({ where: { ...where, readAt: null } }),
  ])
  return { notifications, unreadCount }
}
