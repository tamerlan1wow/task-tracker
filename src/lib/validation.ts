export function isValidId(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.length <= 200
}

export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== "string") return null
  const email = value.trim().toLowerCase()
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null
}

export function isValidPassword(value: unknown): value is string {
  return typeof value === "string" && value.length >= 6 && Buffer.byteLength(value, "utf8") <= 72
}

export function validateCourse(name: unknown, color: unknown) {
  if (typeof name !== "string" || !name.trim() || name.trim().length > 100) {
    return "Enter a course name between 1 and 100 characters."
  }
  if (typeof color !== "string" || !/^#[0-9a-f]{6}$/i.test(color)) {
    return "Choose a valid course color."
  }
}

export function validateRegistration(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return { error: "Enter your name, email and password." } as const
  const data = value as Record<string, unknown>
  if (typeof data.name !== "string" || !data.name.trim() || data.name.trim().length > 100) {
    return { error: "Enter a name between 1 and 100 characters." } as const
  }
  const email = normalizeEmail(data.email)
  if (!email) return { error: "Enter a valid email address up to 254 characters." } as const
  if (!isValidPassword(data.password)) return { error: "Use a password of at least 6 characters and at most 72 UTF-8 bytes." } as const
  return { name: data.name.trim(), email, password: data.password } as const
}
