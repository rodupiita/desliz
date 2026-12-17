// Restaurar desde respaldo: valida el archivo con zod y, si es válido, REEMPLAZA todas las tablas (meta incluida).
// Si el archivo es inválido no se toca nada. Antes de reemplazar, Ajustes descarga un respaldo automático de lo actual.
import { z } from 'zod'
import { completarEventos, db, type CardRow, type EventRow } from './db'
import { cartaSchema } from './lote'

const carril = z.enum(['eje', 'ingles', 'variado', 'repaso'])
const modo = z.enum(['complejo', 'suelto', 'reflexivo', 'practico'])
const energia = z.enum(['bajo', 'medio', 'alto', '?'])
const accion = z.enum(['siguiente', 'otro_carril', 'aburre', 'mas', 'guardar', 'escuchar', 'responder'])

const cardRow = z.looseObject({
  id: z.string().min(1), carril, arco: z.string().min(1), paso: z.number(), modo, formato: z.string(),
  data: z.unknown().refine((x) => cartaSchema.safeParse(x).success, { message: 'carta inválida dentro de data' }),
  importada_en: z.number(),
})
const sessionRow = z.looseObject({ id: z.string().min(1), inicio: z.number(), fin: z.number(), energia, cartas_vistas: z.number() })
const eventRow = z.looseObject({
  id: z.number().int().positive(), session_id: z.string(), card_id: z.string(), carril, modo, ts: z.number(),
  hora: z.number(), dia_semana: z.number(), energia, dwell_ms: z.number(), completa: z.boolean(), accion,
  correcta: z.boolean().nullable(), respuesta: z.string().nullable(),
})
const armRow = z.looseObject({ key: z.string().min(1), a: z.number(), b: z.number() })
const progressRow = z.looseObject({ arco: z.string().min(1), paso_actual: z.number() })
const dailyRow = z.looseObject({ fecha: z.string().min(1), reels_min: z.number().nullable(), desliz_min: z.number() })
const metaRow = z.looseObject({ key: z.string().min(1), value: z.unknown() })

export const respaldoSchema = z.object({
  app: z.literal('desliz'),
  formato: z.literal(1),
  exportado: z.string(),
  tablas: z.object({
    cards: z.array(cardRow), sessions: z.array(sessionRow), events: z.array(eventRow),
    arms: z.array(armRow), progress: z.array(progressRow), daily: z.array(dailyRow), meta: z.array(metaRow),
  }),
})
export type Respaldo = z.infer<typeof respaldoSchema>

export type Validacion = { ok: true; respaldo: Respaldo } | { ok: false; errores: string[] }

export function validarRespaldo(texto: string): Validacion {
  let json: unknown
  try { json = JSON.parse(texto) } catch { return { ok: false, errores: ['El archivo no es JSON válido.'] } }
  const r = respaldoSchema.safeParse(json)
  if (!r.success) {
    const errores = r.error.issues.slice(0, 6).map((i) => `${i.path.map(String).join('.') || '(raíz)'}: ${i.message}`)
    if (r.error.issues.length > 6) errores.push(`…y ${r.error.issues.length - 6} errores más.`)
    return { ok: false, errores }
  }
  return { ok: true, respaldo: r.data }
}

// Reemplaza TODO en una sola transacción: si algo falla a la mitad, no queda nada a medias.
export async function restaurar(r: Respaldo) {
  const t = r.tablas
  const cards = t.cards.map((c) => ({ ...c, serie: (c as CardRow).serie ?? (c.data as CardRow['data']).serie ?? null })) as CardRow[]
  const events = completarEventos(t.events as unknown as EventRow[], cards) // respaldos viejos (v1) ganan los campos v2
  await db.transaction('rw', [db.cards, db.sessions, db.events, db.arms, db.progress, db.daily, db.meta], async () => {
    await Promise.all([db.cards.clear(), db.sessions.clear(), db.events.clear(), db.arms.clear(), db.progress.clear(), db.daily.clear(), db.meta.clear()])
    await db.cards.bulkPut(cards)
    await db.sessions.bulkPut(t.sessions as never)
    await db.events.bulkPut(events)
    await db.arms.bulkPut(t.arms as never)
    await db.progress.bulkPut(t.progress as never)
    await db.daily.bulkPut(t.daily as never)
    await db.meta.bulkPut(t.meta as never)
  })
}
