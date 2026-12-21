// Métricas del experimento: diario, reporte «Hoy» y RESUMEN v2 para Claude (v4 §5).
import { db, getMeta, setMeta, type EventoRow, type ExperimentoRow } from './db'
import { HOJEO_FRAC, mediana, sinAtipicos, type Metrica } from './estado'
import { retencion } from './expmotor'
import { hoyLocal } from './registro'

const fechaDe = (ts: number) => hoyLocal(new Date(ts))
const FRANJAS = ['6-12', '12-18', '18-24', '0-6'] as const

/** true / false si el evento es una respuesta con acierto o fallo; null si no aplica.
 *  Solo cuenta la PRIMERA respuesta: las repetidas y las descartadas (reparación) dan null. */
export function esAcierto(e: EventoRow): boolean | null {
  if (e.repetida || e.descartado) return null
  const v = e.valor as { correcta?: boolean; ok?: boolean } | string | null
  if (!v || typeof v !== 'object') return null
  if (e.accion === 'prediccion' || e.accion === 'item' || (e.accion === 'ingles' && typeof v.correcta === 'boolean')) return typeof v.correcta === 'boolean' ? v.correcta : null
  if (e.accion === 'recall') return typeof v.ok === 'boolean' ? v.ok : null
  return null
}
const pct = (a: number, n: number, minN = 3) => (n >= minN ? String(Math.round((100 * a) / n)) : '-')

export function experimentoTerminado(exp: ExperimentoRow | null, avance: { ventana: string; estado: string }[]): boolean {
  const ex = exp?.fases.find((f) => f.id === 'EX')
  if (!ex || !ex.ventanas.length) return false
  return ex.ventanas.every((id) => avance.find((a) => a.ventana === id)?.estado === 'terminada')
}

export interface Hoy {
  fecha: string
  min: number
  reels: number | null
  racha: number
  sesiones: number
  ventanas: number
  bloques: number
  preguntas: number // cuántas contestaste (sin decir cuántas acertaste)
  temaMasTiempo: { titulo: string; min: number } | null
  atasco: { ventana: string; bloque: string; x: number } | null
  verAciertos: boolean
  aciertos: { a: number; n: number } | null
  metricas: MetricasDia
}

function minutos(evs: EventoRow[]): number {
  return evs.filter((e) => e.accion === 'bloque_visto' && !e.descartado).reduce((s, e) => s + (e.visible_ms ?? 0), 0) / 60000
}

// ---------- agregados diarios (rediseño B.6–B.7): medianas y rangos, cada métrica con su n ----------
/** Clase de una visita usando el esperado guardado en la fila (no hace falta la ventana). */
function claseFila(e: EventoRow): 'lectura' | 'hojeo' | 'ausencia' {
  const val = e.valor as { esperado_ms?: number; ausencia_ms?: number } | null
  const ms = e.visible_ms ?? 0
  if (ms === 0 && (val?.ausencia_ms ?? 0) > 0) return 'ausencia'
  return ms >= HOJEO_FRAC * Math.max(val?.esperado_ms ?? 0, 1500) ? 'lectura' : 'hojeo'
}
const visitas = (evs: EventoRow[]) => evs.filter((e) => e.accion === 'bloque_visto' && !e.descartado && ((e.visible_ms ?? 0) > 0 || ((e.valor as { ausencia_ms?: number } | null)?.ausencia_ms ?? 0) > 0))

export interface MetricasDia {
  minutos_lectura: Metrica // valor = suma de minutos de lectura efectiva; n = visitas de lectura
  ppm: Metrica // mediana de palabras/min en bloques de texto leídos, sin atípicos (IQR); p25–p75
  ppm_atipicos: number
  aciertos_franja: Record<string, { a: number; n: number }>
  caida: { minuto: number | null; base: { pct: number; n: number } | null; tramos: { desde: number; pct: number | null; n: number }[] }
  tasa_hojeo: Metrica // valor = hojeos / (lecturas + hojeos)
}

