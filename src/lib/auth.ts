import NextAuth from "next-auth"
import Credentials from "next-auth/providers/credentials"
import bcrypt from "bcryptjs"
import { prisma } from "./prisma"
import { normalizeEmail } from "./validation"

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(c) {
        const email = normalizeEmail(c?.email)
        // Existing hashes may predate registration limits; bcrypt preserves their original semantics.
        if (!email || typeof c?.password !== "string" || !c.password || Buffer.byteLength(c.password, "utf8") > 4096) return null
        // Prefer an exact legacy email before the normalized lookup.
        const user = await prisma.user.findUnique({ where: { email: c.email as string } })
          ?? await prisma.user.findUnique({ where: { email } })
          ?? await prisma.user.findFirst({ where: { email: { equals: email, mode: "insensitive" } } })
        if (!user) return null
        const ok = await bcrypt.compare(c.password as string, user.password)
        return ok ? { id: user.id, email: user.email, name: user.name } : null
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) token.id = user.id
      return token
    },
    session({ session, token }) {
      if (token.id) session.user.id = token.id as string
      return session
    },
  },
})
