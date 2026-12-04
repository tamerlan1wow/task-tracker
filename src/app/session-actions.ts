"use server"

import { AuthError } from "next-auth"
import { signIn, signOut } from "@/lib/auth"
import { normalizeEmail } from "@/lib/validation"

export async function loginWithCredentials(email: string, password: string) {
  if (!normalizeEmail(email) || typeof password !== "string" || !password || Buffer.byteLength(password, "utf8") > 4096) {
    return { error: "Incorrect email or password. Please try again." }
  }
  try {
    await signIn("credentials", { email: email.trim(), password, redirect: false, redirectTo: "/dashboard" })
    return { success: true }
  } catch (error) {
    if (error instanceof AuthError) return { error: "Incorrect email or password. Please try again." }
    throw error
  }
}

export async function logout() {
  await signOut({ redirect: false })
}
