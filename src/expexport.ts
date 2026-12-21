// Exportar el experimento (v4.1 §7): un JSON "desliz-exp/1" con todo lo medido, para analizarlo en el chat.
import { db, setMeta } from './db'
import { derivarVentana, metricasPorDia } from './estado-export'
import { entregarRespaldo } from './exportar'

function isoLocal(d = new Date()): string {
  const p = (n: number, l = 2) => String(Math.abs(n)).padStart(l, '0')
  const off = -d.getTimezoneOffset()
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}${off >= 0 ? '+' : '-'}${p(Math.floor(Math.abs(off) / 60))}:${p(Math.abs(off) % 60)}`
}

export async function armarExperimento(): Promise<{ file: File; json: Record<string, unknown> }> {
  const exps = await db.experimentos.toArray()
  const exp = exps[0]
  const idExp = exp?.id ?? null
  const vs = (await db.ventanas.toArray()).filter((v) => !idExp || v.experimento === idExp).sort((a, b) => a.orden - b.orden)
  const ids = new Set(vs.map((v) => v.id))
  const items = (await db.items.toArray()).filter((i) => ids.has(i.ventana))
  const json = {
    formato: 'desliz-exp/1', // + campos `derivado`, eventos con repetida/descartado/corregido (rediseño de medición)
    experimento: idExp,
    exportado: isoLocal(),
    dispositivo: { ua: navigator.userAgent, standalone: matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true },
    ventanas: vs.map((v) => ({
      id: v.id, fase: v.fase, tipo: v.data.tipo ?? null, momento: v.data.momento ?? null, orden: v.orden, titulo: v.data.titulo, area: v.data.area,
      cond: v.data.cond, dificultad: v.data.dificultad, conceptos: v.data.conceptos, tiempo_esperado_seg: v.data.tiempo_esperado_seg,
      bloques: v.data.bloques.map((b) => ({ id: b.id, tipo: b.tipo, cond: b.cond, palabras: b.palabras, esperado_s: b.esperado_s })),
    })),
    items: items.map((i) => ({ id: i.data.id, ventana: i.ventana, concepto: i.concepto, fuente: i.fuente, nivel: i.nivel, clases: i.data.clases ?? null, tipo: i.data.tipo ?? 'opcion' })),
    sesiones: await db.sesiones.toArray(),
    eventos: await db.eventos.toArray(), // ts en milisegundos (epoch); `idx_en_sesion` = ordinal de la ventana en la sesión
    fsrs: items.map((i) => ({ item: i.data.id, programado: i.programado_ts ? new Date(i.programado_ts).toISOString() : null, proxima: i.proxima ? new Date(i.proxima).toISOString() : null, historial: i.historial.map((h) => ({ ts: new Date(h.ts).toISOString(), ok: h.ok, calif: h.calif, confianza: h.confianza, ms: h.ms, clase_error: h.clase_error })) })),
    diario: await db.diario.toArray(),
    // extras (no estorban al formato): notas, avance por ventana y calendario del experimento
    notas: await db.notas.toArray(),
    avance: await db.avance.toArray(),
    calendario: exp ? { dia1: exp.dia1, fases: exp.fases, pendientes: exp.pendientes, adelantadas: exp.adelantadas, desviaciones: exp.desviaciones ?? [], reanudacion: exp.reanudacion ?? null } : null,
    // derivado: estado por ventana y agregados por bloque, recalculados desde los eventos en el momento del export
    derivado: await (async () => {
      const evs = await db.eventos.toArray()
      return {
        reglas: { hojeo: '< 25 % del tiempo esperado del bloque', ausencia: 'inactividad > 90 s o app en segundo plano', estudiada: '≥ 70 % de bloques con lectura o todas sus actividades respondidas', terminada: 'estudiada + llegó al último bloque o tocó Siguiente' },
        ventanas: vs.map((v) => { const d = derivarVentana(v.data, evs); return { ...d, agregados: d.agregados } }),
        metricas_dia: metricasPorDia(evs),
      }
    })(),
  }
  const d = new Date()
  const nombre = `desliz-exp-${idExp ?? 'sin-experimento'}-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}.json`
  return { file: new File([JSON.stringify(json)], nombre, { type: 'application/json' }), json }
}

export async function exportarExperimento(): Promise<'compartido' | 'descargado' | 'cancelado'> {
  const { file } = await armarExperimento()
  const r = await entregarRespaldo(file)
  if (r !== 'cancelado') await setMeta('ultimo-export-exp', Date.now())
  return r
}
