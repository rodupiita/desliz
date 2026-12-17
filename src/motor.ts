// Motor del feed: sesiones, medición del tiempo en cada carta (dwell), registro de eventos
// y elección de la siguiente carta. En H1 la elección es una ROTACIÓN SIMPLE de carriles;
// en H2 la reemplaza src/recommender.ts (Thompson sampling, SPEC §8).
import { db, getMeta, setMeta, SALIDAS, SALTO_RAPIDO_MS, type Accion, type CardRow, type Carril, type Energia, type EventRow, type ModoPreguntas, type SessionRow } from './db'
import { importarLote, preguntaDe, type Serie } from './lote'
import lote001 from '../content/desliz-lote-001.json'

const NUEVA_SESION_MS = 45 * 60 * 1000 // >45 min sin actividad = sesión nueva (SPEC §4)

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
  revelado?: boolean // carta 'prediccion' revelada sin predecir (solo si no bloquea)
  saltado?: { card_id: string; paso: number } // paso de la misma serie que pasaste en <2 s
}

// Cartas que deben salir antes que la rotación (repaso de "ayer" y la carta que dejaste a medias).
interface EnCola { card_id: string; motivo: 'ayer' | 'retomar' }

export interface InfoSerie { titulo: string; paso: number; total: number; ayer: boolean }

