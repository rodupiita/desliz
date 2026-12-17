// Base de datos local (IndexedDB, a través de Dexie). Vive SOLO en el iPhone.
// Esta base es el producto principal de Desliz (SPEC §7): nunca se borra nada sin confirmación.
import Dexie, { type EntityTable } from 'dexie'
import type { Carta } from './lote'

export type Carril = 'eje' | 'ingles' | 'variado' | 'repaso'
export type Modo = 'complejo' | 'suelto' | 'reflexivo' | 'practico'
export type Energia = 'bajo' | 'medio' | 'alto' | '?'
export type Accion =
  | 'siguiente' | 'otro_carril' | 'aburre' // acciones que SALEN de la carta
  | 'mas' | 'guardar' | 'escuchar' | 'responder' // acciones dentro de la carta

export interface CardRow {
  id: string
  carril: Carril
  arco: string
  paso: number
  modo: Modo
  formato: string
  data: Carta
  importada_en: number
  serie?: string | null // copia de data.serie, para poder indexar (v2)
}

export interface SessionRow {
  id: string
  inicio: number
  fin: number
  energia: Energia
  cartas_vistas: number
}

export interface EventRow {
  id?: number
  session_id: string
  card_id: string
  carril: Carril
  modo: Modo
  ts: number
  hora: number
  dia_semana: number
  energia: Energia
  dwell_ms: number
  completa: boolean
  accion: Accion
  correcta: boolean | null
  respuesta: string | null
  // --- v2 (rama serie-v1) ---
  serie: string | null
  tipo_carta: string | null
  paso: number | null
  salto_rapido: boolean | null // salida en menos de 2 s (null en acciones que no salen de la carta)
  ignoro_pregunta: boolean | null // salió de una carta con pregunta sin contestarla (null = no tenía pregunta)
}

export const SALIDAS: Accion[] = ['siguiente', 'otro_carril', 'aburre']
export const SALTO_RAPIDO_MS = 2000

export type ModoPreguntas = 'siempre' | 'clave' | 'nunca'

export interface ArmRow { key: string; a: number; b: number }
export interface ProgressRow { arco: string; paso_actual: number }
export interface DailyRow { fecha: string; reels_min: number | null; desliz_min: number }
// meta: estado interno de la app (carta actual, rotación, arcos importados...). No es parte del SPEC §7,
// pero vive en la misma base para que el respaldo (exportar) lo incluya todo.
export interface MetaRow { key: string; value: unknown }

export const db = new Dexie('desliz') as Dexie & {
  cards: EntityTable<CardRow, 'id'>
  sessions: EntityTable<SessionRow, 'id'>
  events: EntityTable<EventRow, 'id'>
  arms: EntityTable<ArmRow, 'key'>
  progress: EntityTable<ProgressRow, 'arco'>
  daily: EntityTable<DailyRow, 'fecha'>
  meta: EntityTable<MetaRow, 'key'>
}

// Versión 1 del esquema (H1).
db.version(1).stores({
  cards: 'id, carril, arco, paso, modo, formato, importada_en',
  sessions: 'id, inicio, fin',
  events: '++id, session_id, card_id, carril, modo, ts, accion',
  arms: 'key',
  progress: 'arco',
  daily: 'fecha',
  meta: 'key',
})

// Versión 2 (serie-v1): eventos con serie, tipo_carta, paso, salto_rapido e ignoro_pregunta.
// La migración NO borra nada: solo agrega campos a lo que ya existe, calculándolos de tus datos.
db.version(2).stores({
  cards: 'id, carril, arco, paso, modo, formato, importada_en, serie',
  events: '++id, session_id, card_id, carril, modo, ts, accion, serie, tipo_carta',
}).upgrade(async (tx) => {
  const cards = (await tx.table('cards').toArray()) as CardRow[]
  await tx.table('cards').toCollection().modify((c: CardRow) => { if (c.serie === undefined) c.serie = c.data?.serie ?? null })
  const eventos = (await tx.table('events').orderBy('id').toArray()) as EventRow[]
  const completos = completarEventos(eventos, cards)
  for (const e of completos) await tx.table('events').put(e)
})

// Rellena los campos v2 que falten en eventos viejos (se usa en la migración y al restaurar un respaldo).
// Nunca sobrescribe un valor que ya exista.
export function completarEventos(eventos: EventRow[], cards: CardRow[]): EventRow[] {
  const porId = new Map(cards.map((c) => [c.id, c]))
  const respondida = new Set<string>() // `${session_id}|${card_id}` ya contestada
  return eventos.map((orig) => {
    const e = { ...orig } as EventRow & Record<string, unknown>
    const c = porId.get(e.card_id)
    const sale = SALIDAS.includes(e.accion)
    if (e.accion === 'responder') respondida.add(`${e.session_id}|${e.card_id}`)
    if (e.serie === undefined) e.serie = c?.data?.serie ?? null
    if (e.tipo_carta === undefined) e.tipo_carta = c?.data?.tipo_carta ?? null
    if (e.paso === undefined) e.paso = c?.paso ?? null
    if (e.salto_rapido === undefined) e.salto_rapido = sale ? e.dwell_ms < SALTO_RAPIDO_MS : null
    if (e.ignoro_pregunta === undefined) {
      const tienePregunta = !!(c?.data?.pregunta || c?.data?.tipo_carta === 'producir')
      e.ignoro_pregunta = sale && tienePregunta ? !respondida.has(`${e.session_id}|${e.card_id}`) : null
    }
    return e
  })
}

export async function getMeta<T>(key: string, fallback: T): Promise<T> {
  const row = await db.meta.get(key)
  return row ? (row.value as T) : fallback
}

export async function setMeta(key: string, value: unknown) {
  await db.meta.put({ key, value })
}

// Pide a iOS que no borre la base aunque falte espacio (Safari puede negarse; no pasa nada).
export async function pedirPersistencia(): Promise<boolean> {
  try {
    if (navigator.storage?.persisted && (await navigator.storage.persisted())) return true
    return (await navigator.storage?.persist?.()) ?? false
  } catch {
    return false
  }
}
