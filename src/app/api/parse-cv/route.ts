import { GoogleGenAI } from '@google/genai'
import { createClient } from '@/lib/supabase/server'
import { normalizeMasterCv, parseJson } from '@/lib/sprint2'

export const runtime = 'nodejs'

export async function POST(request: Request) {
  const supabase = await createClient(); const { data: { user } } = await supabase.auth.getUser()
  if (!user) return Response.json({ error: 'Tu sesión expiró. Volvé a ingresar.' }, { status: 401 })
  const form = await request.formData()
  const images = form.getAll('images').filter((item): item is File => item instanceof File)
  if (!images.length) return Response.json({ error: 'No se recibieron páginas renderizadas del PDF.' }, { status: 400 })
  if (images.length > 3) return Response.json({ error: 'Podés analizar hasta 3 páginas relevantes por carga.' }, { status: 400 })
  if (images.some(image => image.type !== 'image/jpeg' || image.size > 3 * 1024 * 1024)) return Response.json({ error: 'Las páginas renderizadas deben ser JPEG y no superar 3 MB cada una.' }, { status: 400 })
  if (!process.env.GEMINI_API_KEY) return Response.json({ error: 'Falta configurar GEMINI_API_KEY para analizar el CV.' }, { status: 503 })
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [{ role: 'user', parts: [
        { text: 'Estas imágenes son páginas de un CV renderizadas desde PDF. Leé visualmente texto, columnas, tablas, imágenes y diseño. Organizá únicamente la información real en JSON válido con estas cuatro claves string: summary, experience, education, skills. No inventes datos. Si un bloque no aparece en las páginas recibidas, devolvelo vacío. Conservá nombres, fechas, empresas, cargos, logros, estudios y habilidades.' },
        ...(await Promise.all(images.map(async image => ({ inlineData: { mimeType: 'image/jpeg', data: Buffer.from(await image.arrayBuffer()).toString('base64') } })))),
      ] }],
      config: { responseMimeType: 'application/json', temperature: 0.1 },
    })
    return Response.json({ cv: normalizeMasterCv(parseJson(response.text ?? '')), pagesAnalyzed: images.length })
  } catch { return Response.json({ error: 'Gemini no pudo analizar las páginas del CV. Verificá el archivo e intentá nuevamente.' }, { status: 422 }) }
}
