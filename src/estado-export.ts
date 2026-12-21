// Puente para el export: estado derivado y métricas diarias (sin ciclos de importación).
import type { EventoRow } from './db'
import { hoyLocal } from './registro'
import { metricasDe } from './resumen'
export { derivarVentana } from './estado'

/** Métricas por fecha local, recalculadas desde los eventos. */
export function metricasPorDia(evs: EventoRow[]) {
  const por = new Map<string, EventoRow[]>()
  for (const e of evs) { const f = hoyLocal(new Date(e.ts)); if (!por.has(f)) por.set(f, []); por.get(f)!.push(e) }
  return [...por].sort((a, b) => a[0].localeCompare(b[0])).map(([fecha, xs]) => ({ fecha, ...metricasDe(xs) }))
}
