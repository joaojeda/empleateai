'use client'

import { useEffect, useState, type CSSProperties } from 'react'

type Props = { displayName: string; onPrepare: () => void }
type Phase = 'pending' | 'entering' | 'ready'

const lineWidths = ['w-full', 'w-[88%]', 'w-[94%]', 'w-[83%]', 'w-[67%]', 'w-[92%]', 'w-[72%]', 'w-[86%]', 'w-[58%]', 'w-[78%]', 'w-[90%]', 'w-[64%]']
const lineDelays = ['1100ms', '1250ms', '1400ms', '1500ms', '1600ms', '1700ms', '1850ms', '1950ms', '2050ms', '2200ms', '2300ms', '2400ms']
const steps = [
  ['PASO 1', 'Mi perfil base', 'Cargá tus estudios, experiencia y habilidades una sola vez.'],
  ['PASO 2', 'Preparar CV', 'Adaptalo a cada oferta y exportá una versión para filtros ATS.'],
  ['PASO 3', 'Postulaciones', 'Anotá qué enviaste, a quién y cuándo, en un solo lugar.'],
  ['PASO 4', 'Entrevistas', 'Agendalas para no dejar ninguna oportunidad colgada.'],
] as const

function timedStyle(delay: string, phase?: string): CSSProperties {
  return { '--d': delay, ...(phase ? { '--f': phase } : {}) } as CSSProperties
}

