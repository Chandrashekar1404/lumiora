import { useLocation } from 'react-router'
import { useAuth } from '../../auth/authContext'
import { roleHome } from '../../auth/roles'
import { Tabs } from '../../components/ui'

export function FeeTabs() {
  const { pathname } = useLocation()
  const fees = `${roleHome(useAuth().user!.role)}/fees`
  const payments = `${fees}/payments`
  return (
    <Tabs
      label="Fees and payments"
      items={[
        { to: fees, label: 'Fees', current: pathname !== payments },
        { to: payments, label: 'Payments', current: pathname === payments },
      ]}
    />
  )
}
