import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { loadNotifications, synchronizeNotifications } from "@/lib/notifications"

const headers = { "Cache-Control": "private, no-store" }

function foreignOrigin(request: Request) {
  const origin = request.headers.get("origin")
  if (origin === null) return false
  const publicUrl = process.env.AUTH_URL || process.env.NEXTAUTH_URL || request.url
  const requestUrl = new URL(request.url)
  const host = request.headers.get("host")
  if (host) requestUrl.host = host
  return origin !== new URL(publicUrl).origin && origin !== requestUrl.origin
}

export async function GET() {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers })
  return NextResponse.json(await loadNotifications(session.user.id), { headers })
}

export async function POST(request: Request) {
  if (foreignOrigin(request)) return NextResponse.json({ error: "Forbidden" }, { status: 403, headers })
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers })
  await synchronizeNotifications(session.user.id)
  return NextResponse.json(await loadNotifications(session.user.id), { headers })
}

export async function PATCH(request: Request) {
  if (foreignOrigin(request)) return NextResponse.json({ error: "Forbidden" }, { status: 403, headers })
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers })
  const data = await request.json().catch(() => null)
  if (!data || (data.all !== true && (typeof data.id !== "string" || !data.id))) {
    return NextResponse.json({ error: "Choose a notification." }, { status: 400, headers })
  }
  const result = await prisma.notification.updateMany({
    where: { userId: session.user.id, ...(data.all === true ? {} : { id: data.id }), readAt: null },
    data: { readAt: new Date() },
  })
  if (data.all !== true && !result.count) {
    const own = await prisma.notification.findFirst({ where: { id: data.id, userId: session.user.id }, select: { id: true } })
    if (!own) return NextResponse.json({ error: "Notification not found." }, { status: 404, headers })
  }
  return NextResponse.json(await loadNotifications(session.user.id), { headers })
}

export async function DELETE(request: Request) {
  if (foreignOrigin(request)) return NextResponse.json({ error: "Forbidden" }, { status: 403, headers })
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers })
  const data = await request.json().catch(() => null)
  if (!data || (data.all !== true && (typeof data.id !== "string" || !data.id))) {
    return NextResponse.json({ error: "Choose a notification." }, { status: 400, headers })
  }
  const result = await prisma.notification.updateMany({
    where: { userId: session.user.id, ...(data.all === true ? {} : { id: data.id }) },
    data: { dismissedAt: new Date() },
  })
  if (data.all !== true && !result.count) {
    return NextResponse.json({ error: "Notification not found." }, { status: 404, headers })
  }
  return NextResponse.json(await loadNotifications(session.user.id), { headers })
}