export default function WelcomeView({ displayName, onPrepare }: Props) {
  const [phase, setPhase] = useState<Phase>('pending')

  useEffect(() => {
    const storageKey = 'empleateai:welcome-intro-seen'
    if (window.sessionStorage.getItem(storageKey)) {
      setPhase('ready')
      return
    }
    window.sessionStorage.setItem(storageKey, '1')
    requestAnimationFrame(() => setPhase('entering'))
  }, [])

  const entering = phase === 'entering'
  const animationClass = phase === 'ready' ? '' : `welcome-animated${entering ? ' anim-running' : ''}`
  const playClass = ''
  const introClass = phase === 'pending' ? 'welcome-intro-pending' : ''

  return <section className={`relative mx-auto max-w-[1180px] overflow-x-clip px-1 pb-8 pt-2 sm:px-2 lg:pt-8 ${introClass}`}>
    <div className={`pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-indigo-500/10 blur-3xl ${animationClass}${playClass} anim-glow`} aria-hidden="true" />
    <div className="grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14">
      <div>
        <p className={`mb-5 text-xs font-semibold uppercase tracking-[0.24em] text-indigo-300 ${animationClass}${playClass} anim-up`} style={timedStyle('0ms')}>Tu workspace profesional</p>
        <h1 className="max-w-3xl text-[2.7rem] font-semibold leading-[0.98] tracking-[-0.055em] text-white sm:text-6xl lg:text-[4.2rem]">
          <span className={`${animationClass} anim-up block`} style={timedStyle('250ms')}>Hola, {displayName}!</span>
          <span className={`${animationClass} anim-up block`} style={timedStyle('450ms')}>Tu próximo trabajo</span>
          <span className={`${animationClass} anim-up block text-indigo-400`} style={timedStyle('650ms')}>empieza acá.</span>
        </h1>
        <p className={`mt-7 max-w-xl text-base leading-7 text-slate-400 sm:text-lg ${animationClass} anim-up`} style={timedStyle('900ms')}>No hace falta saber armar un CV. Contanos sobre vos y te acompañamos paso a paso hasta la entrevista.</p>
        <div className={`welcome-cta mt-8 flex flex-wrap items-center gap-3 ${animationClass} anim-up`} style={timedStyle('1100ms')}>
          <button onClick={onPrepare} className="min-h-12 cursor-pointer rounded-xl bg-indigo-500 px-6 text-sm font-semibold text-white shadow-[0_14px_32px_rgba(99,102,241,0.28)] transition-colors duration-150 hover:bg-indigo-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#08090d]">Preparación de CV <span className="ml-2">→</span></button>
          <button onClick={onPrepare} className="min-h-12 cursor-pointer rounded-xl border border-indigo-400/35 px-5 text-sm font-semibold text-indigo-100 transition-colors duration-150 hover:border-indigo-300/70 hover:bg-indigo-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300">Ya tengo un CV</button>
        </div>
      </div>

      <div className={`${animationClass} relative mx-auto w-full max-w-[470px] anim-side`} style={timedStyle('500ms')} aria-label="Vista previa de un CV adaptado">
        <div className="relative mx-auto aspect-[0.92] w-[min(100%,390px)] rounded-[1.4rem] border border-indigo-400/25 bg-[#111226] p-7 shadow-[0_28px_90px_rgba(48,45,120,0.28)] sm:p-8">
          <div className="flex items-center gap-4"><div className="h-14 w-14 rounded-full bg-indigo-500" /><div className="space-y-3"><div className="h-3 w-36 rounded-full bg-indigo-200/90" /><div className="h-2 w-24 rounded-full bg-indigo-300/25" /></div></div>
          <div className="mt-10 space-y-4">{lineWidths.slice(0, 3).map((width, index) => <div key={`top-${width}`} className={`h-2 rounded-full bg-indigo-300/20 ${width} ${animationClass} anim-line`} style={timedStyle(lineDelays[index])} />)}</div>
          <div className="mt-8 space-y-5">{lineWidths.slice(3).map((width, index) => <div key={`line-${index}`} className={`h-2 rounded-full ${index === 0 || index === 4 ? 'bg-indigo-400' : 'bg-indigo-300/25'} ${width} ${animationClass} anim-line`} style={timedStyle(lineDelays[index + 3])} />)}</div>
          <span className={`absolute left-3 top-[24%] rounded-xl border border-indigo-400/35 bg-[#171936] px-4 py-3 text-xs font-semibold text-white shadow-xl md:-left-14 lg:-left-20 ${animationClass} anim-tag`} style={timedStyle('2300ms', '0s')}>✦ CV adaptado al puesto</span>
          <span className={`absolute right-3 top-[48%] rounded-xl border border-indigo-400/35 bg-[#171936] px-4 py-3 text-xs font-semibold text-white shadow-xl md:-right-14 lg:-right-20 ${animationClass} anim-tag`} style={timedStyle('2600ms', '-1500ms')}><span className="mr-2 text-emerald-400">●</span>Versión ATS</span>
          <span className={`absolute left-3 bottom-[12%] rounded-xl border border-indigo-400/35 bg-[#171936] px-4 py-3 text-xs font-semibold text-white shadow-xl md:-left-8 lg:-left-14 ${animationClass} anim-tag`} style={timedStyle('2900ms', '-800ms')}>◷ Entrevista en agenda</span>
        </div>
      </div>
    </div>

    <div className="mt-16">
      <div className={`${animationClass} anim-up mb-4 flex items-center justify-between gap-4`} style={timedStyle('1300ms')}><h2 className="text-sm font-semibold text-white">Tu recorrido</h2><span className="text-xs text-slate-500">Estás en el paso 1 de 4</span></div>
      <div className="mb-5 h-1 rounded-full bg-white/10"><div className={`${animationClass} h-full w-1/4 rounded-full bg-indigo-500 anim-bar`} /></div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {steps.map(([step, title, text], index) => <button key={step} onClick={index === 0 ? onPrepare : undefined} disabled={index !== 0} className={`${index === 0 ? `${animationClass} anim-step1 cursor-pointer border-indigo-500 bg-indigo-500/10 hover:bg-indigo-500/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300` : `${animationClass} anim-up cursor-default border-white/10 bg-white/[0.015] opacity-90`} min-h-[170px] rounded-2xl border p-5 text-left transition-colors duration-150`} style={timedStyle(`${1500 + index * 150}ms`)}><div className="flex items-center justify-between gap-3 text-xs font-semibold text-indigo-200"><span>{step}</span>{index === 0 && <span>Empezá acá →</span>}</div><h3 className="mt-5 text-lg font-semibold text-white">{title}</h3><p className="mt-2 text-sm leading-6 text-slate-400">{text}</p></button>)}
      </div>
    </div>
  </section>
}
