// Motor del feed: sesiones, medición del tiempo en cada carta (dwell), registro de eventos
// y elección de la siguiente carta. En H1 la elección es una ROTACIÓN SIMPLE de carriles;
// en H2 la reemplaza src/recommender.ts (Thompson sampling, SPEC §8).
import { db, getMeta, setMeta, type Accion, type CardRow, type Carril, type Energia, type EventRow, type ModoPreguntas, type SessionRow } from './db'
import { importarLote } from './lote'
import lote001 from '../content/desliz-lote-001.json'

const NUEVA_SESION_MS = 45 * 60 * 1000 // >45 min sin actividad = sesión nueva (SPEC §4)
const SALIDAS: Accion[] = ['siguiente', 'otro_carril', 'aburre']

// Orden de la rotación simple de H1: el eje aparece 2 de cada 5 cartas.
const ROTACION: Carril[] = ['eje', 'variado', 'eje', 'ingles', 'repaso']

export interface RespuestaEstado { sel?: number; texto?: string; correcta: boolean | null }

// Lo que está en pantalla. Se guarda en meta para retomar justo donde te quedaste.
export interface Actual {
  card_id: string
  carril: Carril // carril en el que se muestra (una carta fallada puede volver en 'repaso')
  dwell_ms: number
  respuesta: RespuestaEstado | null
  mas: boolean
}

export interface Vista {
  card: CardRow | null
  actual: Actual | null
  guardada: boolean
  bloqueados: Carril[]
  totalCartas: number
  bloquea: boolean // la pregunta de esta carta impide avanzar hasta contestarla
}

let sesion: SessionRow
let cards: CardRow[] = []
let vistas = new Set<string>() // cartas de las que ya saliste alguna vez
let guardadas = new Set<string>()
let ordenSesion = new Map<string, number>() // session_id → número de sesión (0, 1, 2…)
let ultimaRespuesta = new Map<string, { correcta: boolean | null; sesion: number }>()
let salidasSesion: { card_id: string; carril: Carril; accion: Accion }[] = []
let actual: Actual | null = null
let cursor = 0
let visibleDesde: number | null = null
let modoPreguntas: ModoPreguntas = 'clave'

// ---------- preguntas: cuáles bloquean ----------
// "Clave" = tipo 'prediccion' o 'abierta', o carta marcada con clave: true.
export function esClave(card: CardRow): boolean {
  const p = card.data.pregunta
  if (!p) return false
  return p.tipo === 'prediccion' || p.tipo === 'abierta' || card.data.clave === true
}

function bloquea(card: CardRow): boolean {
  if (!card.data.pregunta) return false
  if (modoPreguntas === 'siempre') return true
  if (modoPreguntas === 'nunca') return false
  return esClave(card)
}

export async function setModoPreguntas(m: ModoPreguntas) {
  modoPreguntas = m
  await setMeta('preguntas', m)
}
export const getModoPreguntas = () => modoPreguntas

// ---------- tiempo visible en la carta ----------
function dwellAhora(): number {
  if (!actual) return 0
  return actual.dwell_ms + (visibleDesde !== null ? Date.now() - visibleDesde : 0)
}

function congelarDwell() {
  if (actual && visibleDesde !== null) actual.dwell_ms += Date.now() - visibleDesde
  visibleDesde = null
}

// ---------- arranque ----------
export async function iniciar(): Promise<Vista> {
  if (!(await getMeta('precarga-001', false))) {
    const r = await importarLote(lote001)
    if (r.ok) await setMeta('precarga-001', true)
  }
  await cargar()
  await asegurarSesion()
  actual = await getMeta<Actual | null>('actual', null)
  if (!actual || !cards.find((c) => c.id === actual!.card_id)) await avanzar()
  if (document.visibilityState === 'visible') visibleDesde = Date.now()
  return vista()
}

