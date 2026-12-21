// Base de datos local (IndexedDB, a través de Dexie). Vive SOLO en el iPhone.
// Esta base es el producto principal de Desliz (SPEC §7): nunca se borra nada sin confirmación.
import Dexie, { type EntityTable } from 'dexie'
import type { Carta } from './lote'
import type { Nivel, Recall, Ventana } from './ventana'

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

// ======================================================================
// v4 (EXP-01): ventanas, experimento y eventos por bloque. Tablas NUEVAS: no se toca nada de lo anterior.
// ======================================================================
export type Franja = '6-12' | '12-18' | '18-24' | '0-6'
export type Confianza = 'adivine' | 'creo' | 'seguro'

export interface VentanaRow {
  id: string
  curso: string
  fase: string | null
  orden: number
  experimento: string | null
  lote: string
  importada_en: number
  data: Ventana
}

export interface RepasoLog {
  ts: number
  ok: boolean
  calif: 'bien' | 'casi' | 'mal' | null // solo en ítems abiertos
  confianza: Confianza | null
  ms: number
  clase_error: string | null
  descartado?: boolean // repaso que no cuenta (p. ej. de una ventana que no se había estudiado)
}

export interface ItemRow {
  id: string
  ventana: string
  concepto: string
  nivel: Nivel
  fuente: string
  proxima: number | null // ts del próximo repaso (null = aún sin programar)
  fsrs: Record<string, unknown> | null // estado de ts-fsrs (fechas como ISO)
  historial: RepasoLog[]
  programado_ts: number | null // cuándo se programó (cuando su ventana queda «estudiada»)
  data: Recall
  // Reparación: la programación anterior se guarda aquí en vez de borrarse.
  fsrs_descartado?: { fsrs: Record<string, unknown> | null; proxima: number | null; programado_ts: number | null; motivo: string; ts: number } | null
}

export interface EventoRow {
  id?: number
  sesion: string
  ts: number
  experimento: string | null
  dia_exp: number | null
  fase: string | null
  ventana: string | null
  bloque: string | null
  tipo_bloque: string | null
  cond: Record<string, string> | null
  accion: string
  valor: unknown
  confianza: Confianza | null
  clase_error: string | null
  ms_respuesta: number | null
  visible_ms: number | null
  entradas: number | null
  palabras: number | null
  min_en_sesion: number
  idx_en_sesion: number // número de ventana dentro de la sesión (1, 2, 3…)
  franja: Franja
  energia: Energia // '?' = sin check-in
  repetida?: boolean // respuesta a un bloque que ya se había contestado: no cuenta como primera respuesta
  descartado?: boolean // no cuenta para métricas ni FSRS (se conserva para auditoría)
  motivo_descarte?: string | null
  corregido?: { campo: string; antes: unknown; motivo: string; ts: number }[] // historial de correcciones
}

export interface SesionV4Row { id: string; inicio: number; fin: number; energia: Energia; minutos: number }
export interface AssetRow { ruta: string; blob: Blob; mime: string; lote: string }
export interface LoteRow { lote: string; version_formato: string; creado: string; importado_en: number; experimento: string | null; ventanas: number; avisos: string[] }
export interface FaseDef { id: string; dia: number; titulo: string; ventanas: string[] }
export interface PendienteDef { id: string; dia: number; titulo: string }
export interface ExperimentoRow {
  id: string
  titulo: string
  protocolo: string | null // nombre del archivo
  protocolo_md: string | null // su texto
  inicio: string
  dia1: string | null // fecha local (AAAA-MM-DD) del primer uso: día 1 del experimento
  cursos: { id: string; titulo: string; area?: string; meta?: string; prerequisitos: string[] }[]
  fases: FaseDef[]
  pendientes: PendienteDef[]
  lotes: string[]
  adelantadas: Record<string, number> // fase → ts en que se abrió con «Abrir ya»
  // Reparación/desviación: el día en que Rod reanude cuenta como continuación del día 1.
  reanudacion?: { pendiente: boolean; motivo: string; pedida_ts: number } | null
  desviaciones?: { ts: number; motivo: string; dia1_antes: string | null; dia1_despues: string; adelantadas_antes: Record<string, number> }[]
}
export interface AvanceRow {
  ventana: string
  estado: 'en_curso' | 'terminada' | 'saltada'
  derivado?: 'no_vista' | 'hojeada' | 'estudiada' | 'terminada' // copia en caché de estado.ts (la verdad son los eventos)
  visitas: number
  primera_vez: number
  ultima_vez: number
  terminada_ts: number | null
  pct_visto: number // fracción de bloques no saltados (0–1)
  durmio: number // veces que se marcó 😴
  reencolada: boolean // ya volvió una vez tras un 😴
}
export interface DiarioRow { fecha: string; reels_min: number | null; desliz_min: number; resumen: unknown }
export interface NotaRow { id?: number; ventana: string; bloque: string | null; texto: string; ts: number }

export const db = new Dexie('desliz') as Dexie & {
  ventanas: EntityTable<VentanaRow, 'id'>
  items: EntityTable<ItemRow, 'id'>
  eventos: EntityTable<EventoRow, 'id'>
  sesiones: EntityTable<SesionV4Row, 'id'>
  assets: EntityTable<AssetRow, 'ruta'>
  lotes: EntityTable<LoteRow, 'lote'>
  experimentos: EntityTable<ExperimentoRow, 'id'>
  avance: EntityTable<AvanceRow, 'ventana'>
  notas: EntityTable<NotaRow, 'id'>
  diario: EntityTable<DiarioRow, 'fecha'>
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

// Versión 3 (EXP-01): SOLO agrega tablas. No toca cards/events/sessions/arms/progress/daily/meta ni ningún dato.
// (Dexie no puede renombrar tablas, y el historial es el producto: por eso las tablas de v4 son nuevas.)
db.version(3).stores({
  ventanas: 'id, curso, fase, orden, experimento, importada_en',
  items: 'id, ventana, concepto, proxima',
  eventos: '++id, sesion, ventana, accion, ts, experimento',
  sesiones: 'id, inicio, fin',
  assets: 'ruta',
  lotes: 'lote',
  experimentos: 'id',
  avance: 'ventana',
  notas: '++id, ventana, bloque, ts',
  diario: 'fecha',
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
