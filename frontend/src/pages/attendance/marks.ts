import type { AttendanceStatus, SheetRow } from '../../api/types'

export type Mark = { status: AttendanceStatus | null; remarks: string }
/** What was changed on the sheet and is not saved yet, by student. */
export type Marks = Record<number, Mark>

export const stored = (row: SheetRow): Mark => ({ status: row.status, remarks: row.remarks ?? '' })

/** The rows that differ from what is stored. */
export function changedRows(rows: SheetRow[], marks: Marks): SheetRow[] {
  return rows.filter(row => {
    const mark = marks[row.studentId]
    return mark?.status && (mark.status !== row.status || mark.remarks.trim() !== stored(row).remarks)
  })
}
