import type { ExamResult, SheetRow } from '../../api/types'

/** `result` can be a removed one: marks for it are an update, not a new result. */
export type ResultRow = { studentId: number; name: string; email: string; result?: ExamResult }
export type Entry = { marks: string; remarks: string }
/** What was changed and is not saved yet, by student. */
export type Entries = Record<number, Entry>

/** The enrolled students, plus those with a result who are no longer enrolled, by name. */
export function resultRows(students: SheetRow[], results: ExamResult[]): ResultRow[] {
  const byStudent = new Map(results.map(r => [r.studentId, r]))
  const enrolled = new Set(students.map(s => s.studentId))
  return [
    ...students.map(s => ({ studentId: s.studentId, name: s.studentName, email: s.studentEmail, result: byStudent.get(s.studentId) })),
    ...results.filter(r => r.active && !enrolled.has(r.studentId)).map(r => ({ studentId: r.studentId, name: r.studentName, email: r.studentEmail, result: r })),
  ].sort((a, b) => a.name.localeCompare(b.name))
}

export function storedEntry({ result }: ResultRow): Entry {
  return result?.active ? { marks: String(result.marks), remarks: result.remarks ?? '' } : { marks: '', remarks: '' }
}

export function trimmedEntry(row: ResultRow, entries: Entries): Entry {
  const { marks, remarks } = entries[row.studentId] ?? storedEntry(row)
  return { marks: marks.trim(), remarks: remarks.trim() }
}

/** '40.0' is the same as 40, but an empty field is not 0. */
const sameMarks = (a: string, b: string) => a === b || (a !== '' && b !== '' && Number(a) === Number(b))

export function isChanged(row: ResultRow, entries: Entries): boolean {
  const before = storedEntry(row)
  const now = trimmedEntry(row, entries)
  return !sameMarks(before.marks, now.marks) || before.remarks !== now.remarks
}

/** Emptied marks take the stored result away. */
export function isRemoval(row: ResultRow, entries: Entries): boolean {
  return Boolean(row.result?.active) && trimmedEntry(row, entries).marks === ''
}
