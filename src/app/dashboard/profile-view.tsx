'use client'

import { ChangeEvent, useCallback, useEffect, useRef, useState } from 'react'
import { renderAsync } from 'docx-preview'
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist'
import { createClient } from '@/lib/supabase/client'
import type { MasterCv } from '@/lib/sprint2'

GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs'

type PreviewDocument = { file: File; kind: 'pdf' | 'docx'; page: number; pageCount: number; imageUrl?: string; objectUrl: string }
type Status = { kind: 'loading' | 'success' | 'error'; text: string } | null

async function renderPdfPage(file: File, pageNumber: number, scale: number) {
  const loadingTask = getDocument({ data: new Uint8Array(await file.arrayBuffer()) })
  let pdf: Awaited<typeof loadingTask.promise> | null = null
  let canvas: HTMLCanvasElement | null = null
  try {
    pdf = await loadingTask.promise
    const page = await pdf.getPage(pageNumber)
    const viewport = page.getViewport({ scale })
    canvas = document.createElement('canvas')
    canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height)
    if (!canvas.getContext('2d')) throw new Error('No se pudo preparar la vista previa.')
    await page.render({ canvas, viewport }).promise
    const imageUrl = canvas.toDataURL('image/jpeg', 0.88)
    page.cleanup()
    return { imageUrl, pageCount: pdf.numPages }
  } finally {
    if (canvas) { canvas.width = 1; canvas.height = 1 }
    if (pdf) await pdf.cleanup()
    await loadingTask.destroy()
  }
}

function DocxPreview({ file, containerRef, expanded, onReady, onError }: { file: File; containerRef: React.RefObject<HTMLDivElement | null>; expanded: boolean; onReady: () => void; onError: (message: string) => void }) {
  useEffect(() => {
    let active = true
    const container = containerRef.current
    if (!container) return
    container.replaceChildren()
    renderAsync(file, container, undefined, { breakPages: true, inWrapper: true }).then(() => { if (active) onReady() }).catch(() => { if (active) onError('No pudimos renderizar este DOCX. Probá con otro archivo.') })
    return () => { active = false; container.replaceChildren() }
  }, [containerRef, file, onError, onReady])
  return <div ref={containerRef} className={`${expanded ? 'max-h-[calc(100vh-150px)]' : 'max-h-[560px]'} overflow-auto rounded-xl bg-white p-2 text-slate-900 sm:p-4 [&_.docx-wrapper]:bg-white [&_.docx]:mx-auto [&_.docx]:my-2 [&_.docx]:shadow-none`} />
}

