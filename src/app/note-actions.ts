"use server"

import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { lockStudyUser } from "@/lib/personal-estimates"
import { revalidatePath } from "next/cache"

function validContent(content: string) {
  return typeof content === "string" && content.trim().length > 0 && content.trim().length <= 2000
}

export async function addAssignmentNote(assignmentId: string, content: string) {
  const session = await auth()
  if (!session?.user?.id) throw new Error("Unauthorized")
  if (typeof assignmentId !== "string" || !assignmentId) return { error: "Assignment not found." }
  if (!validContent(content)) return { error: "Write a note between 1 and 2000 characters." }
  const userId = session.user.id
  const result = await prisma.$transaction(async (tx) => {
    await lockStudyUser(tx, userId)
    const assignment = await tx.assignment.findFirst({ where: { id: assignmentId, userId }, select: { id: true } })
    if (!assignment) return { error: "Assignment not found." }
    await tx.assignmentNote.create({ data: { assignmentId, userId, content: content.trim() } })
    return { success: true }
  })
  revalidatePath("/dashboard")
  revalidatePath("/calendar")
  return result
}

export async function updateAssignmentNote(id: string, content: string) {
  const session = await auth()
  if (!session?.user?.id) throw new Error("Unauthorized")
  if (typeof id !== "string" || !id) return { error: "Note not found." }
  if (!validContent(content)) return { error: "Write a note between 1 and 2000 characters." }
  const userId = session.user.id
  const result = await prisma.$transaction(async (tx) => {
    await lockStudyUser(tx, userId)
    const changed = await tx.assignmentNote.updateMany({
      where: { id, userId, assignment: { userId } }, data: { content: content.trim() },
    })
    return changed.count ? { success: true } : { error: "Note not found." }
  })
  revalidatePath("/dashboard")
  revalidatePath("/calendar")
  return result
}

export async function deleteAssignmentNote(id: string) {
  const session = await auth()
  if (!session?.user?.id) throw new Error("Unauthorized")
  if (typeof id !== "string" || !id) return { error: "Note not found." }
  const userId = session.user.id
  const result = await prisma.$transaction(async (tx) => {
    await lockStudyUser(tx, userId)
    const removed = await tx.assignmentNote.deleteMany({ where: { id, userId, assignment: { userId } } })
    return removed.count ? { success: true } : { error: "Note not found." }
  })
  revalidatePath("/dashboard")
  revalidatePath("/calendar")
  return result
}
