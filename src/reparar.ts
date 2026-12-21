// Reparación de los datos de EXP-01 medidos con la versión vieja (rediseño C).
// Regla: no se borra nada. Solo se agregan banderas (`descartado`, `fsrs_descartado`) y correcciones con su historial (`corregido`).
// Primero se calcula una VISTA PREVIA sin escribir; solo se aplica si todas las comprobaciones de Rod salen ✓.
import { db, type EventoRow, type ExperimentoRow, type ItemRow, type VentanaRow } from './db'
import { derivarVentana, type DerivadoVentana, type EstadoVentana } from './estado'
import { diaExp, registrar, setExperimentoRow } from './registro'

export const MOTIVO_REANUDACION = 'Reparación de la medición (18 dic): c02–c05 quedaron hojeadas; F1 se retoma el día en que Rod reanude.'

export interface Comprobacion { texto: string; ok: boolean; detalle: string }
export interface PlanReparacion {
  exp: ExperimentoRow
  estados: { ventana: string; titulo: string; antes: string; despues: EstadoVentana; d: DerivadoVentana }[]
  itemsDesprogramar: ItemRow[]
  recallsDescartar: EventoRow[]
  confianzaNoSe: EventoRow[]
  sinExperimento: EventoRow[]
  comprobaciones: Comprobacion[]
  todoBien: boolean
  hayCambios: boolean
}

const esNoSe = (e: EventoRow) => {
  const v = e.valor as { clase?: string; texto_elegido?: string } | null
  return !!v && typeof v === 'object' && (v.clase === 'no_se' || /^no lo s[eé]\b/i.test(v.texto_elegido ?? ''))
}
const hhmm = (ts: number) => { const d = new Date(ts); return `${d.getDate()} dic ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` }

/** Busca una ventana por su número (c00, c01…) sin depender del prefijo exacto del id. */
const porNumero = (filas: VentanaRow[], n: string) => filas.find((f) => f.id === n || f.id.endsWith(`-${n}`) || f.id.endsWith(`_${n}`) || f.id.endsWith(n))

export async function calcularReparacion(): Promise<PlanReparacion | null> {
  const exp = (await db.experimentos.toArray())[0]
  if (!exp) return null
  const filas = (await db.ventanas.toArray()).filter((v) => v.experimento === exp.id)
  const ids = new Set(filas.map((f) => f.id))
  const evs = await db.eventos.toArray()
  const avance = new Map((await db.avance.toArray()).map((a) => [a.ventana, a]))

  // 1. Estado recalculado con las reglas nuevas (los eventos que ya estén descartados no cuentan).
  const estados = filas.sort((a, b) => a.orden - b.orden).map((f) => {
    const d = derivarVentana(f.data, evs)
    return { ventana: f.id, titulo: f.data.titulo, antes: avance.get(f.id)?.estado ?? 'sin avance', despues: d.estado, d }
  })
  const estadoDe = new Map(estados.map((x) => [x.ventana, x.despues]))
  const noEstudiada = (v: string) => !['estudiada', 'terminada'].includes(estadoDe.get(v) ?? 'no_vista')

  // 2. Ítems programados de ventanas que no quedaron «estudiadas» → se desprograman; sus repasos se descartan.
  const items = (await db.items.toArray()).filter((i) => ids.has(i.ventana) && noEstudiada(i.ventana))
  const itemsDesprogramar = items.filter((i) => i.programado_ts != null || i.fsrs != null || i.historial.some((h) => !h.descartado))
  const idsItems = new Set(items.map((i) => i.data.id))
  const recallsDescartar = evs.filter((e) => e.accion === 'recall' && !e.descartado && idsItems.has(String((e.valor as { item?: string } | null)?.item ?? '')))

  // 3. «No lo sé» con confianza → confianza null.
  const confianzaNoSe = evs.filter((e) => (e.accion === 'item' || e.accion === 'prediccion' || e.accion === 'recall') && e.confianza != null && esNoSe(e))

  // 4. Eventos de ventanas del experimento sin experimento (p. ej. las «ignorada» al salir por Mi patrón).
  const sinExperimento = evs.filter((e) => e.ventana && ids.has(e.ventana) && e.experimento == null)

  // ---------- comprobaciones (lo que Rod espera ver) ----------
  const C: Comprobacion[] = []
  const est = (n: string) => { const f = porNumero(filas, n); return f ? estadoDe.get(f.id) ?? 'no_vista' : 'no existe' }
  for (const [n, quiere] of [['c00', 'terminada'], ['c01', 'terminada'], ['c02', 'hojeada'], ['c03', 'hojeada'], ['c04', 'hojeada'], ['c05', 'hojeada']] as const) {
    const e = est(n)
    C.push({ texto: `${n} ${quiere}`, ok: e === quiere, detalle: `queda: ${e}` })
  }
  const c02 = porNumero(filas, 'c02')
  const pred = c02 ? evs.filter((e) => e.ventana === c02.id && e.accion === 'prediccion' && !e.descartado && !e.repetida && typeof e.valor === 'object' && e.valor) : []
  const p1 = pred[0]
  const txt = String((p1?.valor as { texto_elegido?: string } | undefined)?.texto_elegido ?? '')
  C.push({ texto: 'c02: su predicción válida es «Te quemas y, al corregir, te congelas» (18 dic, 03:52)', ok: !!p1 && /^te quemas y, al corregir, te congelas/i.test(txt) && hhmm(p1.ts) === '18 dic 03:52', detalle: p1 ? `«${txt}» · ${hhmm(p1.ts)}` : 'no hay predicción contestada' })
  const progDespues = (await db.items.toArray()).filter((i) => ['c02', 'c03', 'c04', 'c05'].some((n) => porNumero(filas, n)?.id === i.ventana))
  const siguenProg = progDespues.filter((i) => i.programado_ts != null && !itemsDesprogramar.some((x) => x.id === i.id))
  C.push({ texto: 'ítems de c02 a c05 sin programar', ok: siguenProg.length === 0, detalle: `${progDespues.length} ítems; se desprograman ${itemsDesprogramar.length}; quedarían programados ${siguenProg.length}` })
  for (const n of ['c03', 'c04']) {
    const f = porNumero(filas, n)
    const ign = f ? evs.filter((e) => e.ventana === f.id && e.valor === 'ignorada' && e.accion === 'prediccion') : []
    const quedan = ign.map((e) => ({ exp: e.experimento ?? (sinExperimento.includes(e) ? exp.id : null), dia: e.dia_exp ?? (sinExperimento.includes(e) ? diaExp(exp, new Date(e.ts)) : null) }))
    C.push({ texto: `${n}: predicción «ignorada» con ${exp.id} y su día`, ok: ign.length > 0 && quedan.every((q) => q.exp === exp.id && q.dia != null), detalle: ign.length ? quedan.map((q) => `${q.exp ?? 'sin exp'} · día ${q.dia ?? '?'}`).join('; ') : 'no hay' })
  }
  const todoBien = C.every((c) => c.ok)
  const hayCambios = itemsDesprogramar.length + recallsDescartar.length + confianzaNoSe.length + sinExperimento.length > 0 || !exp.reanudacion
  return { exp, estados, itemsDesprogramar, recallsDescartar, confianzaNoSe, sinExperimento, comprobaciones: C, todoBien, hayCambios }
}

