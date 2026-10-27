"use server"

import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { revalidatePath } from "next/cache"

function computeStart(due: Date, hours: number, perDay = 2) {
  const d = new Date(due)
  d.setDate(d.getDate() - Math.ceil(hours / perDay))
  return d
}

export async function createCourse(name: string, color: string) {
  const s = await auth()
  if (!s?.user?.id) throw new Error("Unauthorized")
  await prisma.course.create({ data: { name, color, userId: s.user.id } })
  revalidatePath("/dashboard")
}

export async function deleteCourse(id: string) {
  const s = await auth()
  if (!s?.user?.id) throw new Error("Unauthorized")
  await prisma.course.deleteMany({ where: { id, userId: s.user.id } })
  revalidatePath("/dashboard")
}

export async function createAssignment(data: {
  title: string
  description?: string
  courseId: string
  dueDate: string
  difficulty: string
  estimatedHours?: number
}) {
  const s = await auth()
  if (!s?.user?.id) throw new Error("Unauthorized")
  const due = new Date(data.dueDate)
  await prisma.assignment.create({
    data: {
      title: data.title,
      description: data.description,
      courseId: data.courseId,
      dueDate: due,
      difficulty: data.difficulty,
      estimatedHours: data.estimatedHours,
      recommendedStart: data.estimatedHours ? computeStart(due, data.estimatedHours) : null,
      userId: s.user.id,
    },
  })
  revalidatePath("/dashboard")
}

export async function updateProgress(id: string, percent: number) {
  const s = await auth()
  if (!s?.user?.id) throw new Error("Unauthorized")
  await prisma.assignment.updateMany({
    where: { id, userId: s.user.id },
    data: { progressPercent: percent, completed: percent >= 100 },
  })
  revalidatePath("/dashboard")
}

export async function deleteAssignment(id: string) {
  const s = await auth()
  if (!s?.user?.id) throw new Error("Unauthorized")
  await prisma.assignment.deleteMany({ where: { id, userId: s.user.id } })
  revalidatePath("/dashboard")
}