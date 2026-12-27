import { createClient } from '@supabase/supabase-js'
const email = process.env.ADMIN_EMAIL ?? 'joaquinojeda678@gmail.com'; const password = process.env.ADMIN_PASSWORD
if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY || !password) throw new Error('Set NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and ADMIN_PASSWORD')
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { autoRefreshToken: false, persistSession: false } })
const { data: users, error: listError } = await supabase.auth.admin.listUsers()
if (listError) throw listError
const existing = users.users.find((candidate) => candidate.email?.toLowerCase() === email.toLowerCase())
if (existing) { const removed = await supabase.auth.admin.deleteUser(existing.id); if (removed.error) throw removed.error }
const created = await supabase.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: 'Administrador' } })
if (created.error) throw created.error
const user = created.data.user
if (!user) throw new Error(`Admin user not found for ${email}`)
const result = await supabase.from('profiles').upsert({ id: user.id, role: 'admin', full_name: 'Administrador', email }, { onConflict: 'id' })
if (result.error) throw result.error
console.log(`Admin ready: ${email}`)
