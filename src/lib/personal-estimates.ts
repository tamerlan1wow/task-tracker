import type { Prisma } from "@prisma/client"
import { computeStart } from "./planning"
import { TASK_TYPES, estimateHours, isTaskType, type PersonalEstimates } from "./task-estimates"

export async function lockStudyUser(tx: Prisma.TransactionClient, userId: string) {
  await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`
}

export async function loadPersonalEstimates(db: Prisma.TransactionClient, userId: string) {
  const estimates = {} as PersonalEstimates
  for (const taskType of TASK_TYPES) {
    const history = await db.assignment.findMany({
      where: { userId, taskType, completed: true, completedAt: { not: null }, actualSeconds: { gte: 60, lte: 720_000 } },
      select: { actualSeconds: true },
      orderBy: [{ completedAt: "desc" }, { id: "desc" }],
      take: 10,
    })
    estimates[taskType] = { hours: estimateHours(taskType, history.map((task) => task.actualSeconds)), samples: history.length }
  }
  return estimates
}

export async function refreshPersonalEstimates(tx: Prisma.TransactionClient, userId: string) {
  const estimates = await loadPersonalEstimates(tx, userId)
  const user = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { dailyHours: true } })
  const assignments = await tx.assignment.findMany({ where: { userId, autoEstimate: true, completed: false } })
  for (const assignment of assignments) {
    if (!isTaskType(assignment.taskType)) continue
    const hours = estimates[assignment.taskType].hours
    await tx.assignment.updateMany({
      where: { id: assignment.id, userId, autoEstimate: true, completed: false },
      data: { estimatedHours: hours, recommendedStart: computeStart(assignment.dueDate, hours, user.dailyHours) },
    })
  }
}