export function metricasDe(evs: EventoRow[]): MetricasDia {
  const vs = visitas(evs)
  const lect = vs.filter((e) => claseFila(e) === 'lectura')
  const hoj = vs.filter((e) => claseFila(e) === 'hojeo')
  const crudos = lect.filter((e) => e.tipo_bloque === 'texto' && (e.palabras ?? 0) > 0 && (e.visible_ms ?? 0) > 0).map((e) => (e.palabras! / (e.visible_ms! / 60000)))
  const limpios = sinAtipicos(crudos)
  const resp = evs.filter((e) => esAcierto(e) !== null && e.valor !== 'ignorada')
  const af: Record<string, { a: number; n: number }> = {}
  for (const fr of FRANJAS) { const q = resp.filter((e) => e.franja === fr); af[fr] = { a: q.filter((e) => esAcierto(e)).length, n: q.length } }
  // Caída: % de aciertos por tramo de minutos dentro de la sesión; la caída es el primer tramo ≥ 20 puntos bajo el tramo base (n ≥ 3).
  const cortes = [0, 10, 20, 30]
  const tramos = cortes.map((desde, i) => {
    const q = resp.filter((e) => (e.min_en_sesion ?? 0) >= desde && (i === cortes.length - 1 || (e.min_en_sesion ?? 0) < cortes[i + 1]))
    return { desde, n: q.length, pct: q.length ? Math.round((100 * q.filter((e) => esAcierto(e)).length) / q.length) : null }
  })
  const bi = tramos.findIndex((t) => t.n >= 3)
  const base = bi >= 0 ? { pct: tramos[bi].pct!, n: tramos[bi].n } : null
  const cae = base ? tramos.slice(bi + 1).find((t) => t.n >= 3 && t.pct! <= base.pct - 20) : undefined
  const r1 = (x: number) => Math.round(x * 10) / 10
  return {
    minutos_lectura: { valor: r1(lect.reduce((s, e) => s + (e.visible_ms ?? 0), 0) / 60000), n: lect.length },
    ppm: mediana(limpios), ppm_atipicos: crudos.length - limpios.length,
    aciertos_franja: af,
    caida: { minuto: cae?.desde ?? null, base, tramos },
    tasa_hojeo: { valor: lect.length + hoj.length ? Math.round((100 * hoj.length) / (lect.length + hoj.length)) / 100 : null, n: lect.length + hoj.length },
  }
}

export async function calcularHoy(fecha = hoyLocal()): Promise<Hoy> {
  const todos = await db.eventos.toArray()
  const hoy = todos.filter((e) => fechaDe(e.ts) === fecha)
  const dias = new Set(todos.filter((e) => e.accion === 'bloque_visto' && (e.visible_ms ?? 0) > 0).map((e) => fechaDe(e.ts)))
  let racha = 0
  for (let d = new Date(`${fecha}T12:00:00`); dias.has(hoyLocal(d)); d.setDate(d.getDate() - 1)) racha++
  const ventanas = new Map((await db.ventanas.toArray()).map((v) => [v.id, v]))
  const porVentana = new Map<string, number>()
  for (const e of hoy) if (e.accion === 'bloque_visto' && e.ventana) porVentana.set(e.ventana, (porVentana.get(e.ventana) ?? 0) + (e.visible_ms ?? 0))
  const top = [...porVentana.entries()].sort((a, b) => b[1] - a[1])[0]
  let atasco: Hoy['atasco'] = null
  for (const e of hoy) {
    if (e.accion !== 'bloque_visto' || !e.ventana || !e.bloque) continue
    const esp = (e.valor as { esperado_ms?: number } | null)?.esperado_ms ?? 0
    const x = esp > 0 ? (e.visible_ms ?? 0) / esp : 0
    if (x >= 2 && x <= 10 && (!atasco || x > atasco.x)) atasco = { ventana: e.ventana, bloque: e.bloque, x: Math.round(x * 10) / 10 }
  }
  const preg = hoy.filter((e) => ['prediccion', 'item', 'recall', 'ingles'].includes(e.accion) && e.valor !== 'ignorada' && esAcierto(e) !== null)
  const met = metricasDe(hoy)
  const [exp] = await db.experimentos.toArray()
  const verAciertos = !exp || experimentoTerminado(exp, await db.avance.toArray())
  const daily = await db.daily.get(fecha)
  return {
    fecha, min: Math.round(minutos(hoy) * 10) / 10, reels: daily?.reels_min ?? null, racha,
    sesiones: new Set(hoy.map((e) => e.sesion)).size,
    ventanas: new Set(hoy.filter((e) => e.accion === 'ventana_vista').map((e) => e.ventana)).size,
    bloques: hoy.filter((e) => e.accion === 'bloque_visto' && (e.visible_ms ?? 0) >= 300).length,
    preguntas: preg.length,
    temaMasTiempo: top ? { titulo: ventanas.get(top[0])?.data.titulo ?? top[0], min: Math.round((top[1] / 60000) * 10) / 10 } : null,
    atasco, verAciertos,
    aciertos: verAciertos ? { a: preg.filter((e) => esAcierto(e)).length, n: preg.length } : null,
    metricas: met,
  }
}

