import { GoogleGenAI } from '@google/genai'
import { createClient } from '@/lib/supabase/server'
import { isCvSection, isRecord, normalizeMasterCv, parseJson, type MasterCv } from '@/lib/sprint2'

export const runtime = 'nodejs'
const allowed = new Set<keyof MasterCv>(['summary', 'experience', 'education', 'skills'])

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return Response.json({ error: 'Tu sesión expiró. Volvé a ingresar.' }, { status: 401 })
  if (!process.env.GEMINI_API_KEY) return Response.json({ error: 'Falta configurar GEMINI_API_KEY.' }, { status: 503 })
  let body: unknown
  try { body = await request.json() } catch { return Response.json({ error: 'El pedido no tiene un JSON válido.' }, { status: 400 }) }
  const payload = isRecord(body) ? body : {}
  const selected = Array.isArray(payload.selectedSections) ? payload.selectedSections.filter((section): section is keyof MasterCv => isCvSection(section) && allowed.has(section)) : []
  const offerText = typeof payload.offerText === 'string' ? payload.offerText.trim() : ''
  if (!offerText || !selected.length) return Response.json({ error: 'Elegí al menos una sección y analizá una oferta primero.' }, { status: 400 })
  const cv: MasterCv = normalizeMasterCv(payload.cv); const instruction = typeof payload.instruction === 'string' ? payload.instruction.slice(0, 2000) : ''
  const prompt = `Reescribí ÚNICAMENTE las secciones seleccionadas del CV para mejorar ATS frente a la oferta. Conservá hechos reales, puestos, empresas y tecnologías; no inventes nada. Mantené el idioma del CV. Respondé SOLO JSON con claves seleccionadas y valores string. Oferta:\n${offerText.slice(0, 30000)}\nCV:\n${JSON.stringify(cv)}\nSecciones seleccionadas: ${selected.join(', ')}\nInstrucción adicional: ${instruction || 'ninguna'}`
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
    const response = await ai.models.generateContent({ model: 'gemini-2.5-flash', contents: prompt, config: { responseMimeType: 'application/json', temperature: 0.2 } })
    const result = normalizeMasterCv(parseJson(response.text ?? ''))
    const refined: MasterCv = { ...cv }
    for (const section of selected) { const value = result[section]; if (typeof value === 'string') refined[section] = value }
    return Response.json({ cv: refined })
  } catch { return Response.json({ error: 'No pudimos ajustar el CV con Gemini. Revisá la clave y reintentá.' }, { status: 502 }) }
}
