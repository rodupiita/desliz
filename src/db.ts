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
  ignoro_pregunta?: boolean | null // salió de una carta con pregunta sin contestarla (null = no tenía pregunta)
}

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

// Versión 1 del esquema. Si algún día cambia, se agrega db.version(2) con migración (CLAUDE.md regla 4).
db.version(1).stores({
  cards: 'id, carril, arco, paso, modo, formato, importada_en',
  sessions: 'id, inicio, fin',
  events: '++id, session_id, card_id, carril, modo, ts, accion',
  arms: 'key',
  progress: 'arco',
  daily: 'fecha',
  meta: 'key',
})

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
