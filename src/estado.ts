// Estado derivado (rediseño de medición): TODO se recalcula desde los eventos, sumando todas las visitas.
// No importa cómo use Rod la app (cerrar, volver, saltar, releer): el estado sale de lo que de verdad pasó.
import type { EventoRow } from './db'
import type { Bloque, Ventana } from './ventana'

export const HOJEO_FRAC = 0.25 // una visita con < 25 % del tiempo esperado del bloque es «hojeo»
export const ESTUDIADA_FRAC = 0.7 // ≥ 70 % de los bloques con lectura suficiente = «estudiada»
const ESPERADO_MIN_MS = 1500 // piso para bloques sin palabras (diagrama, audio…) con esperado muy chico
export const ACTIVIDADES = ['prediccion', 'item', 'problema', 'producir', 'ingles', 'lab'] as const

export type ClaseVisita = 'lectura' | 'hojeo' | 'ausencia'
export type EstadoVentana = 'no_vista' | 'hojeada' | 'estudiada' | 'terminada'

export const vale = (e: EventoRow) => !e.descartado
export const esperadoMs = (b: Bloque) => Math.max(b.esperado_s * 1000, ESPERADO_MIN_MS)

/** Clasifica UNA visita a un bloque (una fila `bloque_visto`). */
export function clasificarVisita(e: EventoRow, b: Bloque): ClaseVisita {
  const ms = e.visible_ms ?? 0
  const aus = (e.valor as { ausencia_ms?: number } | null)?.ausencia_ms ?? 0
  if (ms === 0 && aus > 0) return 'ausencia'
  return ms >= HOJEO_FRAC * esperadoMs(b) ? 'lectura' : 'hojeo'
}

export interface AgregadoBloque {
  bloque: string
  tipo: string
  visitas: number
  entradas: number
  lectura_ms: number // solo visitas de lectura: esto es «estudio»
  hojeo_ms: number
  ausencia_ms: number // visible pero sin actividad > 90 s o con la app en segundo plano
  visitas_lectura: number
  visitas_hojeo: number
  primera: number | null
  ultima: number | null
  horas: number[] // horas del día (0–23) en que se visitó
  leido: boolean // lectura suficiente: al menos una visita de lectura
}

export function agregarBloques(v: Ventana, evs: EventoRow[]): AgregadoBloque[] {
  return v.bloques.map((b) => {
    // Una visita sin tiempo visible ni ausencia no dice nada (p. ej. la app se cerró en ese instante): no cuenta.
    const filas = evs.filter((e) => vale(e) && e.accion === 'bloque_visto' && e.bloque === b.id && ((e.visible_ms ?? 0) > 0 || ((e.valor as { ausencia_ms?: number } | null)?.ausencia_ms ?? 0) > 0))
    const a: AgregadoBloque = { bloque: b.id, tipo: b.tipo, visitas: filas.length, entradas: 0, lectura_ms: 0, hojeo_ms: 0, ausencia_ms: 0, visitas_lectura: 0, visitas_hojeo: 0, primera: null, ultima: null, horas: [], leido: false }
    const horas = new Set<number>()
    for (const e of filas) {
      const c = clasificarVisita(e, b)
      const ms = e.visible_ms ?? 0
      a.entradas += e.entradas ?? 0
      a.ausencia_ms += (e.valor as { ausencia_ms?: number } | null)?.ausencia_ms ?? 0
      if (c === 'lectura') { a.lectura_ms += ms; a.visitas_lectura++ } else if (c === 'hojeo') { a.hojeo_ms += ms; a.visitas_hojeo++ }
      const fin = (e.valor as { ultima_ts?: number } | null)?.ultima_ts ?? e.ts
      a.primera = a.primera == null ? e.ts : Math.min(a.primera, e.ts)
      a.ultima = a.ultima == null ? fin : Math.max(a.ultima, fin)
      horas.add(new Date(e.ts).getHours())
    }
    a.horas = [...horas].sort((x, y) => x - y)
    a.leido = a.visitas_lectura > 0
    return a
  })
}

