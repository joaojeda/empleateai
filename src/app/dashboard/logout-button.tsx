'use client'
import { createClient } from '@/lib/supabase/client'
export default function LogoutButton(){return <button onClick={async()=>{await createClient().auth.signOut();window.location.assign('/login')}} className="rounded-lg border border-white/10 px-4 py-2 text-sm text-slate-300 transition hover:bg-white/10">Cerrar sesión</button>}
