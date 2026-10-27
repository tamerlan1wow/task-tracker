import { prisma } from "@/lib/prisma"
import bcrypt from "bcryptjs"
import { NextResponse } from "next/server"

export async function POST(req: Request) {
  const { name, email, password } = await req.json()
  if (!email || !password) {
    return NextResponse.json({ error: "Bad request" }, { status: 400 })
  }
  const exists = await prisma.user.findUnique({ where: { email } })
  if (exists) {
    return NextResponse.json({ error: "User exists" }, { status: 409 })
  }
  const hash = await bcrypt.hash(password, 10)
  await prisma.user.create({ data: { name, email, password: hash } })
  return NextResponse.json({ ok: true })
}