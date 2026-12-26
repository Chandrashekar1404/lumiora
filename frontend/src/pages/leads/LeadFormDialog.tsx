import { useState } from 'react'
import type { Schemas } from '../../api/contract'
import { useCourseOptions } from '../../api/courses'
import { createLead, leadSourceLabel, leadStatusLabel, updateLead } from '../../api/leads'
import { useCounselorOptions } from '../../api/people'
import { withCurrent } from '../../api/query'
import type { Lead, LeadSource, LeadStatus } from '../../api/types'
import { useInvalidateAll } from '../../api/useInvalidateAll'
import { useAuth } from '../../auth/authContext'
import { leadsCounselors } from '../../auth/roles'
import { Dialog, DialogFooter, Input, Select, Textarea, useToast } from '../../components/ui'
import { changedFields } from '../../lib/changedFields'
import { emailProblem, phoneProblem } from '../../lib/contactRules'
import { localIsoDate } from '../../lib/format'
import { useForm } from '../../lib/useForm'
import { leadName } from './leadLabels'

const sourceOptions = Object.entries(leadSourceLabel).map(([value, label]) => ({ value, label }))
// Converting has its own dialog: it creates the student's account.
const statusOptions = Object.entries(leadStatusLabel).filter(([value]) => value !== 'CONVERTED').map(([value, label]) => ({ value, label }))

/** Adds a lead, or edits `lead`. */
export function LeadFormDialog({ lead, onClose }: { lead?: Lead; onClose: () => void }) {
  // Counselors' new leads are their own, and they may not hand them on.
  const canAssign = leadsCounselors(useAuth().user!.role)
  const courses = useCourseOptions()
  const counselors = useCounselorOptions(canAssign)
  const toast = useToast()
  const invalidateAll = useInvalidateAll()
  const [today] = useState(() => localIsoDate(new Date()))
  const converted = lead?.status === 'CONVERTED'

  const initial = {
    firstName: lead?.firstName ?? '',
    lastName: lead?.lastName ?? '',
    phone: lead?.phone ?? '',
    email: lead?.email ?? '',
    courseId: lead?.courseId ? String(lead.courseId) : '',
    source: lead?.source ?? '',
    followUpDate: lead?.followUpDate ?? '',
    counselorId: lead?.counselorId ? String(lead.counselorId) : '',
    status: lead?.status ?? '',
    lostReason: lead?.lostReason ?? '',
    notes: lead?.notes ?? '',
  }

  function followUpProblem(date: string): string | undefined {
    if (date === initial.followUpDate) return undefined
    if (!date) return 'A follow-up date can be moved, but not removed'
    return date < today ? 'Follow-up date cannot be in the past' : undefined
  }

  const form = useForm({
    initial,
    validate: v =>
      converted
        ? {}
        : {
            firstName: v.firstName ? undefined : 'First name is required',
            phone: phoneProblem(v.phone, 14),
            email: v.email ? emailProblem(v.email) : undefined,
            source: v.source ? undefined : 'Lead source is required',
            followUpDate: followUpProblem(v.followUpDate),
            lostReason: v.status === 'LOST' && !v.lostReason ? 'Say why, for the reports' : undefined,
          },
    send: async v => {
      if (!lead) {
        return createLead({
          firstName: v.firstName,
          lastName: v.lastName || undefined,
          phone: v.phone,
          email: v.email || undefined,
          source: v.source as LeadSource,
          courseId: v.courseId ? Number(v.courseId) : undefined,
          counselorId: v.counselorId ? Number(v.counselorId) : undefined,
          followUpDate: v.followUpDate || undefined,
          notes: v.notes || undefined,
        })
      }
      const { courseId, counselorId, source, status, lostReason, ...texts } = changedFields(initial, v)
      const body: Schemas['LeadUpdateRequest'] = { ...texts }
      if (courseId) body.courseId = Number(courseId)
      if (counselorId) body.counselorId = Number(counselorId)
      if (source) body.source = source as LeadSource
      if (status) body.status = status as LeadStatus
      // The backend drops the reason itself when a lead is reopened.
      if (lostReason && v.status === 'LOST') body.lostReason = lostReason
      if (Object.keys(body).length > 0) return updateLead(lead.id, body)
    },
    onDone: v => {
      toast(lead ? `Saved changes to ${leadName(v)}` : `Added ${leadName(v)}`)
      void invalidateAll()
      onClose()
    },
  })

  return (
    <Dialog
      title={lead ? `Edit ${leadName(lead)}` : 'Add lead'}
      description={converted ? 'This lead is a student now, so only its notes can change here.' : undefined}
      busy={form.busy}
      onClose={onClose}
    >
      <form {...form.formProps} className="flex flex-col gap-4">
        {!converted && (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="First name" maxLength={100} autoComplete="off" {...form.field('firstName')} />
              <Input label="Last name" maxLength={100} autoComplete="off" {...form.field('lastName')} />
            </div>
            <Input label="Phone" type="tel" maxLength={15} autoComplete="off" {...form.field('phone')} />
            <Input label="Email" type="email" maxLength={100} autoComplete="off" hint="Needed to convert this lead to a student." {...form.field('email')} />
            <Select
              label="Course"
              placeholder={lead?.courseId ? undefined : 'Not decided'}
              options={withCurrent(courses.options, lead?.courseId, lead?.courseName)}
              hint={courses.hint}
              {...form.field('courseId')}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Select label="Source" placeholder={lead ? undefined : 'Choose a source'} options={sourceOptions} {...form.field('source')} />
              <Input label="Follow-up date" type="date" min={today} {...form.field('followUpDate')} />
            </div>
            {canAssign && (
              <Select
                label="Counselor"
                placeholder={lead?.counselorId ? undefined : 'Not assigned'}
                options={withCurrent(counselors.options, lead?.counselorId, lead?.counselorName)}
                hint={counselors.hint}
                {...form.field('counselorId')}
              />
            )}
            {lead && <Select label="Status" options={statusOptions} {...form.field('status')} />}
            {form.values.status === 'LOST' && <Input label="Why was it lost?" maxLength={500} autoComplete="off" {...form.field('lostReason')} />}
          </>
        )}
        <Textarea label="Notes" maxLength={500} {...form.field('notes')} />
        <div>
          <DialogFooter error={form.formError} busy={form.busy} submitLabel={lead ? 'Save changes' : 'Add lead'} onCancel={onClose} />
        </div>
      </form>
    </Dialog>
  )
}
