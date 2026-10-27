import { Suspense } from "react"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { redirect } from "next/navigation"
import { DashboardClient } from "./client"

export default function DashboardPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-slate-500">Loading…</div>}>
      <DashboardData />
    </Suspense>
  )
}

async function DashboardData() {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")

  const [courses, assignments] = await Promise.all([
    prisma.course.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: "asc" },
    }),
    prisma.assignment.findMany({
      where: { userId: session.user.id },
      include: { course: true },
      orderBy: { dueDate: "asc" },
    }),
  ])

  return (
    <DashboardClient
      user={{
        name: session.user.name ?? "",
        email: session.user.email ?? "",
      }}
      courses={courses}
      assignments={assignments}
    />
  )
}