import { GoogleGenAI } from '@google/genai'
import { createClient } from '@/lib/supabase/server'
import { normalizeAnalysis, normalizeMasterCv, parseJson, type MasterCv } from '@/lib/sprint2'

export const runtime = 'nodejs'

function errorResponse(message: string, status = 400) { return Response.json({ error: message }, { status }) }

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return errorResponse('Tu sesión expiró. Volvé a ingresar.', 401)
  if (!process.env.GEMINI_API_KEY) return errorResponse('Falta configurar GEMINI_API_KEY en el entorno del servidor.', 503)

  const { data: profile, error: profileError } = await supabase.from('profiles').select('master_cv_json').eq('id', user.id).single()
  if (profileError) return errorResponse('No pudimos cargar tu CV maestro.', 500)
  const masterCv: MasterCv = normalizeMasterCv(profile.master_cv_json)

  const form = await request.formData()
  const offerText = String(form.get('offerText') ?? '').trim()
  const file = form.get('file')
  if (!offerText && !(file instanceof File)) return errorResponse('Pegá una oferta o cargá una imagen/PDF para analizar.')
  if (file instanceof File && file.size > 10 * 1024 * 1024) return errorResponse('El archivo no puede superar los 10 MB.')
  if (file instanceof File && !['application/pdf', 'image/png', 'image/jpeg', 'image/webp'].includes(file.type)) return errorResponse('Usá un PDF, PNG, JPG o WEBP.')

  const parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [{ text: `OFERTA LABORAL:\n${offerText || '(ver archivo adjunto)'}` }]
  if (file instanceof File) parts.push({ inlineData: { mimeType: file.type, data: Buffer.from(await file.arrayBuffer()).toString('base64') } })
  parts.push({ text: `CV MAESTRO REAL:\n${JSON.stringify(masterCv)}` })
  const prompt = `Analizá esta oferta contra el CV maestro real. Respondé SOLO JSON válido con exactamente estas claves: matchScore (entero 0-100), matchedKeywords (array de strings), missingKeywords (array de strings), atsFeedback (string breve en español), extractedRequirements (array de strings). Sé estricto: ponderá experiencia y seniority, penalizá requisitos excluyentes ausentes y no inventes trayectoria. El puntaje no debe superar 60 si faltan requisitos clave.`
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
    const response = await ai.models.generateContent({ model: 'gemini-2.5-flash', contents: [{ role: 'user', parts: [{ text: prompt }, ...parts] }], config: { responseMimeType: 'application/json', temperature: 0.15 } })
    const analysis = normalizeAnalysis(parseJson(response.text ?? ''))
    return Response.json({ analysis, offerText: offerText || 'Oferta adjunta' })
  } catch { return errorResponse('Gemini no pudo analizar la oferta. Revisá la configuración y reintentá.', 502) }
}