function PreviewModal({ preview, busy, containerRef, onClose, onReady, onError, onPage }: { preview: PreviewDocument; busy: boolean; containerRef: React.RefObject<HTMLDivElement | null>; onClose: () => void; onReady: () => void; onError: (message: string) => void; onPage: (page: number) => void }) {
  const modalRef = useRef<HTMLDivElement | null>(null)
  const closeButtonRef = useRef<HTMLButtonElement | null>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    closeButtonRef.current?.focus()
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); onClose(); return }
      if (event.key !== 'Tab') return
      const focusable = modalRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')
      if (!focusable?.length) return
      const first = focusable[0]; const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', handleKey)
    return () => { document.removeEventListener('keydown', handleKey); previousFocusRef.current?.focus() }
  }, [onClose])

  return <div role="dialog" aria-modal="true" aria-label={`Vista ampliada de ${preview.file.name}`} className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2 backdrop-blur-sm sm:p-6" onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}>
    <div ref={modalRef} className="flex max-h-[96vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0b0c12] shadow-2xl">
      <div className="flex min-h-14 items-center justify-between gap-3 border-b border-white/10 px-3 sm:px-5"><span className="min-w-0 truncate text-sm text-slate-300">{preview.file.name}</span><div className="flex items-center gap-2">{preview.kind === 'pdf' && <span className="text-xs text-slate-500">Página {preview.page}/{preview.pageCount}</span>}<button ref={closeButtonRef} onClick={onClose} aria-label="Cerrar vista ampliada" className="min-h-10 rounded-lg border border-white/10 px-3 text-xs text-slate-300 hover:bg-white/10">Cerrar ✕</button></div></div>
      <div className="min-h-0 overflow-auto p-2 sm:p-5">{preview.kind === 'pdf' && preview.imageUrl ? <img src={preview.imageUrl} alt={`Vista ampliada de ${preview.file.name}, página ${preview.page}`} className="mx-auto h-auto max-h-[calc(100vh-170px)] max-w-full object-contain" /> : <DocxPreview file={preview.file} containerRef={containerRef} expanded onReady={onReady} onError={onError} />}</div>
      {preview.kind === 'pdf' && preview.pageCount > 1 && <div className="flex items-center justify-center gap-4 border-t border-white/10 px-3 py-3"><button onClick={() => onPage(preview.page - 1)} disabled={preview.page <= 1 || busy} className="min-h-10 rounded-lg border border-white/10 px-4 text-xs text-slate-300 disabled:opacity-40">← Anterior</button><button onClick={() => onPage(preview.page + 1)} disabled={preview.page >= preview.pageCount || busy} className="min-h-10 rounded-lg border border-white/10 px-4 text-xs text-slate-300 disabled:opacity-40">Siguiente →</button></div>}
    </div>
  </div>
}
export default function ProfileView({ initialCv }: { initialCv: MasterCv }) {
  const [cv, setCv] = useState(initialCv); const [busy, setBusy] = useState(false); const [status, setStatus] = useState<Status>(null); const [preview, setPreview] = useState<PreviewDocument | null>(null); const [previewBusy, setPreviewBusy] = useState(false); const [expanded, setExpanded] = useState(false); const requestIdRef = useRef(0); const objectUrlRef = useRef<string | null>(null); const docxContainerRef = useRef<HTMLDivElement | null>(null); const modalDocxContainerRef = useRef<HTMLDivElement | null>(null)
  const blocks: Array<[keyof MasterCv, string, string]> = [['summary', 'Sobre mí / Perfil profesional', 'Contá brevemente quién sos y qué valor aportás.'], ['experience', 'Experiencia laboral', 'Puestos, logros y responsabilidades relevantes.'], ['education', 'Educación y certificaciones', 'Formación académica, cursos y certificaciones.'], ['skills', 'Habilidades técnicas y blandas', 'Tecnologías, herramientas y fortalezas personales.']]
  const handleDocxReady = useCallback(() => { setPreviewBusy(false); setStatus({ kind: 'success', text: 'DOCX listo para recorrer.' }) }, [])
  const handleDocxError = useCallback((message: string) => { setPreviewBusy(false); setStatus({ kind: 'error', text: message }) }, [])
  const closeExpanded = useCallback(() => setExpanded(false), [])
  useEffect(() => () => { if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current) }, [])
  function clearPreview() { requestIdRef.current += 1; if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current); objectUrlRef.current = null; setPreviewBusy(false); setExpanded(false); setPreview(null); setStatus({ kind: 'success', text: 'Archivo quitado. Podés elegir otro documento.' }) }
  async function showPdfPage(file: File, page: number, id: number, current?: PreviewDocument, fullscreen = expanded) { setPreviewBusy(true); setStatus({ kind: 'loading', text: `Preparando vista previa · página ${page}…` }); try { const rendered = await renderPdfPage(file, page, fullscreen ? 1.65 : 1.35); if (id !== requestIdRef.current) return; setPreview({ file, kind: 'pdf', page, pageCount: rendered.pageCount, imageUrl: rendered.imageUrl, objectUrl: current?.objectUrl ?? '' }); setStatus({ kind: 'success', text: 'PDF listo para recorrer.' }) } catch (error) { if (id === requestIdRef.current) setStatus({ kind: 'error', text: error instanceof Error ? error.message : 'No pudimos mostrar este PDF.' }) } finally { if (id === requestIdRef.current) setPreviewBusy(false) } }
  async function fileChange(event: ChangeEvent<HTMLInputElement>) { const file = event.target.files?.[0]; event.target.value = ''; if (!file) return; const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf'); const isDocx = file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' || file.name.toLowerCase().endsWith('.docx'); if (!isPdf && !isDocx) { setStatus({ kind: 'error', text: 'Elegí un archivo PDF o DOCX.' }); return }; if (file.size > 10 * 1024 * 1024) { setStatus({ kind: 'error', text: 'El archivo supera el límite de 10 MB.' }); return }; if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current); const id = ++requestIdRef.current; setExpanded(false); setPreview(null); setPreviewBusy(false); const objectUrl = isDocx ? URL.createObjectURL(file) : ''; objectUrlRef.current = objectUrl || null; if (isDocx) { setPreview({ file, kind: 'docx', page: 1, pageCount: 1, objectUrl }); setStatus({ kind: 'loading', text: 'Cargando vista previa DOCX local…' }); return }; await showPdfPage(file, 1, id) }
  async function changePdfPage(page: number) { if (!preview || preview.kind !== 'pdf' || page < 1 || page > preview.pageCount || previewBusy) return; await showPdfPage(preview.file, page, requestIdRef.current, preview) }
  async function openExpanded() { if (!preview) return; setExpanded(true); if (preview.kind === 'pdf') await showPdfPage(preview.file, preview.page, requestIdRef.current, preview, true) }
  async function save() { setBusy(true); setStatus({ kind: 'loading', text: 'Guardando…' }); try { const client = createClient(); const { data: { user } } = await client.auth.getUser(); if (!user) { setStatus({ kind: 'error', text: 'Tu sesión expiró.' }); return }; const { data, error } = await client.from('profiles').update({ master_cv_json: cv, updated_at: new Date().toISOString() }).eq('id', user.id).select('id').single(); setStatus(error || !data ? { kind: 'error', text: 'No pudimos guardar los cambios.' } : { kind: 'success', text: 'Guardado correctamente · recién actualizado' }) } catch { setStatus({ kind: 'error', text: 'No pudimos conectar con Supabase. Intentá nuevamente.' }) } finally { setBusy(false) } }
  return <div className="pt-2"><div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end"><div><p className="text-xs uppercase tracking-[0.2em] text-indigo-300">Paso 1 · Base</p><h1 className="mt-3 text-3xl font-semibold tracking-tight">Mi perfil base</h1><p className="mt-2 max-w-xl text-sm leading-6 text-slate-400">Cargá una vez tu CV maestro. Después podrás adaptarlo a cada oportunidad sin perder tu historia.</p></div><button onClick={save} disabled={busy} className="min-h-11 rounded-xl bg-indigo-500 px-5 text-sm font-semibold hover:bg-indigo-400 disabled:opacity-60">{busy ? 'Guardando…' : 'Guardar perfil'}</button></div><div className="mt-8 grid gap-5 lg:grid-cols-[1fr_1.15fr]"><div className="space-y-5"><div className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 sm:p-6"><div className="flex items-center justify-between gap-3"><div><p className="font-medium">Importá tu CV</p><p className="mt-2 text-sm leading-6 text-slate-500">Subí CV en formato PDF o DOCX para verlo aquí.</p></div>{preview && <button onClick={clearPreview} className="min-h-10 rounded-lg px-3 text-xs text-slate-400 hover:bg-white/10">Limpiar</button>}</div><label className="mt-5 flex min-h-24 cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-indigo-400/30 bg-indigo-500/5 px-4 text-center hover:bg-indigo-500/10"><span className="text-2xl text-indigo-300">↑</span><span className="mt-2 text-sm text-indigo-200">Cargar documento CV</span><span className="mt-1 text-xs text-slate-600">PDF/DOCX · hasta 10 MB</span><input type="file" accept="application/pdf,.pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.docx" onChange={fileChange} className="sr-only" /></label>{preview && !expanded && <div className="mt-4 overflow-hidden rounded-2xl border border-white/10 bg-black/20"><div className="flex items-center justify-between gap-3 border-b border-white/10 px-3 py-2 text-xs text-slate-400"><span className="min-w-0 truncate">{preview.file.name}</span><div className="flex items-center gap-2">{preview.kind === 'pdf' && <span>Página {preview.page}/{preview.pageCount}</span>}<button onClick={openExpanded} aria-label="Ampliar vista previa" title="Ampliar" className="min-h-9 rounded-lg border border-white/10 px-2.5 text-slate-300 hover:bg-white/10">⤢ <span className="sr-only">Ampliar</span></button></div></div>{preview.kind === 'pdf' && preview.imageUrl ? <div className="p-2 sm:p-3"><img src={preview.imageUrl} alt={`Vista previa de ${preview.file.name}, página ${preview.page}`} className="max-h-[560px] w-full rounded-xl object-contain" />{preview.pageCount > 1 && <div className="mt-3 flex items-center justify-between gap-3"><button onClick={() => changePdfPage(preview.page - 1)} disabled={preview.page <= 1 || previewBusy} className="min-h-10 rounded-lg border border-white/10 px-3 text-xs text-slate-300 disabled:opacity-40">← Anterior</button><span className="text-[11px] text-slate-500">Recorré las páginas del documento</span><button onClick={() => changePdfPage(preview.page + 1)} disabled={preview.page >= preview.pageCount || previewBusy} className="min-h-10 rounded-lg border border-white/10 px-3 text-xs text-slate-300 disabled:opacity-40">Siguiente →</button></div>}</div> : <div className="p-2 sm:p-3"><DocxPreview file={preview.file} containerRef={docxContainerRef} expanded={false} onReady={handleDocxReady} onError={handleDocxError} /></div>}</div>}{previewBusy && <p role="status" className="mt-3 text-xs text-indigo-200">Preparando vista previa local…</p>}{status && <p role={status.kind === 'error' ? 'alert' : 'status'} className={`mt-4 text-xs ${status.kind === 'error' ? 'text-rose-300' : status.kind === 'loading' ? 'text-indigo-200' : 'text-emerald-300'}`}>{status.text}</p>}</div></div><div className="grid gap-4">{blocks.map(([key, title, hint]) => <label key={key} className="block rounded-3xl border border-white/10 bg-white/[0.03] p-5"><div className="flex items-center justify-between gap-3"><span className="text-sm font-medium">{title}</span><span className="text-xs text-slate-600">Editable</span></div><p className="mt-1 text-xs text-slate-600">{hint}</p><textarea value={cv[key]} onChange={e => setCv({ ...cv, [key]: e.target.value })} placeholder="Todavía no hay contenido en este bloque…" className="mt-4 min-h-28 w-full resize-y rounded-2xl border border-white/10 bg-black/10 p-3 text-sm leading-6 text-slate-300 outline-none placeholder:text-slate-700 focus:border-indigo-400" /></label>)}</div></div>{expanded && preview && <PreviewModal preview={preview} busy={previewBusy} containerRef={modalDocxContainerRef} onClose={closeExpanded} onReady={handleDocxReady} onError={handleDocxError} onPage={changePdfPage} />}</div>
}
