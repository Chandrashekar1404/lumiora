import { useLocation } from 'react-router'
import { useAuth } from '../../auth/authContext'
import { roleHome } from '../../auth/roles'
import { Tabs } from '../../components/ui'

export function CourseTabs() {
  const { pathname } = useLocation()
  const courses = `${roleHome(useAuth().user!.role)}/courses`
  const batches = `${courses}/batches`
  return (
    <Tabs
      label="Courses and batches"
      items={[
        { to: courses, label: 'Courses', current: pathname !== batches },
        { to: batches, label: 'Batches', current: pathname === batches },
      ]}
    />
  )
}
