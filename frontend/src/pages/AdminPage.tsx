import { AdminPanel } from '../components/AdminPanel'
import { usePageTitle } from '../usePageTitle'

export function AdminPage() {
  usePageTitle('Admin')
  return <AdminPanel />
}
