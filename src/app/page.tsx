import Link from "next/link"
import { Header } from "@/components/header"
import { Logo } from "@/components/logo"

export default function Home() {
  return (
    <main className="min-h-screen bg-white">
      <Header />

      {/* ============ HERO ============ */}
      <section
        className="relative bg-cover bg-center bg-no-repeat min-h-[85vh] flex items-center"
        style={{ backgroundImage: "url('/images/we-want-you-recruitment-g65s0i7bj2dgm15h.webp')" }}
      >
        <div className="absolute inset-0 bg-slate-900/60" />

        <div className="relative w-full max-w-6xl mx-auto px-6 py-32">
          <p className="text-xs uppercase tracking-[0.25em] text-blue-400 font-medium mb-8">
            Plan smarter
          </p>

          <h1 className="text-5xl md:text-7xl lg:text-8xl font-bold tracking-tight text-white leading-[1.05] max-w-4xl">
            Stop stressing
            <br />
            about deadlines.
            <br />
            <span className="text-blue-400">Start knowing</span>
            <br />
            <span className="text-blue-400">when to begin.</span>
          </h1>

          <p className="mt-10 text-lg md:text-xl text-white/70 max-w-2xl leading-relaxed">
            Task Tracker shows you not just when assignments are due, but the
            best day to start working on them, based on your own time
            estimates.
          </p>

          <div className="mt-12 flex flex-col sm:flex-row gap-4">
            <Link
              href="/register"
              className="h-14 px-10 inline-flex items-center justify-center rounded-md bg-blue-600 text-white font-medium text-base hover:bg-blue-700 shadow-2xl shadow-blue-600/40 transition"
            >
              Get started free
            </Link>
            <Link
              href="/login"
              className="h-14 px-10 inline-flex items-center justify-center rounded-md bg-white/10 backdrop-blur text-white font-medium text-base border border-white/20 hover:bg-white/20 transition"
            >
              Sign in
            </Link>
          </div>
        </div>
      </section>

      {/* ============ FEATURES ============ */}
      <section className="border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-6 py-32">
          <div className="mb-20 max-w-2xl">
            <p className="text-xs uppercase tracking-[0.25em] text-blue-600 font-medium mb-6">
              Features
            </p>
            <h2 className="text-4xl md:text-5xl font-bold tracking-tight text-slate-900 leading-tight">
              Everything you need, in one quiet place
            </h2>
          </div>

          <div className="space-y-px bg-slate-200 border-y border-slate-200">
            {[
              {
                n: "01",
                title: "Deadlines, unified",
                text: "Every assignment from every course in one view. No more switching between tabs to remember what's due.",
              },
              {
                n: "02",
                title: "Progress that stays honest",
                text: "Mark completion as you go. See at a glance what's done, what's half-finished, and what you haven't touched.",
              },
              {
                n: "03",
                title: "Smart start dates",
                text: "Tell us how many hours a task will take. We tell you the latest day you should start.",
              },
              {
                n: "04",
                title: "A calendar that plans for you",
                text: "See the entire semester at once. Click any assignment to see everything: due date, estimated time, recommended start, and progress.",
              },
            ].map((f) => (
              <div
                key={f.n}
                className="bg-white py-14 grid md:grid-cols-[120px_1fr_1fr] gap-8 items-start"
              >
                <p className="text-sm font-mono text-blue-600">{f.n}</p>
                <h3 className="text-2xl md:text-3xl font-semibold tracking-tight text-slate-900">
                  {f.title}
                </h3>
                <p className="text-base text-slate-500 leading-relaxed max-w-lg">
                  {f.text}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============ HOW IT WORKS ============ */}
      <section className="border-b border-slate-200 bg-slate-50/40">
        <div className="max-w-6xl mx-auto px-6 py-32">
          <div className="mb-20 max-w-2xl">
            <p className="text-xs uppercase tracking-[0.25em] text-blue-600 font-medium mb-6">
              How it works
            </p>
            <h2 className="text-4xl md:text-5xl font-bold tracking-tight text-slate-900 leading-tight">
              Three steps. That&apos;s the whole app.
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-px bg-slate-200 border border-slate-200 rounded-lg overflow-hidden">
            {[
              {
                step: "1",
                title: "Add your courses",
                text: "One entry per subject. Give each a color to make them easy to spot.",
              },
              {
                step: "2",
                title: "Add assignments",
                text: "Title, due date, difficulty, and how many hours you think it'll take.",
              },
              {
                step: "3",
                title: "Open your plan",
                text: "Every assignment gets a recommended start date. See the whole semester in the calendar.",
              },
            ].map((s) => (
              <div key={s.step} className="bg-white p-10">
                <div className="w-12 h-12 rounded-full bg-blue-600 text-white flex items-center justify-center text-lg font-semibold shadow-sm shadow-blue-600/30">
                  {s.step}
                </div>
                <h3 className="mt-6 text-xl font-semibold tracking-tight text-slate-900">
                  {s.title}
                </h3>
                <p className="mt-3 text-base text-slate-500 leading-relaxed">
                  {s.text}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============ FOOTER ============ */}
      <footer className="border-t border-slate-200">
        <div className="max-w-6xl mx-auto px-6 py-10 flex flex-col sm:flex-row items-center justify-between gap-4">
          <Logo size="sm" href="/" />
          <p className="text-xs text-slate-400">
            © 2026 Task Tracker. Built for students.
          </p>
        </div>
      </footer>
    </main>
  )
}