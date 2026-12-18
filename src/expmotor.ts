// Motor del experimento: calendario (v4.1 §3), avance por ventana y repasos FSRS (v4 §2 capa 3).
import { createEmptyCard, fsrs, generatorParameters, Rating, type Card, type Grade } from 'ts-fsrs'
import { db, getMeta, setMeta, type AvanceRow, type ExperimentoRow, type FaseDef, type ItemRow, type VentanaRow } from './db'
import type { Medidor } from './medidor'
import { SALTO_MS } from './medidor'
import { diaExp, guardarSesion, hoyLocal, registrar, setExperimentoRow } from './registro'
import { actualizarDiario } from './resumen'
import type { Ventana } from './ventana'

export const PRIMER_REPASO_MS = 20 * 3600_000 // primer repaso ≥ 20 h después de ver la fuente (protocolo H1)
export const MAX_REPASOS_DIA = 3

// ts-fsrs: retención objetivo 0.90, sin fuzz (reproducible) y sin pasos cortos (lo fallado vuelve en 1 día, lo acertado en ~3).
const f = fsrs(generatorParameters({ request_retention: 0.9, enable_fuzz: false, enable_short_term: false }))

type CardJson = Omit<Card, 'due' | 'last_review'> & { due: string; last_review?: string }
const aJson = (c: Card): Record<string, unknown> => ({ ...c, due: c.due.toISOString(), last_review: c.last_review?.toISOString() })
const deJson = (j: Record<string, unknown>): Card => {
  const x = j as unknown as CardJson
  return { ...x, due: new Date(x.due), last_review: x.last_review ? new Date(x.last_review) : undefined } as Card
}

export async function cargarExperimento(): Promise<ExperimentoRow | null> {
  const r = (await db.experimentos.toArray())[0] ?? null
  setExperimentoRow(r)
  return r
}

/** El día 1 es la fecha local en que se muestra la primera ventana del experimento. */
export async function fijarDia1(exp: ExperimentoRow): Promise<ExperimentoRow> {
  if (exp.dia1) return exp
  const n = { ...exp, dia1: hoyLocal() }
  await db.experimentos.put(n)
  setExperimentoRow(n)
  return n
}

// ---------- avance ----------
export async function avanceDe(id: string): Promise<AvanceRow | undefined> { return db.avance.get(id) }

export async function abrirVentana(v: Ventana) {
  const a = await db.avance.get(v.id)
  const ahora = Date.now()
  const n: AvanceRow = a
    ? { ...a, visitas: a.visitas + 1, ultima_vez: ahora, estado: a.estado === 'saltada' ? 'en_curso' : a.estado }
    : { ventana: v.id, estado: 'en_curso', visitas: 1, primera_vez: ahora, ultima_vez: ahora, terminada_ts: null, pct_visto: 0, durmio: 0, reencolada: false }
  await db.avance.put(n)
  return n
}

export type Motivo = 'terminada' | 'dormida' | 'salida'

/** Cierra una visita: registra `ventana_vista`, las predicciones/ítems ignorados, y programa los repasos (si se vio ≥ 50 %). */
export async function cerrarVentana(v: Ventana, m: Medidor, respondidos: Set<string>, motivo: Motivo): Promise<{ pct: number }> {
  await m.cerrar()
  for (const b of v.bloques) {
    if ((b.tipo === 'prediccion' || b.tipo === 'item') && m.visto(b.id) && !respondidos.has(b.id)) {
      await registrar({ accion: b.tipo, bloque: b, valor: 'ignorada', ventana: v })
    }
  }
  const pct = m.pctVisto()
  const total = m.totalMs()
  const completa = v.senales_clave.every((id) => {
    const b = v.bloques.find((x) => x.id === id)
    return !b || m.msVisibles(id) >= 0.5 * b.esperado_s * 1000
  })
  const a = await db.avance.get(v.id)
  const terminada = motivo === 'terminada' || a?.estado === 'terminada'
  if (a) await db.avance.put({ ...a, pct_visto: Math.max(a.pct_visto, pct), estado: terminada ? 'terminada' : a.estado, terminada_ts: terminada ? (a.terminada_ts ?? Date.now()) : a.terminada_ts })
  await registrar({
    accion: 'ventana_vista', ventana: v, valor: { total_ms: Math.round(total), completa, salto_rapido: total < 3000, pct_visto: Math.round(pct * 100) / 100, terminada, motivo, bloques_saltados: m.saltados(), umbral_salto_ms: SALTO_MS },
  })
  if (pct >= 0.5) await programarRepasos(v)
  await guardarSesion()
  await actualizarDiario()
  return { pct }
}

/** 😴: la ventana vuelve una vez al final de su fase; la segunda vez queda saltada. */
export async function dormirVentana(v: Ventana): Promise<'reencolada' | 'saltada'> {
  const a = (await db.avance.get(v.id))!
  const segunda = a.reencolada
  await db.avance.put({ ...a, durmio: a.durmio + 1, reencolada: true, estado: segunda ? 'saltada' : a.estado === 'terminada' ? 'terminada' : 'en_curso' })
  return segunda ? 'saltada' : 'reencolada'
}

// ---------- FSRS ----------
export async function programarRepasos(v: Ventana) {
  const cierre = Date.now()
  const items = await db.items.where('ventana').equals(v.id).toArray()
  for (const it of items) {
    if (it.programado_ts != null) continue
    const due = new Date(cierre + PRIMER_REPASO_MS)
    await db.items.put({ ...it, programado_ts: cierre, proxima: due.getTime(), fsrs: aJson(createEmptyCard(due)) })
  }
}

