"use client"

import { useSyncExternalStore } from "react"

const subscribe = () => () => undefined
const getTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone
const getServerTimeZone = () => "UTC"

export function useTimeZone() {
  return useSyncExternalStore(subscribe, getTimeZone, getServerTimeZone)
}