/** Snapshot del día en `diario` (así el historial sobrevive aunque se borren ventanas viejas). */
export async function actualizarDiario(fecha = hoyLocal()) {
  const h = await calcularHoy(fecha)
  await db.diario.put({ fecha, reels_min: h.reels, desliz_min: h.min, resumen: { sesiones: h.sesiones, ventanas: h.ventanas, bloques: h.bloques, preguntas: h.preguntas, metricas: h.metricas } })
}

// ---------- RESUMEN v2 ----------
const corta = (t: string, n = 160) => (t.length > n ? t.slice(0, n - 1) + '…' : t).replace(/\s+/g, ' ')

export async function armarResumenV2(): Promise<{ texto: string; desde: string; hasta: string }> {
  const todos = await db.eventos.orderBy('ts').toArray()
  const hasta = hoyLocal()
  const ultimo = await getMeta<string | null>('ultimo-resumen-v2', null)
  const desde = ultimo ?? (todos[0] ? fechaDe(todos[0].ts) : hasta)
  const evs = todos.filter((e) => fechaDe(e.ts) >= desde && fechaDe(e.ts) <= hasta)
  const ventanas = await db.ventanas.toArray()
  const vPor = new Map(ventanas.map((v) => [v.id, v]))
  const items = await db.items.toArray()
  const L: string[] = []

  const ses = new Set(evs.map((e) => e.sesion)).size
  const min = Math.round(minutos(evs))
  const reelsFilas = (await db.daily.toArray()).filter((d) => d.fecha >= desde && d.fecha <= hasta && d.reels_min != null)
  const reels = reelsFilas.length ? String(reelsFilas.reduce((s, d) => s + d.reels_min!, 0)) : '-'
  L.push(`DESLIZ·RESUMEN v2 | ${desde}→${hasta} | ses ${ses} | min ${min} | reels ${reels}`)

  // velocidad de lectura: mediana de palabras/min en visitas de lectura a bloques de texto, sin atípicos (IQR)
  const met = metricasDe(evs)
  L.push(`VELOCIDAD_LECTURA ${met.ppm.valor ?? '-'} ppm [p25 ${met.ppm.p25 ?? '-'}–p75 ${met.ppm.p75 ?? '-'}] n ${met.ppm.n} (atípicos fuera ${met.ppm_atipicos})`)
  L.push(`LECTURA_EFECTIVA ${met.minutos_lectura.valor} min n ${met.minutos_lectura.n} | HOJEO ${met.tasa_hojeo.valor ?? '-'} n ${met.tasa_hojeo.n} | CAIDA_MIN ${met.caida.minuto ?? '-'}`)

  // cursos
  L.push('CURSOS id:orden_actual/total dom% fallados')
  const cursos = [...new Set(ventanas.map((v) => v.curso))]
  const hace7 = Date.now() - 7 * 86400000
  for (const c of cursos) {
    const vs = ventanas.filter((v) => v.curso === c)
    const avs = await db.avance.bulkGet(vs.map((v) => v.id))
    const act = Math.max(0, ...vs.filter((_, i) => avs[i]).map((v) => v.orden))
    const q = evs.filter((e) => vPor.get(e.ventana ?? '')?.curso === c && esAcierto(e) !== null && e.valor !== 'ignorada')
    const fallos = new Map<string, number>()
    for (const e of q) if (esAcierto(e) === false && e.ts >= hace7) { const k = (e.valor as { concepto?: string })?.concepto; if (k) fallos.set(k, (fallos.get(k) ?? 0) + 1) }
    const fall = [...fallos].filter(([, n]) => n >= 2).map(([k]) => k)
    const dom = pct(q.filter((e) => esAcierto(e)).length, q.length)
    L.push(`${c} ${act}/${vs.length} ${dom === '-' ? '-' : dom + '%'} [${fall.join(',')}]`)
  }

  // retención FSRS
  const riesgo = items.filter((i) => i.historial.length > 0).map((i) => ({ c: i.concepto, r: retencion(i) })).filter((x): x is { c: string; r: number } => x.r != null && x.r < 0.7)
  const minPorConcepto = new Map<string, number>()
  for (const x of riesgo) minPorConcepto.set(x.c, Math.min(minPorConcepto.get(x.c) ?? 1, x.r))
  L.push(`CONCEPTOS_EN_RIESGO ${[...minPorConcepto].sort((a, b) => a[1] - b[1]).slice(0, 6).map(([c, r]) => `${c}(${r.toFixed(2)})`).join(' ') || '-'}`)

  // atascos
  const at = new Map<string, number>()
  for (const e of evs) {
    if (e.accion !== 'bloque_visto' || !e.ventana || !e.bloque) continue
    const esp = (e.valor as { esperado_ms?: number } | null)?.esperado_ms ?? 0
    const x = esp > 0 ? (e.visible_ms ?? 0) / esp : 0
    if (x >= 2 && x <= 10) at.set(`${e.ventana}#${e.bloque}`, Math.max(at.get(`${e.ventana}#${e.bloque}`) ?? 0, x))
  }
  L.push('ATASCOS ventana#bloque x_tiempo')
  L.push([...at].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, x]) => `${k} x${x.toFixed(1)}`).join(' | ') || '-')

  // formato: área·tipo → completa% ♥ aciertos%
  L.push('FORMATO area·tipo completa% ♥ aciertos%')
  const fm = new Map<string, { n: number; ok: number; like: number; q: number; a: number }>()
  const celda = (k: string) => { let c = fm.get(k); if (!c) fm.set(k, (c = { n: 0, ok: 0, like: 0, q: 0, a: 0 })); return c }
  for (const e of evs) {
    if (!e.tipo_bloque || !e.ventana) continue
    const k = `${vPor.get(e.ventana)?.data.area ?? '?'}·${e.tipo_bloque}`
    if (e.accion === 'bloque_visto') { const c = celda(k); c.n++; const esp = (e.valor as { esperado_ms?: number } | null)?.esperado_ms ?? 0; if ((e.visible_ms ?? 0) >= 0.5 * esp && (e.visible_ms ?? 0) >= 300) c.ok++ }
    else if (e.accion === 'like' && (e.valor as { activo?: boolean } | null)?.activo) celda(k).like++
    const a = esAcierto(e); if (a !== null && e.valor !== 'ignorada') { const c = celda(k); c.q++; if (a) c.a++ }
  }
  L.push([...fm].filter(([, c]) => c.n >= 2).sort((a, b) => b[1].n - a[1].n).slice(0, 8).map(([k, c]) => `${k} ${pct(c.ok, c.n, 2)} ${c.like} ${pct(c.a, c.q)}`).join(' | ') || '-')

  // franja
  L.push('FRANJA completa% aciertos% (6-12,12-18,18-24,0-6)')
  L.push(FRANJAS.map((fr) => {
    const vv = evs.filter((e) => e.accion === 'ventana_vista' && e.franja === fr)
    const q = evs.filter((e) => e.franja === fr && esAcierto(e) !== null && e.valor !== 'ignorada')
    return `${pct(vv.filter((e) => ['estudiada', 'terminada'].includes(String((e.valor as { estado?: string })?.estado))).length, vv.length, 2)}/${pct(q.filter((e) => esAcierto(e)).length, q.length)}`
  }).join(', '))

  const aburre = [...new Set(evs.filter((e) => e.accion === 'aburre' && e.ventana).map((e) => e.ventana!))]
  L.push(`ABURRE ${aburre.join(', ') || '-'}`)

  L.push('DUDAS')
  const notas = (await db.notas.toArray()).filter((n) => fechaDe(n.ts) >= desde && fechaDe(n.ts) <= hasta)
  if (notas.length) notas.slice(0, 6).forEach((n) => L.push(`${n.ventana}${n.bloque ? '#' + n.bloque : ''}: "${corta(n.texto)}"`)); else L.push('-')

  L.push('PRODUCIR')
  const prod = evs.filter((e) => e.accion === 'producir')
  if (prod.length) prod.slice(0, 6).forEach((e) => L.push(`${e.ventana}${e.bloque ? '#' + e.bloque : ''}: "${corta(String((e.valor as { texto?: string })?.texto ?? ''))}"`)); else L.push('-')

  L.push('INGLES_ERRORES')
  const er = new Map<string, number>()
  for (const e of evs) {
    if (e.accion !== 'ingles' || esAcierto(e) !== false || !e.ventana || !e.bloque) continue
    const d = vPor.get(e.ventana)?.data.bloques.find((b) => b.id === e.bloque)?.d as { opciones?: string[]; correcta?: number } | undefined
    const bien = d?.opciones?.[d.correcta ?? -1]
    const mal = (e.valor as { texto_elegido?: string })?.texto_elegido
    if (mal && bien) er.set(`"${mal}" → "${bien}"`, (er.get(`"${mal}" → "${bien}"`) ?? 0) + 1)
  }
  if (er.size) [...er].sort((a, b) => b[1] - a[1]).slice(0, 5).forEach(([k, n]) => L.push(`${k} (x${n})`)); else L.push('-')
  return { texto: L.join('\n'), desde, hasta }
}

export async function marcarResumenCopiado(hasta: string) { await setMeta('ultimo-resumen-v2', hasta) }
