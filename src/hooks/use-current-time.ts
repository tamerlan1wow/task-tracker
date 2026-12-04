"use client"

import { useEffect, useState } from "react"

// The server snapshot keeps the first browser render consistent with its HTML.
export function useCurrentTime(initialNow: number, intervalMs = 60_000) {
  const [now, setNow] = useState(initialNow)

  useEffect(() => {
    const update = () => setNow(Date.now())
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") update()
    }

    const timer = window.setInterval(update, intervalMs)
    window.addEventListener("focus", update)
    document.addEventListener("visibilitychange", onVisibilityChange)

    return () => {
      window.clearInterval(timer)
      window.removeEventListener("focus", update)
      document.removeEventListener("visibilitychange", onVisibilityChange)
    }
  }, [intervalMs])

  return now
}