async function cargar() {
  cards = await db.cards.toArray()
  const sesiones = await db.sessions.orderBy('inicio').toArray()
  ordenSesion = new Map(sesiones.map((s, i) => [s.id, i]))
  const eventos = await db.events.orderBy('id').toArray()
  vistas = new Set()
  guardadas = new Set()
  ultimaRespuesta = new Map()
  for (const e of eventos) {
    if (SALIDAS.includes(e.accion)) vistas.add(e.card_id)
    if (e.accion === 'guardar') guardadas.add(e.card_id)
    if (e.accion === 'responder') ultimaRespuesta.set(e.card_id, { correcta: e.correcta, sesion: ordenSesion.get(e.session_id) ?? 0 })
  }
  modoPreguntas = await getMeta<ModoPreguntas>('preguntas', 'clave')
  cursor = await getMeta('rotacion-cursor', ROTACION.length - 1) // así la primera carta es del eje
  sesion = sesiones[sesiones.length - 1]
  salidasSesion = sesion
    ? eventos.filter((e) => e.session_id === sesion.id && SALIDAS.includes(e.accion)).map((e) => ({ card_id: e.card_id, carril: e.carril, accion: e.accion }))
    : []
}

async function asegurarSesion() {
  const ahora = Date.now()
  if (sesion && ahora - sesion.fin <= NUEVA_SESION_MS) return
  sesion = { id: crypto.randomUUID(), inicio: ahora, fin: ahora, energia: '?' as Energia, cartas_vistas: 0 }
  ordenSesion.set(sesion.id, ordenSesion.size)
  salidasSesion = []
  await db.sessions.put(sesion)
}

// Se llama cuando la app se oculta o vuelve a verse (cambias de app, bloqueas el iPhone…).
export async function cambioVisibilidad(visible: boolean): Promise<Vista | null> {
  if (!visible) {
    congelarDwell()
    if (sesion) await db.sessions.update(sesion.id, { fin: Date.now() })
    await setMeta('actual', actual)
    return null
  }
  const antes = sesion?.id
  await asegurarSesion() // si pasaron >45 min, empieza sesión nueva (y se desbloquean carriles)
  visibleDesde = Date.now()
  return antes !== sesion.id ? vista() : null
}

// ---------- registro de eventos ----------
function cartaActual(): CardRow | undefined {
  return actual ? cards.find((c) => c.id === actual!.card_id) : undefined
}

function completa(card: CardRow, dwell: number): boolean {
  if (actual?.respuesta) return true
  return dwell >= 0.7 * card.data.lectura_seg * 1000
}

async function registrar(accion: Accion, extra: Partial<EventRow> = {}) {
  const card = cartaActual()
  if (!card || !actual) return
  const ts = Date.now()
  const d = new Date(ts)
  const dwell = Math.round(dwellAhora())
  const ev: EventRow = {
    session_id: sesion.id, card_id: card.id, carril: actual.carril, modo: card.modo, ts,
    hora: d.getHours(), dia_semana: d.getDay(), energia: sesion.energia,
    dwell_ms: dwell, completa: completa(card, dwell), accion, correcta: null, respuesta: null,
    ignoro_pregunta: SALIDAS.includes(accion) && card.data.pregunta ? !actual.respuesta : null,
    ...extra,
  }
  sesion.fin = ts
  if (SALIDAS.includes(accion)) {
    sesion.cartas_vistas++
    vistas.add(card.id)
    salidasSesion.push({ card_id: card.id, carril: actual.carril, accion })
  }
  await db.transaction('rw', db.events, db.sessions, db.progress, async () => {
    await db.events.add(ev)
    await db.sessions.put(sesion)
    if (SALIDAS.includes(accion)) {
      const p = await db.progress.get(card.arco)
      if (!p || p.paso_actual < card.paso) await db.progress.put({ arco: card.arco, paso_actual: card.paso })
    }
  })
}

// ---------- acciones del usuario ----------
export async function salir(accion: 'siguiente' | 'otro_carril' | 'aburre'): Promise<Vista> {
  await asegurarSesion()
  const carrilPrevio = actual?.carril
  await registrar(accion)
  await avanzar(accion === 'otro_carril' || accion === 'aburre' ? carrilPrevio : undefined)
  return vista()
}

export async function responder(r: RespuestaEstado): Promise<Vista> {
  if (!actual || actual.respuesta) return vista()
  actual.respuesta = r
  await registrar('responder', { correcta: r.correcta, respuesta: r.texto ?? (r.sel !== undefined ? String(r.sel) : null) })
  ultimaRespuesta.set(actual.card_id, { correcta: r.correcta, sesion: ordenSesion.get(sesion.id) ?? 0 })
  await setMeta('actual', actual)
  return vista()
}