/** Primera respuesta real (no ignorada, no repetida, no descartada) de un bloque. Es la que cuenta. */
export function primeraRespuesta(evs: EventoRow[], b: Bloque): EventoRow | null {
  const ok = (e: EventoRow) => vale(e) && !e.repetida && e.bloque === b.id
  switch (b.tipo) {
    case 'prediccion': case 'item': return evs.find((e) => ok(e) && e.accion === b.tipo && typeof e.valor === 'object' && e.valor !== null) ?? null
    case 'problema': return evs.find((e) => ok(e) && (e.accion === 'autocalif' || e.accion === 'intento_marcado')) ?? null
    case 'producir': return evs.find((e) => ok(e) && e.accion === 'producir') ?? null
    case 'ingles': return evs.find((e) => ok(e) && e.accion === 'ingles') ?? null
    case 'lab': return evs.find((e) => ok(e) && e.accion === 'lab' && (e.valor as { tipo?: string } | null)?.tipo === 'intento') ?? null
    default: return null
  }
}

export interface DerivadoVentana {
  ventana: string
  estado: EstadoVentana
  bloques: number
  leidos: number
  pct_leidos: number
  actividades: number
  respondidas: number
  llego_final: boolean // vio el último bloque o tocó «Siguiente»
  lectura_ms: number
  hojeo_ms: number
  ausencia_ms: number
  visitas: number // visitas a la ventana (aperturas)
  agregados: AgregadoBloque[]
}

export function derivarVentana(v: Ventana, todos: EventoRow[]): DerivadoVentana {
  const evs = todos.filter((e) => e.ventana === v.id && vale(e))
  const ag = agregarBloques(v, evs)
  const acts = v.bloques.filter((b) => (ACTIVIDADES as readonly string[]).includes(b.tipo))
  const resp = acts.filter((b) => primeraRespuesta(evs, b))
  const leidos = ag.filter((a) => a.leido).length
  const pct = v.bloques.length ? leidos / v.bloques.length : 0
  const ultimo = ag[ag.length - 1]
  const llego = (ultimo?.visitas ?? 0) > 0 || evs.some((e) => e.accion === 'fin_ventana')
  const vista = ag.some((a) => a.visitas > 0) || resp.length > 0
  const estudiada = pct >= ESTUDIADA_FRAC || (acts.length > 0 && resp.length === acts.length)
  const estado: EstadoVentana = !vista ? 'no_vista' : !estudiada ? 'hojeada' : llego ? 'terminada' : 'estudiada'
  const sum = (k: 'lectura_ms' | 'hojeo_ms' | 'ausencia_ms') => ag.reduce((s, a) => s + a[k], 0)
  return {
    ventana: v.id, estado, bloques: v.bloques.length, leidos, pct_leidos: Math.round(pct * 100) / 100, actividades: acts.length, respondidas: resp.length,
    llego_final: llego, lectura_ms: Math.round(sum('lectura_ms')), hojeo_ms: Math.round(sum('hojeo_ms')), ausencia_ms: Math.round(sum('ausencia_ms')),
    visitas: new Set(evs.filter((e) => e.accion === 'bloque_visto' && (e.visible_ms ?? 0) > 0).map((e) => `${e.sesion}|${(e.valor as { visita?: string } | null)?.visita ?? ''}`)).size,
    agregados: ag,
  }
}

export const estudiadaOMas = (e: EstadoVentana) => e === 'estudiada' || e === 'terminada'

// ---------- estadística robusta ----------
export function cuantil(xs: number[], q: number): number {
  const s = [...xs].sort((a, b) => a - b)
  if (!s.length) return NaN
  const i = (s.length - 1) * q
  const lo = Math.floor(i), hi = Math.ceil(i)
  return s[lo] + (s[hi] - s[lo]) * (i - lo)
}
/** Quita atípicos con la regla de Tukey (fuera de Q1 − 1.5·IQR … Q3 + 1.5·IQR). Con n < 4 no quita nada. */
export function sinAtipicos(xs: number[]): number[] {
  if (xs.length < 4) return xs
  const q1 = cuantil(xs, 0.25), q3 = cuantil(xs, 0.75), r = q3 - q1
  return xs.filter((x) => x >= q1 - 1.5 * r && x <= q3 + 1.5 * r)
}
export interface Metrica { valor: number | null; n: number; p25?: number | null; p75?: number | null }
export function mediana(xs: number[]): Metrica {
  if (!xs.length) return { valor: null, n: 0, p25: null, p75: null }
  const r = (x: number) => Math.round(x * 10) / 10
  return { valor: r(cuantil(xs, 0.5)), n: xs.length, p25: r(cuantil(xs, 0.25)), p75: r(cuantil(xs, 0.75)) }
}
