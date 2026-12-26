import { useState } from 'react'
import { findOpenBatches } from '../api/batches'
import { defaultDueDate } from '../lib/feeTerms'
import { formatMoney, localIsoDate } from '../lib/format'
import type { BatchTerms, TermValues } from '../lib/useBatchTerms'
import type { FieldProps } from '../lib/useForm'
import { Lookup } from './Lookup'
import { Input } from './ui'

type BatchTermsFieldsProps = {
  terms: BatchTerms
  /** Only batches of this course are offered. */
  courseId?: number | null
  form: { values: TermValues; field: (name: keyof TermValues) => FieldProps; set: (name: keyof TermValues, value: string) => void }
}

export function BatchTermsFields({ terms, courseId, form }: BatchTermsFieldsProps) {
  const [today] = useState(() => localIsoDate(new Date()))
  const { batch, fee } = terms
  const { feeDiscount, feeDueDate } = form.values
  const toPay = fee === undefined ? undefined : fee - (Number(feeDiscount) || 0)

  return (
    <>
      <Lookup
        label="Batch"
        placeholder="Type a name or code"
        queryKey={['batches', 'open', courseId ?? null]}
        load={(search, signal) => findOpenBatches(search, courseId, signal)}
        error={form.field('batchId').error}
        selected={batch}
        onSelect={option => {
          terms.setBatch(option)
          form.set('batchId', option?.value ?? '')
          if (option) form.set('feeDueDate', defaultDueDate(option.startDate, today))
        }}
      />
      {batch && fee === 0 && <p className="text-sm text-ink-muted">This course is free, so no fee account is created.</p>}
      {batch && fee !== 0 && (
        <>
          <label className="flex items-center gap-2 text-sm text-ink">
            <input type="checkbox" className="size-4 accent-accent" checked={terms.wantsFee} onChange={e => terms.setWantsFee(e.target.checked)} />
            Create a fee account
          </label>
          {terms.charged && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <Input label="Discount" inputMode="decimal" maxLength={13} autoComplete="off" placeholder="0" {...form.field('feeDiscount')} />
                <Input
                  label="Fee due date"
                  type="date"
                  hint={feeDueDate && feeDueDate < today ? 'This has passed, so the fee will be overdue at once.' : undefined}
                  {...form.field('feeDueDate')}
                />
              </div>
              {fee !== undefined && toPay !== undefined && toPay >= 0 && (
                <p className="text-sm text-ink-muted tabular-nums">{`Course fee ${formatMoney(fee)} · to pay ${formatMoney(toPay)}`}</p>
              )}
              {terms.feeFailed && <p className="text-sm text-ink-muted">Couldn't load the course fee, so the amount to pay isn't shown.</p>}
            </>
          )}
        </>
      )}
    </>
  )
}
