import Link from "next/link"
import { Logo } from "@/components/logo"

export const metadata = { title: "Privacy — Task Tracker" }

export default function PrivacyPage() {
  return (
    <main className="max-w-3xl mx-auto px-6 py-10 text-slate-700">
      <Logo />
      <h1 className="mt-8 text-2xl font-semibold text-slate-900">How your data is used</h1>
      <div className="mt-6 space-y-5 text-sm leading-relaxed">
        <p>Task Tracker is a personal study planner with manual data entry. Read this explanation before creating an account or entering study data.</p>
        <h2 className="text-base font-semibold text-slate-900">What is stored and why</h2>
        <p>Your name, email address and a bcrypt password hash are stored in the application PostgreSQL database to create your account and check sign-in credentials. Your password is hashed before storage; it is not stored as plain text.</p>
        <p>The database also stores your courses, task titles and descriptions, deadlines, difficulty, task type, estimates, progress, notes, recorded work time and timer state. Your daily study hours, completion history and personal adaptive estimates support start-date recommendations and workload forecasts. Reminder records and read status support in-app notifications.</p>
        <h2 className="text-base font-semibold text-slate-900">Access and session</h2>
        <p>Study records are linked to your account ID. The application checks your signed-in session and ownership before reading or changing private records. A session cookie keeps you signed in; the session contains your account identifier and account details.</p>
        <p>The person or organization operating this deployment and administrators with access to its database or server can access stored data. Account separation in the interface does not prevent this administrative access. Avoid entering sensitive information you do not need for study planning.</p>
        <h2 className="text-base font-semibold text-slate-900">Scope and controls</h2>
        <p>This application does not connect to Brightspace or import university data. Its planning calculations use the study data you enter. This explanation does not make guarantees about analytics, hosting-provider processing or external services used by a particular deployment.</p>
        <p>You can edit or delete your courses, assignments and notes using the available controls. There is currently no account deletion or data export control. For questions about deployment access, retention or account removal, contact the operator who provided this installation.</p>
      </div>
      <nav aria-label="Privacy navigation" className="mt-8 flex flex-wrap gap-6 text-sm text-blue-600">
        <Link href="/register">Create account</Link><Link href="/login">Sign in</Link><Link href="/dashboard">Dashboard</Link>
      </nav>
    </main>
  )
}
