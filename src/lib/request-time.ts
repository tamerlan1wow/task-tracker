import { connection } from "next/server"

// Read the clock only at request time, never from a cached prerender.
export async function getRequestTime() {
  await connection()
  return Date.now()
}