export interface Vista {
  card: CardRow | null
  actual: Actual | null
  guardada: boolean
  bloqueados: Carril[]
  totalCartas: number
  bloquea: boolean // la pregunta de esta carta impide avanzar hasta contestarla
  serie: InfoSerie | null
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
let series: Record<string, Serie> = {}
let cola: EnCola[] = []
let eventosCache: EventRow[] = []

// ---------- preguntas: cuáles bloquean ----------
// "Clave" = tipo 'prediccion' o 'abierta', o carta marcada con clave: true.
export function esClave(card: CardRow): boolean {
  const p = preguntaDe(card.data)
  if (!p) return false
  const t = card.data.tipo_carta
  return p.tipo === 'prediccion' || p.tipo === 'abierta' || t === 'prediccion' || t === 'producir' || card.data.clave === true
}

function bloquea(card: CardRow): boolean {
  if (!preguntaDe(card.data)) return false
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
  await prepararAyer()
  if (document.visibilityState === 'visible') visibleDesde = Date.now()
  return vista()
}

// ---------- cartas 'ayer' ----------
const fechaLocal = (ts: number) => { const d = new Date(ts); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

// Al abrir la app (una vez al día): si ayer avanzaste una serie, primero salen hasta 2 cartas 'ayer' de esa serie.
async function prepararAyer() {
  const hoy = fechaLocal(Date.now())
  if ((await getMeta('ayer-revisado', '')) === hoy) return
  await setMeta('ayer-revisado', hoy)
  const ayer = fechaLocal(Date.now() - 86_400_000)
  const porId = new Map(cards.map((c) => [c.id, c]))
  const deAyer = eventosCache.filter((e) => SALIDAS.includes(e.accion) && fechaLocal(e.ts) === ayer)
    .map((e) => ({ e, c: porId.get(e.card_id) }))
    .filter((x) => x.c?.data.serie && x.c.data.tipo_carta !== 'ayer')
  if (!deAyer.length) return
  const ultima = deAyer[deAyer.length - 1].c!.data.serie!
  const maxPaso = Math.max(...deAyer.filter((x) => x.c!.data.serie === ultima).map((x) => x.c!.paso))
  const elegidas = cards
    .filter((c) => c.data.serie === ultima && c.data.tipo_carta === 'ayer' && !vistas.has(c.id) && c.paso <= maxPaso)
    .sort((a, b) => a.paso - b.paso).slice(0, 2)
  if (!elegidas.length) return
  const nueva: EnCola[] = elegidas.map((c) => ({ card_id: c.id, motivo: 'ayer' }))
  if (actual) nueva.push({ card_id: actual.card_id, motivo: 'retomar' })
  cola = [...nueva, ...cola.filter((x) => !nueva.some((n) => n.card_id === x.card_id))]
  await sacarDeCola()
}

async function sacarDeCola(): Promise<boolean> {
  while (cola.length) {
    const sig = cola.shift()!
    const card = cards.find((c) => c.id === sig.card_id)
    if (!card) continue
    if (actual?.card_id === card.id && sig.motivo === 'retomar') { await setMeta('cola', cola); return true }
    ponerActual(card, card.carril)
    await setMeta('cola', cola)
    await setMeta('actual', actual)
    return true
  }
  await setMeta('cola', cola)
  return false
}

function ponerActual(card: CardRow, carril: Carril, saltado?: Actual['saltado']) {
  actual = { card_id: card.id, carril, dwell_ms: 0, respuesta: null, mas: false, ...(saltado ? { saltado } : {}) }
  visibleDesde = document.visibilityState === 'visible' ? Date.now() : null
}

async function cargar() {
  cards = await db.cards.toArray()
  const sesiones = await db.sessions.orderBy('inicio').toArray()
  ordenSesion = new Map(sesiones.map((s, i) => [s.id, i]))
  const eventos = await db.events.orderBy('id').toArray()
  eventosCache = eventos
  series = await getMeta<Record<string, Serie>>('series', {})
  cola = await getMeta<EnCola[]>('cola', [])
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
  if (antes !== sesion.id) { await prepararAyer(); return vista() }
  return null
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
    serie: card.data.serie ?? null, tipo_carta: card.data.tipo_carta ?? null, paso: card.paso,
    salto_rapido: SALIDAS.includes(accion) ? dwell < SALTO_RAPIDO_MS : null,
    ignoro_pregunta: SALIDAS.includes(accion) && preguntaDe(card.data) ? !actual.respuesta : null,
    ...extra,
  }
  sesion.fin = ts
  if (SALIDAS.includes(accion)) {
    sesion.cartas_vistas++
    vistas.add(card.id)
    salidasSesion.push({ card_id: card.id, carril: actual.carril, accion })
  }
  eventosCache.push(ev)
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
  const previa = cartaActual()
  const rapido = dwellAhora() < SALTO_RAPIDO_MS
  await registrar(accion)
  if (accion !== 'siguiente') cola = cola.filter((x) => x.motivo !== 'ayer') // ⇄/😴 descarta el repaso de ayer pendiente
  if (await sacarDeCola()) return vista()
  // Una serie empezada continúa en orden hasta terminar, salvo que toques ⇄ u 😴.
  if (accion === 'siguiente' && previa?.data.serie && previa.data.tipo_carta !== 'ayer') {
    const sig = pasosDeSerie(previa.data.serie).find((c) => c.paso > previa.paso && !vistas.has(c.id))
    if (sig) {
      ponerActual(sig, sig.carril, rapido ? { card_id: previa.id, paso: previa.paso } : undefined)
      await setMeta('actual', actual)
      return vista()
    }
  }
  await avanzar(accion === 'otro_carril' || accion === 'aburre' ? carrilPrevio : undefined)
  return vista()
}

// "Te saltaste el paso N → Volver": regresa a ese paso. La carta que dejas vuelve a salir después,
// porque la serie sigue con el primer paso no visto.
export async function volverAPaso(): Promise<Vista> {
  const s = actual?.saltado
  const card = s && cards.find((c) => c.id === s.card_id)
  if (!card) return vista()
  ponerActual(card, card.carril)
  await setMeta('actual', actual)
  return vista()
}

// Carta 'prediccion' en modo que no bloquea: ver el desenlace sin predecir.
export async function revelar(): Promise<Vista> {
  if (!actual) return vista()
  actual.revelado = true
  await setMeta('actual', actual)
  return vista()
}

function pasosDeSerie(serie: string): CardRow[] {
  return cards.filter((c) => c.data.serie === serie && c.data.tipo_carta !== 'ayer').sort((a, b) => a.paso - b.paso)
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
  return siguienteDeArcos(cards.filter((c) => c.carril === carril && c.id !== excluir && c.data.tipo_carta !== 'ayer'))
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
  if (elegido) ponerActual(elegido.card, elegido.carril)
  else { actual = null; visibleDesde = null }
  await setMeta('rotacion-cursor', cursor)
  await setMeta('actual', actual)
}

function vista(): Vista {
  const card = cartaActual() ?? null
  return {
    card, actual: actual ? { ...actual } : null, guardada: !!card && guardadas.has(card.id), bloqueados: bloqueados(),
    totalCartas: cards.length, bloquea: !!card && bloquea(card), serie: card ? infoSerie(card) : null,
  }
}

function infoSerie(card: CardRow): InfoSerie | null {
  const id = card.data.serie
  if (!id) return null
  const pasos = pasosDeSerie(id)
  const ayer = card.data.tipo_carta === 'ayer'
  const idx = pasos.findIndex((c) => c.id === card.id)
  return { titulo: series[id]?.titulo ?? id, paso: ayer ? card.paso : idx + 1, total: pasos.length, ayer }
}

export async function arcosInfo() {
  return getMeta<Record<string, { titulo: string; carril: Carril }>>('arcos', {})
}

export function pasosDeArco(arco: string): number {
  return cards.filter((c) => c.arco === arco && c.data.tipo_carta !== 'ayer').length
}
