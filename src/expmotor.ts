// Motor del experimento: calendario (v4.1 §3), estado derivado por ventana y repasos FSRS (v4 §2 capa 3).
// Rediseño: navegación libre. Rod va a donde quiera; el estado de cada ventana se deriva de los eventos (src/estado.ts).
import { createEmptyCard, fsrs, generatorParameters, Rating, type Card, type Grade } from 'ts-fsrs'
import { db, getMeta, setMeta, type AvanceRow, type ExperimentoRow, type FaseDef, type ItemRow, type VentanaRow } from './db'
import { derivarVentana, estudiadaOMas, primeraRespuesta, type DerivadoVentana } from './estado'
import type { Medidor } from './medidor'
import { diaExp, guardarSesion, hoyLocal, registrar, setExperimentoRow } from './registro'
import { actualizarDiario } from './resumen'
import type { Ventana } from './ventana'

export const PRIMER_REPASO_MS = 20 * 3600_000 // primer repaso ≥ 20 h después de estudiar la fuente (protocolo H1)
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

async function guardarExp(n: ExperimentoRow) { await db.experimentos.put(n); setExperimentoRow(n); return n }

/** El día 1 es la fecha local en que se muestra la primera ventana del experimento. */
export async function fijarDia1(exp: ExperimentoRow): Promise<ExperimentoRow> {
  if (exp.dia1) return exp
  return guardarExp({ ...exp, dia1: hoyLocal() })
}

/** Desviación del calendario: el día en que Rod reanuda cuenta como continuación del día 1.
 *  Todo el calendario (F2, F3, F4, EX, RT3, RT7) se recorre junto y conserva sus intervalos. */
export async function aplicarReanudacion(exp: ExperimentoRow): Promise<ExperimentoRow> {
  if (!exp.reanudacion?.pendiente) return exp
  const hoy = hoyLocal()
  const dev = { ts: Date.now(), motivo: exp.reanudacion.motivo, dia1_antes: exp.dia1, dia1_despues: hoy, adelantadas_antes: exp.adelantadas }
  const n = await guardarExp({ ...exp, dia1: hoy, adelantadas: {}, reanudacion: { ...exp.reanudacion, pendiente: false }, desviaciones: [...(exp.desviaciones ?? []), dev] })
  await registrar({ accion: 'desviacion', ventana: null, experimento: exp.id, fase: null, valor: { motivo: dev.motivo, dia1_antes: dev.dia1_antes, dia1_despues: hoy, adelantadas_antes: dev.adelantadas_antes, regla: 'el día de reanudación es continuación del día 1; todo el calendario se recorre' } })
  return n
}

// ---------- orden y calendario ----------
export function faseDe(exp: ExperimentoRow, ventana: string): FaseDef | null {
  return exp.fases.find((x) => x.ventanas.includes(ventana)) ?? null
}
export function faseDisponible(exp: ExperimentoRow, fa: FaseDef, ahora = new Date()): boolean {
  return fa.dia <= (diaExp(exp, ahora) ?? 1) || fa.id in exp.adelantadas
}
/** ¿Es de un día futuro? (aunque ya se haya adelantado). */
export function esFutura(exp: ExperimentoRow, ventana: string, ahora = new Date()): boolean {
  const fa = faseDe(exp, ventana)
  return !!fa && fa.dia > (diaExp(exp, ahora) ?? 1)
}
/** Todas las ventanas del experimento en el orden del calendario (por día de fase y orden del lote). */
export async function ordenVentanas(exp: ExperimentoRow): Promise<VentanaRow[]> {
  const out: VentanaRow[] = []
  const fases = exp.fases.map((x, i) => ({ x, i })).sort((a, b) => a.x.dia - b.x.dia || a.i - b.i)
  for (const { x } of fases) for (const id of x.ventanas) { const r = await db.ventanas.get(id); if (r) out.push(r) }
  return out
}

// ---------- estado derivado ----------
export async function derivar(v: Ventana): Promise<DerivadoVentana> {
  return derivarVentana(v, await db.eventos.where('ventana').equals(v.id).toArray())
}
export async function derivarTodas(filas: VentanaRow[]): Promise<Map<string, DerivadoVentana>> {
  const evs = await db.eventos.where('ventana').anyOf(filas.map((f) => f.id)).toArray()
  return new Map(filas.map((f) => [f.id, derivarVentana(f.data, evs)]))
}

/** Recalcula el estado de una ventana; si quedó «estudiada», programa sus ítems (B.5). */
export async function actualizarEstado(v: Ventana): Promise<DerivadoVentana> {
  const d = await derivar(v)
  const a = await db.avance.get(v.id)
  const ahora = Date.now()
  const base: AvanceRow = a ?? { ventana: v.id, estado: 'en_curso', visitas: 0, primera_vez: ahora, ultima_vez: ahora, terminada_ts: null, pct_visto: 0, durmio: 0, reencolada: false }
  await db.avance.put({ ...base, derivado: d.estado, pct_visto: d.pct_leidos, estado: base.estado === 'saltada' ? 'saltada' : d.estado === 'terminada' ? 'terminada' : 'en_curso', terminada_ts: d.estado === 'terminada' ? (base.terminada_ts ?? ahora) : base.terminada_ts })
  if (estudiadaOMas(d.estado)) await programarRepasos(v)
  return d
}

