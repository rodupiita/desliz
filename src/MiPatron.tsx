// Pantalla "Mi patrón" (SPEC §9).
import { useEffect, useState } from 'react'
import { db, getMeta, setMeta } from './db'
import { cargarDatos, fecha, FRANJAS, horaPorModo, minutosPorDia, MODOS, resumen, statsPor, statsSeries, type Datos } from './patron'

export function MiPatron({ cerrar }: { cerrar: () => void }) {
  const [d, setD] = useState<Datos | null>(null)
  const [desde, setDesde] = useState<number | null>(null)
  const [reels, setReels] = useState('')
  const [msg, setMsg] = useState('')
  const hoy = fecha(Date.now())

  async function cargar() {
    const datos = await cargarDatos()
    setD(datos)
    setDesde(await getMeta<number | null>('ultimo-resumen', null))
    const r = datos.daily.find((x) => x.fecha === hoy)?.reels_min
    if (r !== undefined && r !== null) setReels(String(r))
  }
  useEffect(() => { cargar() }, [])

  if (!d) return <div className="ajustes" />

  const mins = minutosPorDia(d.events)
  const dias = Array.from({ length: 7 }, (_, i) => fecha(Date.now() - i * 86_400_000))
  const hm = horaPorModo(d.events)
  const texto = resumen(d, desde)

  async function guardarReels() {
    const n = Number(reels)
    if (!Number.isFinite(n) || n < 0) { setMsg('Escribe minutos (número ≥ 0).'); return }
    await db.daily.put({ fecha: hoy, reels_min: Math.round(n), desliz_min: Math.round(mins.get(hoy) ?? 0) })
    setMsg('Guardado ✓')
    cargar()
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto)
    } catch {
      const ta = document.getElementById('resumen-texto') as HTMLTextAreaElement
      ta.select()
      document.execCommand('copy')
    }
    await setMeta('ultimo-resumen', Date.now())
    setMsg('Resumen copiado ✓ · pégalo en tu chat con Claude')
  }

  const reelsDe = (f: string) => d.daily.find((x) => x.fecha === f)?.reels_min

  return (
    <div className="ajustes patron">
      <header>
        <h1>Mi patrón</h1>
        <button className="cerrar" onClick={cerrar} aria-label="Cerrar">✕</button>
      </header>

      <section>
        <h2>Reels hoy (min)</h2>
        <p className="tenue">Tiempo en pantalla → Instagram + TikTok de hoy.</p>
        <div className="fila">
          <input type="number" inputMode="numeric" min={0} value={reels} onChange={(e) => setReels(e.target.value)} placeholder="0" />
          <button className="primario" onClick={guardarReels}>Guardar</button>
        </div>
      </section>

      <section>
        <h2>Minutos: Desliz vs Reels</h2>
        <table>
          <thead><tr><th>Día</th><th>Desliz</th><th>Reels</th></tr></thead>
          <tbody>
            {dias.map((f) => (
              <tr key={f}><td>{f === hoy ? 'Hoy' : f.slice(5)}</td><td>{Math.round(mins.get(f) ?? 0)}</td><td>{reelsDe(f) ?? '—'}</td></tr>
            ))}
          </tbody>
        </table>
      </section>

      {statsSeries(d).length > 0 && (
        <section>
          <h2>Series</h2>
          <table>
            <thead><tr><th>Serie</th><th>Vistos</th><th>Saltados</th><th>Pred. ✓</th></tr></thead>
            <tbody>
              {statsSeries(d).map((s) => (
                <tr key={s.id}><td>{s.titulo}</td><td>{s.vistos}/{s.total}</td><td>{s.saltados}</td><td>{s.predAcertadas}/{s.predCerradas}{s.predLibres ? ` +${s.predLibres}` : ''}</td></tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {(['carril', 'modo'] as const).map((campo) => (
        <section key={campo}>
          <h2>Por {campo}</h2>
          <table>
            <thead><tr><th>{campo}</th><th>Vistas</th><th>% completas</th><th>% aburre</th></tr></thead>
            <tbody>
              {statsPor(d.events, campo).map((f) => (
                <tr key={f.clave}><td>{f.clave}</td><td>{f.vistas}</td><td>{f.completas ?? '—'}</td><td>{f.aburre ?? '—'}</td></tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}

      <section>
        <h2>Hora × modo (% completas)</h2>
        <table>
          <thead><tr><th>Modo</th>{FRANJAS.map(([a, b]) => <th key={a}>{a}–{b}</th>)}</tr></thead>
          <tbody>
            {MODOS.map((m) => <tr key={m}><td>{m}</td>{hm[m].map((v, i) => <td key={i}>{v ?? '—'}</td>)}</tr>)}
          </tbody>
        </table>
      </section>

      <section>
        <h2>Lo que el algoritmo cree de ti</h2>
        {d.arms.length ? (
          <table>
            <thead><tr><th>Brazo</th><th>a</th><th>b</th><th>media</th></tr></thead>
            <tbody>{d.arms.map((a) => <tr key={a.key}><td>{a.key.replaceAll('|', '·')}</td><td>{a.a}</td><td>{a.b}</td><td>{(a.a / (a.a + a.b)).toFixed(2)}</td></tr>)}</tbody>
          </table>
        ) : <p className="tenue">Sin datos: el recomendador (H2) está en pausa.</p>}
      </section>

      <section>
        <h2>Resumen para Claude</h2>
        <button className="primario" onClick={copiar}>Copiar resumen para Claude</button>
        {msg && <p className="tenue">{msg}</p>}
        <textarea id="resumen-texto" className="resumen" readOnly value={texto} rows={14} />
      </section>
    </div>
  )
}