/** Aplica el plan en una sola transacción. Vuelve a calcular primero: si algo cambió y ya no cuadra, no toca nada. */
export async function aplicarReparacion(): Promise<{ ok: boolean; motivo?: string }> {
  const plan = await calcularReparacion()
  if (!plan) return { ok: false, motivo: 'No hay experimento cargado.' }
  if (!plan.todoBien) return { ok: false, motivo: 'La vista previa no coincide con lo esperado; no se aplicó nada.' }
  const ts = Date.now()
  const { exp } = plan
  await db.transaction('rw', [db.eventos, db.items, db.experimentos, db.avance], async () => {
    for (const it of plan.itemsDesprogramar) {
      await db.items.put({
        ...it,
        fsrs_descartado: it.fsrs_descartado ?? { fsrs: it.fsrs, proxima: it.proxima, programado_ts: it.programado_ts, motivo: 'ventana no estudiada (reparación)', ts },
        fsrs: null, proxima: null, programado_ts: null,
        historial: it.historial.map((h) => ({ ...h, descartado: true })),
      })
    }
    for (const e of plan.recallsDescartar) await db.eventos.update(e.id!, { descartado: true, motivo_descarte: 'repaso de un ítem de ventana no estudiada' })
    for (const e of plan.confianzaNoSe) await db.eventos.update(e.id!, { confianza: null, corregido: [...(e.corregido ?? []), { campo: 'confianza', antes: e.confianza, motivo: '«No lo sé» no lleva confianza', ts }] })
    for (const e of plan.sinExperimento) {
      const dia = diaExp(exp, new Date(e.ts))
      await db.eventos.update(e.id!, { experimento: exp.id, dia_exp: dia, corregido: [...(e.corregido ?? []), { campo: 'experimento,dia_exp', antes: { experimento: e.experimento, dia_exp: e.dia_exp }, motivo: 'evento registrado al salir de la ventana sin contexto', ts }] })
    }
    for (const x of plan.estados) {
      const a = await db.avance.get(x.ventana)
      if (a) await db.avance.put({ ...a, derivado: x.despues, pct_visto: x.d.pct_leidos, estado: x.despues === 'terminada' ? 'terminada' : a.estado === 'saltada' ? 'saltada' : 'en_curso', terminada_ts: x.despues === 'terminada' ? a.terminada_ts : null })
    }
    if (!exp.reanudacion) await db.experimentos.put({ ...exp, reanudacion: { pendiente: true, motivo: MOTIVO_REANUDACION, pedida_ts: ts } })
  })
  setExperimentoRow((await db.experimentos.toArray())[0] ?? null)
  await registrar({
    accion: 'reparacion', ventana: null, experimento: exp.id, fase: null,
    valor: {
      estados: plan.estados.map((x) => ({ ventana: x.ventana, antes: x.antes, despues: x.despues })),
      items_desprogramados: plan.itemsDesprogramar.map((i) => i.data.id), recalls_descartados: plan.recallsDescartar.map((e) => e.id),
      confianza_no_se: plan.confianzaNoSe.map((e) => e.id), experimento_rellenado: plan.sinExperimento.map((e) => e.id),
    },
  })
  return { ok: true }
}
