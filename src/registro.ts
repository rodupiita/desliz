// Registro de eventos del experimento (v4.1 §4–§5): sesión, contexto (franja, energía, día) y escritura en `eventos`.
import { db, type Confianza, type Energia, type EventoRow, type ExperimentoRow, type Franja, type SesionV4Row } from './db'
import type { Bloque, Ventana } from './ventana'

export const GAP_SESION_MS = 10 * 60 * 1000 // sesión nueva tras 10 min sin interacción
export const HERENCIA_ENERGIA_MS = 45 * 60 * 1000 // dentro de este rango se hereda la energía anterior
export const INACTIVIDAD_MS = 90_000 // el tiempo deja de contar 90 s después de la última actividad

export function hoyLocal(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
export function franjaDe(d = new Date()): Franja {
  const h = d.getHours()
  return h < 6 ? '0-6' : h < 12 ? '6-12' : h < 18 ? '12-18' : '18-24'
}
function diasEntre(a: string, b: string): number {
  const [ya, ma, da] = a.split('-').map(Number)
  const [yb, mb, dbb] = b.split('-').map(Number)
  return Math.round((Date.UTC(yb, mb - 1, dbb) - Date.UTC(ya, ma - 1, da)) / 86_400_000)
}
/** Día del experimento: días de calendario transcurridos desde dia1, más 1. Sin dia1 todavía = 1. */
export function diaExp(exp: Pick<ExperimentoRow, 'dia1'> | null, ahora = new Date()): number | null {
  if (!exp) return null
  if (!exp.dia1) return 1
  return diasEntre(exp.dia1, hoyLocal(ahora)) + 1
}

// ---------- estado en memoria ----------
interface Estado {
  sesion: SesionV4Row | null
  ultimaInteraccion: number
  ultimaActividad: number // touchstart/scroll/keydown: base de la regla de 90 s
  ventanasEnSesion: string[]
  ventana: { v: Ventana; exp: string | null } | null
  expRow: ExperimentoRow | null
  oyentes: Set<() => void>
}
const E: Estado = { sesion: null, ultimaInteraccion: 0, ultimaActividad: Date.now(), ventanasEnSesion: [], ventana: null, expRow: null, oyentes: new Set() }

export const ultimaActividad = () => E.ultimaActividad
export const sesionActual = () => E.sesion
export function suscribirSesion(f: () => void) { E.oyentes.add(f); return () => { E.oyentes.delete(f) } }
const avisar = () => E.oyentes.forEach((f) => f())
export function setExperimentoRow(r: ExperimentoRow | null) { E.expRow = r }

function uid(): string { return `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}` }

async function abrirSesion(ahora: number) {
  const ant = E.sesion ?? (await db.sesiones.orderBy('fin').last()) ?? null
  const hereda = ant && ahora - ant.fin < HERENCIA_ENERGIA_MS && ant.energia !== '?'
  E.sesion = { id: uid(), inicio: ahora, fin: ahora, energia: hereda ? ant.energia : '?', minutos: 0 }
  E.ventanasEnSesion = []
  await db.sesiones.put(E.sesion)
  avisar()
}

/** Se llama en toda interacción: abre sesión nueva si pasaron 10 min sin tocar nada. */
export async function tocar(actividad = true) {
  const ahora = Date.now()
  if (actividad) E.ultimaActividad = ahora
  if (!E.sesion || ahora - E.ultimaInteraccion > GAP_SESION_MS) {
    if (E.sesion) { E.sesion.fin = E.ultimaInteraccion; E.sesion.minutos = (E.sesion.fin - E.sesion.inicio) / 60000; await db.sesiones.put(E.sesion) }
    await abrirSesion(ahora)
  }
  E.ultimaInteraccion = ahora
  if (E.sesion) E.sesion.fin = ahora
}

export async function guardarSesion() {
  if (!E.sesion) return
  E.sesion.fin = Math.max(E.sesion.fin, E.ultimaInteraccion)
  E.sesion.minutos = (E.sesion.fin - E.sesion.inicio) / 60000
  await db.sesiones.put({ ...E.sesion })
}

export async function fijarEnergia(e: Energia) {
  await tocar()
  if (!E.sesion) return
  E.sesion.energia = e
  await db.sesiones.put({ ...E.sesion })
  avisar()
}

/** Marca la ventana activa (contexto de los eventos) y su ordinal dentro de la sesión. */
export async function entrarVentana(v: Ventana, exp: string | null) {
  await tocar(false)
  E.ventana = { v, exp }
  if (!E.ventanasEnSesion.includes(v.id)) E.ventanasEnSesion.push(v.id)
}
export function salirVentana() { E.ventana = null }

export interface DatosEvento {
  accion: string
  bloque?: Bloque | null
  valor?: unknown
  confianza?: Confianza | null
  clase_error?: string | null
  ms_respuesta?: number | null
  visible_ms?: number | null
  entradas?: number | null
  palabras?: number | null
  ventana?: Ventana | null // por defecto, la ventana activa
  experimento?: string | null // por defecto, el de la ventana activa
  fase?: string | null
  repetida?: boolean // respuesta a algo que ya se había contestado: se guarda, pero cuenta la primera
}

export async function registrar(d: DatosEvento): Promise<number> {
  await tocar(false)
  const ahora = new Date()
  const ts = ahora.getTime()
  const v = d.ventana !== undefined ? d.ventana : (E.ventana?.v ?? null) // null explícito = evento sin ventana
  const exp = d.experimento !== undefined ? d.experimento : (E.ventana?.exp ?? null)
  const s = E.sesion!
  const fila: EventoRow = {
    sesion: s.id, ts, experimento: exp, dia_exp: exp ? diaExp(E.expRow, ahora) : null,
    fase: d.fase !== undefined ? d.fase : (v?.fase ?? null), ventana: v?.id ?? null,
    bloque: d.bloque?.id ?? null, tipo_bloque: d.bloque?.tipo ?? null, cond: d.bloque ? { ...(v?.cond ?? {}), ...d.bloque.cond } : (v?.cond ?? null),
    accion: d.accion, valor: d.valor ?? null, confianza: d.confianza ?? null, clase_error: d.clase_error ?? null,
    ms_respuesta: d.ms_respuesta ?? null, visible_ms: d.visible_ms ?? null, entradas: d.entradas ?? null, palabras: d.palabras ?? d.bloque?.palabras ?? null,
    min_en_sesion: Math.round(((ts - s.inicio) / 60000) * 10) / 10,
    idx_en_sesion: v ? E.ventanasEnSesion.indexOf(v.id) + 1 : 0,
    franja: franjaDe(ahora), energia: s.energia,
    ...(d.repetida ? { repetida: true } : {}),
  }
  return (await db.eventos.add(fila)) as number
}

export async function actualizarEvento(id: number, parche: Partial<EventoRow>) {
  await db.eventos.update(id, parche)
}

/** Listeners globales de actividad y de ciclo de vida. Devuelve la función que los quita. */
export function iniciarRegistro(): () => void {
  const act = () => { void tocar(true) }
  const ev: [EventTarget, string][] = [[window, 'touchstart'], [window, 'pointerdown'], [window, 'keydown'], [document, 'scroll'], [window, 'scroll']]
  for (const [t, n] of ev) t.addEventListener(n, act, { passive: true, capture: true })
  const guardar = () => { void guardarSesion() }
  document.addEventListener('visibilitychange', guardar)
  window.addEventListener('pagehide', guardar)
  void tocar(false)
  return () => { for (const [t, n] of ev) t.removeEventListener(n, act, { capture: true } as never); document.removeEventListener('visibilitychange', guardar); window.removeEventListener('pagehide', guardar) }
}
