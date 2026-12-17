// Mi patrón (SPEC §9): estadísticas de tu comportamiento y el "resumen denso" para Claude.
import { db, getMeta, SALIDAS, type ArmRow, type CardRow, type DailyRow, type EventRow, type Modo, type ProgressRow, type SessionRow } from './db'
import type { Serie } from './lote'

export const MODOS: Modo[] = ['complejo', 'suelto', 'reflexivo', 'practico']
export const FRANJAS = [[6, 12], [12, 18], [18, 24], [0, 6]] as const
export const franjaDe = (hora: number) => FRANJAS.findIndex(([a, b]) => hora >= a && hora < b)

export const fecha = (ts: number) => {
  const d = new Date(ts)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const inicioDelDia = (ts: number) => { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime() }
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : null)

export interface Datos {
  cards: CardRow[]
  events: EventRow[]
  sessions: SessionRow[]
  arms: ArmRow[]
  progress: ProgressRow[]
  daily: DailyRow[]
  series: Record<string, Serie>
}

export async function cargarDatos(): Promise<Datos> {
  return {
    cards: await db.cards.toArray(),
    events: await db.events.orderBy('id').toArray(),
    sessions: await db.sessions.toArray(),
    arms: await db.arms.toArray(),
    progress: await db.progress.toArray(),
    daily: await db.daily.toArray(),
    series: await getMeta<Record<string, Serie>>('series', {}),
  }
}

const salidas = (ev: EventRow[]) => ev.filter((e) => SALIDAS.includes(e.accion))

// Minutos en Desliz por día = suma del tiempo visible en las cartas de las que saliste.
export function minutosPorDia(events: EventRow[]): Map<string, number> {
  const m = new Map<string, number>()
  for (const e of salidas(events)) m.set(fecha(e.ts), (m.get(fecha(e.ts)) ?? 0) + e.dwell_ms / 60000)
  return m
}

export interface FilaStats { clave: string; vistas: number; completas: number | null; aburre: number | null }
export function statsPor(events: EventRow[], campo: 'carril' | 'modo'): FilaStats[] {
  const grupos = new Map<string, EventRow[]>()
  for (const e of salidas(events)) grupos.set(e[campo], [...(grupos.get(e[campo]) ?? []), e])
  return [...grupos].map(([clave, ev]) => ({
    clave, vistas: ev.length,
    completas: pct(ev.filter((e) => e.completa).length, ev.length),
    aburre: pct(ev.filter((e) => e.accion === 'aburre').length, ev.length),
  })).sort((a, b) => b.vistas - a.vistas)
}

// % de cartas completadas por modo y franja horaria: el mapa de "a qué hora me entra qué".
export function horaPorModo(events: EventRow[]): Record<Modo, (number | null)[]> {
  const out = {} as Record<Modo, (number | null)[]>
  for (const m of MODOS) {
    const ev = salidas(events).filter((e) => e.modo === m)
    out[m] = FRANJAS.map((_, i) => {
      const f = ev.filter((e) => franjaDe(e.hora) === i)
      return pct(f.filter((e) => e.completa).length, f.length)
    })
  }
  return out
}

export interface StatsSerie { id: string; titulo: string; vistos: number; total: number; saltados: number; predAcertadas: number; predCerradas: number; predLibres: number }
export function statsSeries(d: Datos): StatsSerie[] {
  const ids = new Set(d.cards.filter((c) => c.data.serie).map((c) => c.data.serie!))
  return [...ids].map((id) => {
    const pasos = d.cards.filter((c) => c.data.serie === id && c.data.tipo_carta !== 'ayer')
    let vistos = 0, saltados = 0, predAcertadas = 0, predCerradas = 0, predLibres = 0
    for (const c of pasos) {
      const ev = d.events.filter((e) => e.card_id === c.id)
      const sal = salidas(ev)
      if (sal.length) vistos++
      // Saltado = su última salida fue en menos de 2 s y sin completarla.
      const ult = sal[sal.length - 1]
      if (ult && ult.salto_rapido && !ult.completa) saltados++
      if (c.data.tipo_carta === 'prediccion') {
        const r = ev.filter((e) => e.accion === 'responder')[0] // la primera predicción es la que cuenta
        if (r && r.correcta !== null) { predCerradas++; if (r.correcta) predAcertadas++ }
        else if (r) predLibres++
      }
    }
    return { id, titulo: d.series[id]?.titulo ?? id, vistos, total: pasos.length, saltados, predAcertadas, predCerradas, predLibres }
  }).filter((s) => s.vistos > 0)
}

const media = (a: ArmRow) => a.a / (a.a + a.b)
const nArm = (a: ArmRow) => Math.round(a.a + a.b - 2)

