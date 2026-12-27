export type MasterCv = { summary: string; experience: string; education: string; skills: string }
type CvSection = keyof MasterCv

export function isCvSection(value: unknown): value is CvSection {
  return value === 'summary' || value === 'experience' || value === 'education' || value === 'skills'
}

export type JobAnalysis = {
  matchScore: number
  matchedKeywords: string[]
  missingKeywords: string[]
  atsFeedback: string
  extractedRequirements: string[]
}

export const emptyAnalysis: JobAnalysis = {
  matchScore: 0,
  matchedKeywords: [],
  missingKeywords: [],
  atsFeedback: '',
  extractedRequirements: [],
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function normalizeMasterCv(value: unknown): MasterCv {
  const source = isRecord(value) ? value : {}
  return {
    summary: typeof source.summary === 'string' ? source.summary.slice(0, 12000) : '',
    experience: typeof source.experience === 'string' ? source.experience.slice(0, 20000) : '',
    education: typeof source.education === 'string' ? source.education.slice(0, 12000) : '',
    skills: typeof source.skills === 'string' ? source.skills.slice(0, 12000) : '',
  }
}

export function hasUsefulMasterCv(cv: MasterCv): boolean {
  return Object.values(cv).some(section => section.trim().length > 0)
}

function stringArray(value: unknown, maxItems = 32): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string').map(item => item.trim()).filter(Boolean).slice(0, maxItems) : []
}

export function normalizeAnalysis(value: unknown): JobAnalysis {
  const source = isRecord(value) ? value : {}
  const score = typeof source.matchScore === 'number' && Number.isFinite(source.matchScore) ? Math.max(0, Math.min(100, Math.round(source.matchScore))) : 0
  return {
    matchScore: score,
    matchedKeywords: stringArray(source.matchedKeywords),
    missingKeywords: stringArray(source.missingKeywords),
    atsFeedback: typeof source.atsFeedback === 'string' ? source.atsFeedback.slice(0, 2000) : '',
    extractedRequirements: stringArray(source.extractedRequirements, 48),
  }
}

export function parseJson(value: string): unknown {
  const cleaned = value.trim().replace(/^```json\s*/i, '').replace(/```$/i, '').trim()
  return JSON.parse(cleaned) as unknown
}

export function calculateLocalMatch(offer: string, cv: MasterCv): JobAnalysis {
  const source = offer.toLowerCase()
  const cvText = Object.values(cv).join(' ').toLowerCase()
  const terms = Array.from(new Set((source.match(/[a-záéíóúñ+#.-]{4,}/gi) ?? []).map(term => term.toLowerCase())))
  const ignored = new Set(['para', 'como', 'este', 'esta', 'entre', 'desde', 'sobre', 'with', 'that', 'your', 'will', 'have', 'the', 'and'])
  const requirements = terms.filter(term => !ignored.has(term)).slice(0, 24)
  const matchedKeywords = requirements.filter(term => cvText.includes(term))
  const missingKeywords = requirements.filter(term => !cvText.includes(term)).slice(0, 12)
  const matchScore = requirements.length ? Math.round((matchedKeywords.length / requirements.length) * 100) : 0
  return { matchScore, matchedKeywords, missingKeywords, extractedRequirements: requirements, atsFeedback: matchScore < 50 ? 'Faltan keywords relevantes; priorizá cubrir requisitos excluyentes sin inventar experiencia.' : 'Buen alineamiento inicial; revisá las keywords faltantes antes de exportar.' }
}
