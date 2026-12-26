import { useState } from 'react'
import { assignLeads } from '../../api/leads'
import { useCounselorPerformance } from '../../api/performance'
import type { Lead } from '../../api/types'
import { AssignDialog } from '../../components/AssignDialog'
import { countLabel, localIsoDate } from '../../lib/format'
import { leadName } from './leadLabels'

const leadCount = (n: number) => countLabel(n, 'lead', 'leads')

export function AssignLeadsDialog({ leads, onDone, onClose }: { leads: Lead[]; onDone: () => void; onClose: () => void }) {
  const [today] = useState(() => localIsoDate(new Date()))
  const counselors = useCounselorPerformance({ from: today, to: today })
  const assigned = leads.filter(l => l.counselorId).length

  return (
    <AssignDialog
      title={leads.length === 1 ? `Assign ${leadName(leads[0])}` : `Assign ${leadCount(leads.length)}`}
      description={assigned > 0 ? `${assigned} of ${leads.length} already with a counselor.` : undefined}
      label="Counselor"
      people={counselors.data?.filter(c => c.active).map(c => ({ id: c.counselorId, name: c.name, load: countLabel(c.openLeads, 'open lead', 'open leads') }))}
      failed={counselors.isError}
      canClear={assigned > 0}
      onAssign={async person => {
        const ids = leads.filter(l => person || l.counselorId).map(l => l.id)
        const changed = await assignLeads(ids, person?.id ?? null)
        if (!person) return `Took ${leadCount(changed)} back`
        return changed === 0 ? `${person.name} already had ${leads.length === 1 ? 'this lead' : 'these leads'}` : `Assigned ${leadCount(changed)} to ${person.name}`
      }}
      onDone={onDone}
      onClose={onClose}
    />
  )
}