// ---------- resumen denso (formato DESLIZ·RESUMEN v1, SPEC §9) ----------
// Periodo: desde el día en que copiaste el último resumen (inclusive) hasta hoy. La primera vez: todo.
export function resumen(d: Datos, desdeTs: number | null, ahora = Date.now()): string {
  const desde = desdeTs ? inicioDelDia(desdeTs) : Math.min(ahora, ...d.events.map((e) => e.ts))
  const ev = d.events.filter((e) => e.ts >= desde && e.ts <= ahora)
  const sal = salidas(ev)
  const porId = new Map(d.cards.map((c) => [c.id, c]))
  const L: string[] = []

  const sesiones = new Set(ev.map((e) => e.session_id)).size
  const min = Math.round(sal.reduce((s, e) => s + e.dwell_ms, 0) / 60000)
  const reels = d.daily.filter((x) => x.reels_min !== null && x.fecha >= fecha(desde) && x.fecha <= fecha(ahora)).map((x) => x.reels_min!)
  const reelsProm = reels.length ? Math.round(reels.reduce((a, b) => a + b, 0) / reels.length) : '—'
  L.push(`DESLIZ·RESUMEN v1 | desde ${fecha(desde)} hasta ${fecha(ahora)} | sesiones ${sesiones} | min ${min} | reels_prom ${reelsProm}`)

  // Arco activo del eje = el de la última carta del eje que viste.
  const ultEje = [...salidas(d.events)].reverse().find((e) => porId.get(e.card_id)?.carril === 'eje')
  if (ultEje) {
    const arco = porId.get(ultEje.card_id)!.arco
    const pasos = d.cards.filter((c) => c.arco === arco && c.data.tipo_carta !== 'ayer')
    const paso = d.progress.find((p) => p.arco === arco)?.paso_actual ?? 0
    const resp = d.events.filter((e) => e.accion === 'responder' && e.correcta !== null && porId.get(e.card_id)?.arco === arco)
    L.push(`ARCO eje:${arco} paso ${paso}/${pasos.length} | aciertos ${resp.filter((e) => e.correcta).length}/${resp.length}`)
  } else L.push('ARCO eje:— paso 0/0 | aciertos 0/0')

  const ss = statsSeries(d)
  if (ss.length) {
    L.push('SERIES (vistos/total · saltados · predicciones acertadas)')
    for (const s of ss) L.push(`${s.id} ${s.vistos}/${s.total} · saltados ${s.saltados} · pred ${s.predAcertadas}/${s.predCerradas}${s.predLibres ? ` +${s.predLibres} libres` : ''}`)
  }

  L.push('BRAZOS (carril·modo·energía: a/b → media, n)')
  const arms = [...d.arms].sort((a, b) => nArm(b) - nArm(a))
  if (!arms.length) L.push('(sin datos: el recomendador H2 está en pausa)')
  for (let i = 0; i < arms.length && L.length < 14; i += 4)
    L.push(arms.slice(i, i + 4).map((a) => `${a.key.replaceAll('|', '·')} ${a.a}/${a.b} ${media(a).toFixed(2)} n${nArm(a)}`).join(' | '))

  L.push('HORA×MODO %completa (franjas 6-12,12-18,18-24,0-6)')
  const hm = horaPorModo(ev)
  L.push(MODOS.map((m) => `${m} ${hm[m].map((v) => v ?? '–').join(',')}`).join(' | '))

  const aburre = new Map<string, number>()
  for (const e of sal.filter((e) => e.accion === 'aburre')) aburre.set(e.card_id, (aburre.get(e.card_id) ?? 0) + 1)
  L.push(`ABURRE top: ${[...aburre].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([id, n]) => `${id}(${n})`).join(' ') || '—'}`)

  const ultimaResp = new Map<string, EventRow>()
  for (const e of ev.filter((e) => e.accion === 'responder')) ultimaResp.set(e.card_id, e)
  L.push(`FALLADAS: ${[...ultimaResp.values()].filter((e) => e.correcta === false).map((e) => e.card_id).join(', ') || '—'}`)

  // Abiertas = respuestas de texto (abiertas, predicciones libres y 'producir').
  const abiertas = ev.filter((e) => e.accion === 'responder' && e.correcta === null && e.respuesta)
  const guardadas = [...new Set(ev.filter((e) => e.accion === 'guardar').map((e) => e.card_id))]
  const cupo = Math.max(0, 40 - L.length - 2)
  L.push('ABIERTAS:')
  for (const e of abiertas.slice(-cupo)) {
    const t = e.respuesta!.replace(/\s+/g, ' ').trim()
    L.push(`${e.card_id}: "${t.length > 160 ? t.slice(0, 157) + '…' : t}"`)
  }
  if (!abiertas.length) L.push('—')
  L.push(`GUARDADAS: ${guardadas.join(', ') || '—'}`)
  return L.join('\n')
}
