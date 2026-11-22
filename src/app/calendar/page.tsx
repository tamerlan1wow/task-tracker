import { Suspense } from "react"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { getRequestTime } from "@/lib/request-time"
import { redirect } from "next/navigation"
import { CalendarClient } from "./client"

export default function CalendarPage() {
  return (
    <Suspense fallback={<CalendarSkeleton />}>
      <CalendarData />
    </Suspense>
  )
}

async function CalendarData() {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")

  const assignments = await prisma.assignment.findMany({
    where: { userId: session.user.id },
    include: { course: true, notes: { where: { userId: session.user.id }, orderBy: { createdAt: "asc" } } },
    orderBy: { dueDate: "asc" },
  })

  const settings = await prisma.user.findUniqueOrThrow({ where: { id: session.user.id }, select: { dailyHours: true } })
  const initialNow = await getRequestTime()

  return (
    <CalendarClient
      user={{
        name: session.user.name ?? "",
        email: session.user.email ?? "",
      }}
      assignments={assignments}
      initialNow={initialNow}
      dailyHours={settings.dailyHours}
    />
  )
}

function CalendarSkeleton() {
  return (
    <div className="h-dvh flex flex-col bg-white">
      <div className="border-b border-slate-200 shrink-0">
        <div className="max-w-6xl mx-auto px-6 h-20 flex items-center">
          <div className="h-11 w-40 bg-slate-100 rounded animate-pulse" />
        </div>
      </div>
      <div className="max-w-6xl w-full mx-auto px-6 py-4 sm:py-6 flex-1 min-h-0 flex flex-col">
        <div className="h-8 w-52 bg-slate-100 rounded animate-pulse mb-4 shrink-0" />
        <div className="grid grid-cols-7 grid-rows-6 flex-1 min-h-0 border border-slate-200">
          {Array.from({ length: 42 }).map((_, i) => (
            <div
              key={i}
              className="min-h-0 overflow-hidden border-r border-b border-slate-200 p-2"
            >
              <div className="h-4 w-6 bg-slate-100 rounded animate-pulse mb-2" />
              <div className="h-3 w-full bg-slate-50 rounded animate-pulse mb-1" />
              <div className="h-3 w-3/4 bg-slate-50 rounded animate-pulse" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}