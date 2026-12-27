import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import { createClient } from '@/lib/supabase/server'
import { isRecord, normalizeMasterCv } from '@/lib/sprint2'

export const runtime = 'nodejs'

function wrap(text: string, maxWidth: number, font: Awaited<ReturnType<PDFDocument['embedFont']>>, size: number) {
  const words = text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean); const lines: string[] = []; let line = ''
  for (const word of words) { const next = line ? `${line} ${word}` : word; if (font.widthOfTextAtSize(next, size) > maxWidth && line) { lines.push(line); line = word } else line = next }
  if (line) lines.push(line); return lines
}

export async function POST(request: Request) {
  const supabase = await createClient(); const { data: { user } } = await supabase.auth.getUser()
  if (!user) return Response.json({ error: 'Tu sesión expiró.' }, { status: 401 })
  let body: unknown
  try { body = await request.json() } catch { return Response.json({ error: 'El pedido no tiene un JSON válido.' }, { status: 400 }) }
  const payload = isRecord(body) ? body : {}
  const cv = normalizeMasterCv(payload.cv); const name = typeof payload.name === 'string' ? payload.name.slice(0, 160) : ''
  const pdf = await PDFDocument.create(); const regular = await pdf.embedFont(StandardFonts.Helvetica); const bold = await pdf.embedFont(StandardFonts.HelveticaBold)
  const sections: Array<[string, string]> = [['PERFIL PROFESIONAL', cv.summary], ['EXPERIENCIA LABORAL', cv.experience], ['EDUCACIÓN Y CERTIFICACIONES', cv.education], ['HABILIDADES', cv.skills]]
  let page = pdf.addPage([595, 842]); const margin = 54; const width = page.getWidth() - margin * 2; let y = 790
  page.drawText(name || user.email || 'CV profesional', { x: margin, y, size: 20, font: bold, color: rgb(0.08, 0.08, 0.1) }); y -= 34
  for (const [title, content] of sections) { if (!content.trim()) continue; if (y < 110) { page = pdf.addPage([595, 842]); y = 790 }; page.drawText(title, { x: margin, y, size: 11, font: bold, color: rgb(0.16, 0.2, 0.35) }); y -= 18
    for (const line of wrap(content, width, regular, 10.5)) { if (y < 55) { page = pdf.addPage([595, 842]); y = 790 }; page.drawText(line, { x: margin, y, size: 10.5, font: regular, color: rgb(0.12, 0.12, 0.14) }); y -= 15 }
    y -= 14
  }
  const bytes = await pdf.save()
  return new Response(Buffer.from(bytes), { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': 'attachment; filename="empleate-cv-ats.pdf"' } })
}
