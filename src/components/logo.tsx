import Link from "next/link"
import Image from "next/image"
import logo from "../../public/images/logo.png"

export function Logo({
  size = "md",
  href = "/",
}: {
  size?: "sm" | "md" | "lg"
  href?: string | null
}) {
  const heights = {
    sm: "h-9",
    md: "h-11",
    lg: "h-16",
  }
  const textSizes = {
    sm: "text-base",
    md: "text-lg",
    lg: "text-2xl",
  }

  const content = (
    <span className="inline-flex items-center gap-3">
      <Image
        src={logo}
        alt="Task Tracker"
        className={`${heights[size]} w-auto object-contain`}
      />
      <span
        className={`${textSizes[size]} font-semibold tracking-tight text-slate-900`}
      >
        <span className="text-blue-600">Task</span> Tracker
      </span>
    </span>
  )

  if (href) {
    return (
      <Link href={href} className="inline-flex items-center hover:opacity-80 transition">
        {content}
      </Link>
    )
  }
  return content
}