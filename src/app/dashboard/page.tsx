import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import DashboardShell from './dashboard-shell'
import { normalizeMasterCv } from '@/lib/sprint2'

export const dynamic = 'force-dynamic'

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const [{ data: profile }, { count: applicationsCount }, { count: interviewsCount }] = await Promise.all([
    supabase.from('profiles').select('full_name, role, master_cv_json').eq('id', user.id).single(),
    supabase.from('applications').select('id', { count: 'exact', head: true }),
    supabase.from('interviews').select('id', { count: 'exact', head: true }).not('scheduled_at', 'is', null),
  ])
  const metadataName = typeof user.user_metadata?.full_name === 'string' ? user.user_metadata.full_name : typeof user.user_metadata?.name === 'string' ? user.user_metadata.name : ''
  return <DashboardShell email={user.email ?? ''} fullName={profile?.full_name || metadataName} role={profile?.role ?? 'user'} initialCv={normalizeMasterCv(profile?.master_cv_json)} kpis={{ applications: applicationsCount ?? 0, interviews: interviewsCount ?? 0 }} />
}