export async function abrirVentana(v: Ventana) {
  const a = await db.avance.get(v.id)
  const ahora = Date.now()
  await db.avance.put(a
    ? { ...a, visitas: a.visitas + 1, ultima_vez: ahora }
    : { ventana: v.id, estado: 'en_curso', visitas: 1, primera_vez: ahora, ultima_vez: ahora, terminada_ts: null, pct_visto: 0, durmio: 0, reencolada: false })
}

export type Motivo = 'boton' | 'deslizar' | 'indice' | 'dormida' | 'salida'

/** Cierra una apertura de ventana: escribe lo medido, las preguntas vistas y nunca contestadas, y recalcula el estado. */
export async function cerrarVisita(v: Ventana, exp: string | null, m: Medidor, motivo: Motivo, respondidos: Set<string> = new Set()): Promise<DerivadoVentana> {
  await m.cerrar()
  const evs = await db.eventos.where('ventana').equals(v.id).toArray()
  for (const b of v.bloques) {
    if ((b.tipo === 'prediccion' || b.tipo === 'item') && m.seVio(b.id) && !respondidos.has(b.id) && !primeraRespuesta(evs, b) && !evs.some((e) => e.bloque === b.id && e.valor === 'ignorada' && !e.descartado)) {
      await registrar({ accion: b.tipo, bloque: b, valor: 'ignorada', ventana: v, experimento: exp, fase: v.fase ?? null })
    }
  }
  if (motivo === 'boton') await registrar({ accion: 'fin_ventana', ventana: v, experimento: exp, fase: v.fase ?? null, valor: { motivo } })
  const d = await actualizarEstado(v)
  await registrar({ accion: 'ventana_vista', ventana: v, experimento: exp, fase: v.fase ?? null, valor: { motivo, estado: d.estado, pct_leidos: d.pct_leidos, lectura_ms: d.lectura_ms, hojeo_ms: d.hojeo_ms, ausencia_ms: d.ausencia_ms, respondidas: d.respondidas, actividades: d.actividades } })
  await guardarSesion()
  await actualizarDiario()
  return d
}

/** 😴: se registra; la ventana sigue en su lugar (la navegación es libre). Dos 😴 = «saltada» para el índice. */
export async function dormirVentana(v: Ventana): Promise<'reencolada' | 'saltada'> {
  const a = (await db.avance.get(v.id))!
  const segunda = a.reencolada
  await db.avance.put({ ...a, durmio: a.durmio + 1, reencolada: true, estado: segunda ? 'saltada' : a.estado })
  return segunda ? 'saltada' : 'reencolada'
}

// ---------- posición (reanudar donde se quedó) ----------
export interface Posicion { ventana: string; bloque: string | null; scroll: number; ts: number }
export const leerPosicion = () => getMeta<Posicion | null>('exp_posicion', null)
export const guardarPosicion = (p: Posicion) => setMeta('exp_posicion', p)

/** Dónde empezar si no hay posición guardada: la primera ventana disponible que no esté terminada. */
export async function ventanaInicial(exp: ExperimentoRow, orden: VentanaRow[], estados: Map<string, DerivadoVentana>): Promise<VentanaRow | null> {
  const disp = orden.filter((r) => { const fa = faseDe(exp, r.id); return fa && faseDisponible(exp, fa) })
  return disp.find((r) => estados.get(r.id)?.estado !== 'terminada') ?? null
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

/** Repasos vencidos que se pueden ofrecer ahora (máx. 3 por día). Solo se ofrecen al abrir o entre ventanas. */
export async function repasoPendiente(ahora = new Date()): Promise<{ item: ItemRow; ventana: VentanaRow | undefined } | null> {
  if ((await repasosHoy()) >= MAX_REPASOS_DIA) return null
  const vencidos = await db.items.where('proxima').belowOrEqual(ahora.getTime()).sortBy('proxima')
  for (const it of vencidos) {
    const ventana = await db.ventanas.get(it.ventana)
    // Salvaguarda: un ítem de una ventana que (con las reglas nuevas) no está «estudiada» no se repasa.
    if (ventana && !estudiadaOMas((await derivar(ventana.data)).estado)) continue
    return { item: it, ventana }
  }
  return null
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

/** Entrar a una fase futura: se registra `adelanto_fase` (una vez por fase) y queda en calendario.adelantadas. */
export async function adelantarFase(exp: ExperimentoRow, fase: FaseDef): Promise<ExperimentoRow> {
  if (fase.id in exp.adelantadas) return exp
  const n = await guardarExp({ ...exp, adelantadas: { ...exp.adelantadas, [fase.id]: Date.now() } })
  await registrar({ accion: 'adelanto_fase', ventana: null, experimento: exp.id, fase: fase.id, valor: { fase: fase.id, dia_programado: fase.dia, dia_exp: diaExp(exp) } })
  return n
}

/** Probabilidad de recordar el ítem ahora (0–1), según FSRS. null si aún no se programó. */
export function retencion(it: ItemRow, ahora = new Date()): number | null {
  if (!it.fsrs || !it.programado_ts) return null
  return f.get_retrievability(deJson(it.fsrs), ahora, false)
}
