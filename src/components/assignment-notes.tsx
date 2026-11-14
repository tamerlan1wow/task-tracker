"use client"

import { useState, useTransition } from "react"
import { addAssignmentNote, updateAssignmentNote, deleteAssignmentNote } from "@/app/note-actions"

export type AssignmentNoteData = {
  id: string
  content: string
  createdAt: Date
  updatedAt: Date
}

type NoteResult = { error?: string; success?: boolean }

export function AssignmentNotes({ assignmentId, notes }: { assignmentId: string; notes: AssignmentNoteData[] }) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState("")
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingContent, setEditingContent] = useState("")
  const [error, setError] = useState("")
  const [pending, startTransition] = useTransition()
  const textareaClass = "w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 resize-y"

  function run(operation: () => Promise<NoteResult>, onSuccess: () => void) {
    setError("")
    startTransition(async () => {
      try {
        const result = await operation()
        if (result.error) { setError(result.error); return }
        onSuccess()
      } catch { setError("Could not save the note. Please try again.") }
    })
  }

  return (
    <div className="mt-3">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="text-xs text-blue-600 hover:text-blue-700 transition">
        Notes ({notes.length})
      </button>
      {open && (
        <section aria-label="Assignment notes" className="mt-3 border border-slate-200 rounded-lg p-4 space-y-4">
          {notes.length === 0 && <p className="text-xs text-slate-400">No notes yet.</p>}
          {notes.map((note) => (
            <article key={note.id} className="border-b border-slate-100 pb-3 last:border-b-0">
              {editingId === note.id ? (
                <div className="space-y-2">
                  <textarea aria-label="Edit note" maxLength={2000} rows={3} value={editingContent} onChange={(event) => setEditingContent(event.target.value)} disabled={pending} className={textareaClass} />
                  <div className="flex gap-4 text-xs">
                    <button disabled={pending || !editingContent.trim()} onClick={() => run(() => updateAssignmentNote(note.id, editingContent), () => setEditingId(null))} className="text-blue-600 hover:text-blue-700 disabled:opacity-40">Save note</button>
                    <button onClick={() => setEditingId(null)} className="text-slate-500 hover:text-slate-700">Cancel</button>
                  </div>
                </div>
              ) : (
                <>
                  <p className="text-sm text-slate-700 whitespace-pre-wrap break-words">{note.content}</p>
                  <div className="mt-2 flex items-center gap-4 flex-wrap text-xs">
                    <span className="text-slate-400">{new Date(note.updatedAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span>
                    <button disabled={pending} onClick={() => { setEditingId(note.id); setEditingContent(note.content); setError("") }} className="text-slate-500 hover:text-blue-600 disabled:opacity-40">Edit note</button>
                    <button disabled={pending} onClick={() => run(() => deleteAssignmentNote(note.id), () => setEditingId(null))} className="text-slate-500 hover:text-red-600 disabled:opacity-40">Delete note</button>
                  </div>
                </>
              )}
            </article>
          ))}
          <form onSubmit={(event) => { event.preventDefault(); run(() => addAssignmentNote(assignmentId, draft), () => setDraft("")) }} className="space-y-2">
            <textarea aria-label="New note" placeholder="Write a note..." value={draft} maxLength={2000} rows={3} disabled={pending} onChange={(event) => setDraft(event.target.value)} className={textareaClass} />
            <button type="submit" disabled={pending || !draft.trim()} className="h-8 px-3 rounded-md bg-blue-600 text-white text-xs hover:bg-blue-700 disabled:opacity-30 transition">Add note</button>
          </form>
          {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
        </section>
      )}
    </div>
  )
}