export async function marcar(accion: 'mas' | 'guardar' | 'escuchar'): Promise<Vista> {
  if (!actual) return vista()
  if (accion === 'mas') { if (actual.mas) return vista(); actual.mas = true }
  if (accion === 'guardar') { if (guardadas.has(actual.card_id)) return vista(); guardadas.add(actual.card_id) }
  await registrar(accion)
  await setMeta('actual', actual)
  return vista()
}

export async function recargar(): Promise<Vista> {
  congelarDwell()
  await cargar()
  await asegurarSesion()
  if (!actual || !cards.find((c) => c.id === actual!.card_id)) await avanzar()
  if (document.visibilityState === 'visible') visibleDesde = Date.now()
  return vista()
}

// ---------- elección de la siguiente carta (rotación simple de H1) ----------
function bloqueados(): Carril[] {
  // 😴 dos veces seguidas en un carril → fuera hasta la siguiente sesión (SPEC §5)
  const out: Carril[] = []
  for (const c of ['eje', 'ingles', 'variado', 'repaso'] as Carril[]) {
    const s = salidasSesion.filter((x) => x.carril === c)
    if (s.length >= 2 && s[s.length - 1].accion === 'aburre' && s[s.length - 2].accion === 'aburre') out.push(c)
  }
  return out
}

function siguienteDeArcos(pool: CardRow[]): CardRow | undefined {
  // Prefiere el arco "en curso" (ya empezado y sin terminar); si no hay, empieza uno nuevo.
  const pendientes = pool.filter((c) => !vistas.has(c.id))
  if (!pendientes.length) return undefined
  const empezados = new Set(pool.filter((c) => vistas.has(c.id)).map((c) => c.arco))
  const enCurso = pendientes.filter((c) => empezados.has(c.arco))
  const lista = enCurso.length ? enCurso : pendientes
  return [...lista].sort((a, b) => a.importada_en - b.importada_en || a.arco.localeCompare(b.arco) || a.paso - b.paso)[0]
}

function candidato(carril: Carril, excluir?: string): CardRow | undefined {
  if (carril === 'repaso') {
    // Repaso v0: preguntas falladas, 3 o más sesiones después, que no hayas visto en esta sesión.
    const nSesion = ordenSesion.get(sesion.id) ?? 0
    const vistasHoy = new Set(salidasSesion.map((s) => s.card_id))
    return cards.find((c) => {
      const r = ultimaRespuesta.get(c.id)
      return c.id !== excluir && r && r.correcta === false && nSesion - r.sesion >= 3 && !vistasHoy.has(c.id)
    })
  }
  return siguienteDeArcos(cards.filter((c) => c.carril === carril && c.id !== excluir))
}

async function avanzar(evitar?: Carril) {
  const excluir = actual?.card_id
  const bloq = bloqueados()
  let elegido: { card: CardRow; carril: Carril } | undefined
  for (const permitirMismo of [false, true]) {
    for (let i = 1; i <= ROTACION.length && !elegido; i++) {
      const carril = ROTACION[(cursor + i) % ROTACION.length]
      if (bloq.includes(carril) || (!permitirMismo && carril === evitar)) continue
      const card = candidato(carril, excluir)
      if (card) { elegido = { card, carril }; cursor = (cursor + i) % ROTACION.length }
    }
    if (elegido || !evitar) break
  }
  actual = elegido ? { card_id: elegido.card.id, carril: elegido.carril, dwell_ms: 0, respuesta: null, mas: false } : null
  visibleDesde = document.visibilityState === 'visible' ? Date.now() : null
  await setMeta('rotacion-cursor', cursor)
  await setMeta('actual', actual)
}

function vista(): Vista {
  const card = cartaActual() ?? null
  return {
    card, actual: actual ? { ...actual } : null, guardada: !!card && guardadas.has(card.id), bloqueados: bloqueados(),
    totalCartas: cards.length, bloquea: !!card && bloquea(card),
  }
}

export async function arcosInfo() {
  return getMeta<Record<string, { titulo: string; carril: Carril }>>('arcos', {})
}

export function pasosDeArco(arco: string): number {
  return cards.filter((c) => c.arco === arco).length
}