export type Calif = 'bien' | 'casi' | 'mal'
const RATING: Record<Calif, Grade> = { bien: Rating.Good, casi: Rating.Hard, mal: Rating.Again }

export async function repasosHoy(): Promise<number> {
  const x = await getMeta<{ fecha: string; n: number }>('exp_repasos_dia', { fecha: '', n: 0 })
  return x.fecha === hoyLocal() ? x.n : 0
}

/** Aplica la calificación al ítem: actualiza FSRS e historial y cuenta el repaso del día. */
export async function calificarRepaso(it: ItemRow, calif: Calif, extra: { confianza: ItemRow['historial'][number]['confianza']; ms: number; clase_error: string | null }): Promise<ItemRow> {
  const ahora = new Date()
  const card = it.fsrs ? deJson(it.fsrs) : createEmptyCard(ahora)
  const r = f.next(card, ahora, RATING[calif])
  const n: ItemRow = {
    ...it, fsrs: aJson(r.card), proxima: r.card.due.getTime(),
    historial: [...it.historial, { ts: ahora.getTime(), ok: calif === 'bien', calif: it.data.tipo === 'abierta' ? calif : null, confianza: extra.confianza, ms: extra.ms, clase_error: extra.clase_error }],
  }
  await db.items.put(n)
  await setMeta('exp_repasos_dia', { fecha: hoyLocal(), n: (await repasosHoy()) + 1 })
  return n
}

// ---------- calendario ----------
export type Tarea =
  | { tipo: 'repaso'; item: ItemRow; venta: VentanaRow | undefined }
  | { tipo: 'ventana'; fila: VentanaRow }
  | { tipo: 'listo'; siguiente: { fase: FaseDef; dia: number } | null; pendientes: { id: string; dia: number; titulo: string }[] }
  | { tipo: 'vacio' }

export function faseDisponible(exp: ExperimentoRow, f: FaseDef, ahora = new Date()): boolean {
  return f.dia <= (diaExp(exp, ahora) ?? 1) || f.id in exp.adelantadas
}

export async function siguienteTarea(exp: ExperimentoRow, ahora = new Date()): Promise<Tarea> {
  // 1. repasos FSRS vencidos (máx. 3 por día local)
  if ((await repasosHoy()) < MAX_REPASOS_DIA) {
    const vencidos = await db.items.where('proxima').belowOrEqual(ahora.getTime()).sortBy('proxima')
    if (vencidos.length) return { tipo: 'repaso', item: vencidos[0], venta: await db.ventanas.get(vencidos[0].ventana) }
  }
  // 2–3. fases disponibles, la más antigua primero; dentro de la fase, en el orden del lote
  const fases = [...exp.fases].sort((a, b) => a.dia - b.dia)
  const avances = new Map((await db.avance.toArray()).map((a) => [a.ventana, a]))
  for (const fase of fases.filter((x) => faseDisponible(exp, x, ahora))) {
    const filas: VentanaRow[] = []
    for (const id of fase.ventanas) { const r = await db.ventanas.get(id); if (r) filas.push(r) }
    const pendiente = filas.filter((r) => { const a = avances.get(r.id)?.estado; return a !== 'terminada' && a !== 'saltada' })
    const normales = pendiente.filter((r) => !avances.get(r.id)?.reencolada)
    const sig = normales[0] ?? pendiente[0]
    if (sig) return { tipo: 'ventana', fila: sig }
  }
  // 4. nada más por hoy
  const futuras = fases.filter((x) => !faseDisponible(exp, x, ahora))
  const pendientes = [...exp.pendientes].sort((a, b) => a.dia - b.dia)
  if (!futuras.length && !pendientes.length && !fases.length) return { tipo: 'vacio' }
  return { tipo: 'listo', siguiente: futuras[0] ? { fase: futuras[0], dia: futuras[0].dia } : null, pendientes }
}

/** «Abrir ya»: abre la fase de mañana hoy mismo y lo deja registrado. */
export async function adelantarFase(exp: ExperimentoRow, fase: FaseDef): Promise<ExperimentoRow> {
  const n: ExperimentoRow = { ...exp, adelantadas: { ...exp.adelantadas, [fase.id]: Date.now() } }
  await db.experimentos.put(n)
  setExperimentoRow(n)
  await registrar({ accion: 'adelanto_fase', ventana: null, experimento: exp.id, fase: fase.id, valor: { fase: fase.id, dia_programado: fase.dia, dia_exp: diaExp(exp) } })
  return n
}

/** Llegar al pie de la ventana = «terminada». Programa los repasos ya (por si no vuelves a tocar nada) si se vio ≥ 50 %. */
export async function marcarTerminada(v: Ventana, pct: number) {
  const a = await db.avance.get(v.id)
  if (a && a.estado !== 'terminada') await db.avance.put({ ...a, estado: 'terminada', terminada_ts: Date.now(), pct_visto: Math.max(a.pct_visto, pct) })
  if (pct >= 0.5) await programarRepasos(v)
}

/** Probabilidad de recordar el ítem ahora (0–1), según FSRS. null si aún no se programó. */
export function retencion(it: ItemRow, ahora = new Date()): number | null {
  if (!it.fsrs || !it.programado_ts) return null
  return f.get_retrievability(deJson(it.fsrs), ahora, false)
}
