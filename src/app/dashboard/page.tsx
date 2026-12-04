import { Suspense } from "react"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { getRequestTime } from "@/lib/request-time"
import { redirect } from "next/navigation"
import { DashboardClient } from "./client"
import { loadPersonalEstimates } from "@/lib/personal-estimates"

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

  const [courses, assignments, settings, estimates] = await Promise.all([
    prisma.course.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: "asc" },
    }),
    prisma.assignment.findMany({
      where: { userId: session.user.id },
      include: { course: true, notes: { where: { userId: session.user.id }, orderBy: { createdAt: "asc" } } },
      orderBy: { dueDate: "asc" },
    }),
    prisma.user.findUniqueOrThrow({
      where: { id: session.user.id },
      select: { dailyHours: true },
    }),
    loadPersonalEstimates(prisma, session.user.id),
  ])

  const initialNow = await getRequestTime()

  return (
    <DashboardClient
      user={{
        name: session.user.name ?? "",
        email: session.user.email ?? "",
      }}
      courses={courses}
      assignments={assignments}
      initialNow={initialNow}
      dailyHours={settings.dailyHours}
      estimates={estimates}
    />
  )
}