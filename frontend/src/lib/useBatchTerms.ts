import { useState } from 'react'
import type { BatchOption } from '../api/batches'
import { useCourse } from '../api/courses'
import { discountProblem } from './feeTerms'
import type { FormErrors } from './useForm'

export type TermValues = { batchId: string; feeDiscount: string; feeDueDate: string }

export const noTerms: TermValues = { batchId: '', feeDiscount: '', feeDueDate: '' }

/** The batch a student joins and what they are charged: shared by converting a lead and enrolling a student. */
export function useBatchTerms() {
  const [batch, setBatch] = useState<BatchOption | null>(null)
  const [wantsFee, setWantsFee] = useState(true)
  const course = useCourse(batch?.courseId ?? null)
  const fee = course.data ? (course.data.fee ?? 0) : undefined
  // The backend makes no fee account for a free course.
  const charged = wantsFee && fee !== 0

  return {
    batch,
    setBatch,
    wantsFee,
    setWantsFee,
    fee,
    feeFailed: course.isError,
    charged,
    problems: (v: TermValues): FormErrors<TermValues> => ({
      batchId: v.batchId ? undefined : 'Choose a batch from the list',
      feeDiscount: charged ? discountProblem(v.feeDiscount, fee) : undefined,
      feeDueDate: charged && v.batchId && !v.feeDueDate ? 'Fee due date is required' : undefined,
    }),
    body: (v: TermValues) => ({
      batchId: Number(v.batchId),
      createFeeAccount: charged,
      ...(charged && { feeDiscount: v.feeDiscount ? Number(v.feeDiscount) : undefined, feeDueDate: v.feeDueDate }),
    }),
  }
}

export type BatchTerms = ReturnType<typeof useBatchTerms>
