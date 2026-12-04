"use client"

import type { WorkForecast as Forecast } from "@/lib/work-forecast"
import { useTimeZone } from "@/hooks/use-time-zone"

export function WorkForecast({ forecast, started }: { forecast: Forecast; started: boolean }) {
  const timeZone = useTimeZone()
  if (forecast.status === "completed") return null
  if (forecast.status === "unknown") {
    return <p className="mt-2 text-xs text-slate-400">{forecast.reason === "earlier-estimate" ? "Add estimates to earlier tasks to forecast your workload." : "Add an estimate to see your work plan."}</p>
  }
  const format = (date: Date) => date.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone })
  return (
    <div className="mt-2 space-y-1 text-xs" aria-label="Work forecast">
      <p className={forecast.status === "at-risk" ? "text-orange-600" : "text-green-600"}>
        {forecast.status === "at-risk" ? "At risk" : "On track"} · Est. finish {format(forecast.finishAt!)}
      </p>
      {forecast.resumeBy ? <p className="text-slate-500">{started ? "Continue" : "Start"} by {format(forecast.resumeBy)}</p> : <p className="text-slate-400">Add all estimates to calculate the latest start.</p>}
    </div>
  )
}
