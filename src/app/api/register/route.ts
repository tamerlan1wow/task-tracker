import { prisma } from "@/lib/prisma"
import { validateRegistration } from "@/lib/validation"
import { Prisma } from "@prisma/client"
import bcrypt from "bcryptjs"
import { NextResponse } from "next/server"

export async function POST(req: Request) {
  let body: unknown
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: "Send a valid JSON registration form." }, { status: 400 })
  }
  const data = validateRegistration(body)
  if ("error" in data) return NextResponse.json({ error: data.error }, { status: 400 })

  try {
    const exists = await prisma.user.findFirst({ where: { email: { equals: data.email, mode: "insensitive" } }, select: { id: true } })
    if (exists) return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 })
    const password = await bcrypt.hash(data.password, 10)
    await prisma.user.create({ data: { name: data.name, email: data.email, password } })
    return NextResponse.json({ ok: true })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 })
    }
    console.error("Registration could not be saved.")
    return NextResponse.json({ error: "Registration is temporarily unavailable. Please try again." }, { status: 503 })
  }
}
