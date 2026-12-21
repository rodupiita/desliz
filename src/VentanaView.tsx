// Una ventana a pantalla completa: bloques en columna, medición por bloque, barra de acciones y pie.
// Rediseño: al abrirla se restaura todo desde los eventos (respuestas, pasos, posición). Cerrar, volver o releer no rompe nada.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BloqueView, CtxV, textoDeBloque, type CtxVentana } from './Bloques'
import { db, type Energia, type EventoRow, type VentanaRow } from './db'
import { vale } from './estado'
import { abrirVentana, actualizarEstado, cerrarVisita, dormirVentana, guardarPosicion, type Motivo } from './expmotor'
import { LabHost } from './LabHost'
import { Medidor } from './medidor'
import { entrarVentana, fijarEnergia, registrar, salirVentana, sesionActual, suscribirSesion } from './registro'
import { callar, hablar, hablando } from './voz'
import type { Bloque } from './ventana'

interface Props {
  fila: VentanaRow
  exp: string | null
  oculto: boolean // hay algo encima (menú, Mi patrón, Ajustes, reporte, índice): el tiempo no cuenta
  aviso?: string | null // p. ej. «Adelantada: es del día 2»
  posicion: { bloque: string | null; scroll: number } | null // dónde se quedó Rod (si es esta ventana)
  ir: (delta: 1 | -1, motivo: Motivo) => void
  abrirIndice: () => void
  abrirMenu: () => void
  numero: string // «3 de 12»
}

export function VentanaView({ fila, exp, oculto, aviso: avisoFijo, posicion, ir, abrirIndice, abrirMenu, numero }: Props) {
  const v = fila.data
  const [m, setM] = useState<Medidor | null>(null)
  const [prev, setPrev] = useState<EventoRow[] | null>(null)
  const respondidos = useRef(new Set<string>())
  const motivo = useRef<Motivo>('salida')
  const scrollRef = useRef<HTMLDivElement>(null)
  const [lab, setLab] = useState<Bloque | null>(null)
  const [energia, setEnergia] = useState<Energia>(sesionActual()?.energia ?? '?')
  const [ocultaEnergia, setOcultaEnergia] = useState(false)
  const [nota, setNota] = useState<string | null>(null)
  const [aviso, setAviso] = useState('')
  const [like, setLike] = useState(false)
  const [fav, setFav] = useState(false)
  const [auto, setAuto] = useState<string | null>(null)

  useEffect(() => suscribirSesion(() => setEnergia(sesionActual()?.energia ?? '?')), [])

  // Abrir: eventos previos (para restaurar) + medidor. Desmontar: se escribe lo medido y se recalcula el estado.
  useEffect(() => {
    let med: Medidor | null = null
    let vivo = true
    respondidos.current = new Set()
    motivo.current = 'salida'
    ;(async () => {
      await entrarVentana(v, exp)
      await abrirVentana(v)
      const evs = (await db.eventos.where('ventana').equals(v.id).toArray()).filter(vale)
      if (!vivo) return
      const ult = (a: string) => { const e = evs.filter((x) => x.accion === a).pop(); return !!(e?.valor as { activo?: boolean } | null)?.activo }
      setLike(ult('like')); setFav(ult('favorito'))
      setAuto(((evs.filter((x) => x.accion === 'autoeval').pop()?.valor as { nivel?: string } | null)?.nivel) ?? null)
      setPrev(evs)
      med = new Medidor(v)
      setM(med)
    })()
    return () => {
      vivo = false
      if (med) void cerrarVisita(v, exp, med, motivo.current, respondidos.current)
      salirVentana()
      callar()
    }
  }, [fila.id, fila.importada_en]) // eslint-disable-line react-hooks/exhaustive-deps

  // Con algo encima (o la app en segundo plano) la visita se corta: ese tiempo no es lectura.
  useEffect(() => { m?.setOculto(oculto || !!lab) }, [m, oculto, lab])
  // Al irse a segundo plano se recalcula el estado (por si Rod ya no vuelve a esta ventana).
  useEffect(() => {
    const vis = () => { if (document.visibilityState === 'hidden') setTimeout(() => void actualizarEstado(v), 400) }
    document.addEventListener('visibilitychange', vis)
    return () => document.removeEventListener('visibilitychange', vis)
  }, [v])

  // Restaurar la posición de lectura (una vez que los bloques están pintados).
  useEffect(() => {
    if (!m || !posicion || !scrollRef.current) return
    const el = scrollRef.current
    requestAnimationFrame(() => {
      if (posicion.scroll > 0) el.scrollTop = posicion.scroll
      else if (posicion.bloque) document.getElementById(`blq-${posicion.bloque}`)?.scrollIntoView()
    })
  }, [m]) // eslint-disable-line react-hooks/exhaustive-deps

  // Guardar la posición mientras lee (cada ~1 s como máximo).
  useEffect(() => {
    const el = scrollRef.current
    if (!el || !m) return
    let t: ReturnType<typeof setTimeout> | null = null
    const guardar = () => { t = null; void guardarPosicion({ ventana: v.id, bloque: m.actual(), scroll: Math.round(el.scrollTop), ts: Date.now() }) }
    const on = () => { if (!t) t = setTimeout(guardar, 900) }
    el.addEventListener('scroll', on, { passive: true })
    guardar()
    return () => { el.removeEventListener('scroll', on); if (t) { clearTimeout(t); guardar() } }
  }, [m, v.id])

  // Deslizar a los lados = ventana anterior / siguiente (no dentro de campos de texto ni con un dedo vertical).
  const toque = useRef<{ x: number; y: number; t: number } | null>(null)
  function inicio(e: React.TouchEvent) {
    const tg = e.target as HTMLElement
    if (tg.closest('textarea, input, .dg, .opciones') || e.touches.length > 1) { toque.current = null; return }
    toque.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() }
  }
  function fin(e: React.TouchEvent) {
    const t0 = toque.current; toque.current = null
    if (!t0) return
    const dx = e.changedTouches[0].clientX - t0.x, dy = e.changedTouches[0].clientY - t0.y
    if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy) && Date.now() - t0.t < 800) mover(dx < 0 ? 1 : -1, 'deslizar')
  }

  const respondio = useCallback(() => { void actualizarEstado(v) }, [v])
  const ctx = useMemo<CtxVentana | null>(() => (m && prev ? { v, m, prev, respondidos: respondidos.current, respondio, abrirLab: setLab } : null), [m, prev, v, respondio])

  function mover(delta: 1 | -1, mot: Motivo) { motivo.current = mot; ir(delta, mot) }
  async function dormir() {
    if (!m) return
    await registrar({ accion: 'aburre', valor: { bloque_actual: m.actual() } })
    await dormirVentana(v)
    mover(1, 'dormida')
  }
  function dar(msg: string) { setAviso(msg); setTimeout(() => setAviso(''), 1800) }
  const bloqueActual = () => v.bloques.find((x) => x.id === m?.actual()) ?? null
  async function meGusta() { const n = !like; setLike(n); await registrar({ accion: 'like', bloque: bloqueActual(), valor: { activo: n } }); dar(n ? '♥ Anotado' : 'Quitado') }
  async function guardar() { const n = !fav; setFav(n); await registrar({ accion: 'favorito', valor: { activo: n } }); dar(n ? '🔖 Guardada' : 'Quitada') }
  async function escuchar() {
    if (!m) return
    if (hablando()) { callar(); return }
    const id = m.actual() ?? v.bloques[0].id
    const b = v.bloques.find((x) => x.id === id)!
    hablar(textoDeBloque(b), 'es-MX')
    await registrar({ accion: 'escuchar', bloque: b, valor: {} })
  }
  async function guardarNota() {
    const txt = (nota ?? '').trim()
    setNota(null)
    if (!txt) return
    const bid = m?.actual() ?? null
    const b = v.bloques.find((x) => x.id === bid) ?? null
    await db.notas.add({ ventana: v.id, bloque: bid, texto: txt, ts: Date.now() })
    await registrar({ accion: 'nota', bloque: b, valor: { caracteres: txt.length } })
    dar('💬 Nota guardada')
  }
  async function autoeval(x: string) { setAuto(x); await registrar({ accion: 'autoeval', valor: { nivel: x } }) }

  return (
    <div className="ventana" onTouchStart={inicio} onTouchEnd={fin}>
      <header className="v-cab">
        <button className="boton" aria-label="Ventana anterior" onClick={() => mover(-1, 'indice')}>←</button>
        <button className="v-fase tenue" onClick={() => { motivo.current = 'indice'; abrirIndice() }}>☰ {v.fase ?? ''} · {numero}</button>
        <button className="boton" aria-label="Ventana siguiente" onClick={() => mover(1, 'indice')}>→</button>
        <button className="engrane" aria-label="Menú" onClick={abrirMenu}>⋯</button>
      </header>
      <div className="v-scroll" ref={scrollRef}>
        {avisoFijo && <p className="adelantada">{avisoFijo}</p>}
        {energia === '?' && !ocultaEnergia && (
          <div className="energia">
            <span>¿Cómo vienes de energía?</span>
            <div className="fila">
              {(['bajo', 'medio', 'alto'] as const).map((e) => <button key={e} onClick={() => fijarEnergia(e)}>🔋 {e}</button>)}
              <button className="tenue" onClick={() => setOcultaEnergia(true)}>Ahora no</button>
            </div>
          </div>
        )}
        <h1 className="v-titulo">{v.titulo}</h1>
        {ctx && (
          <CtxV.Provider value={ctx}>
            {v.bloques.map((b) => <BloqueView key={b.id} b={b} />)}
          </CtxV.Provider>
        )}
        <div className="pie">
          {v.sigue && <p className="sigue"><strong>Sigue:</strong> {v.sigue}</p>}
          <p className="tenue">¿Cómo se sintió?</p>
          <div className="fila">
            {(['Fácil', 'Justo', 'Difícil'] as const).map((x) => <button key={x} className={`boton${auto === x ? ' sel' : ''}`} onClick={() => autoeval(x)}>{x}</button>)}
          </div>
          <div className="fila" style={{ marginTop: 14 }}><button className="primario" onClick={() => mover(1, 'boton')}>Siguiente</button></div>
        </div>
      </div>
      <nav className="v-barra">
        <button onClick={meGusta} className={like ? 'on' : ''}>♥ <small>Me gustó</small></button>
        <button onClick={guardar} className={fav ? 'on' : ''}>🔖 <small>Guardar</small></button>
        <button onClick={escuchar}>🔊 <small>Escuchar</small></button>
        <button onClick={() => setNota('')}>💬 <small>Nota</small></button>
        <button onClick={dormir}>😴 <small>Me aburre</small></button>
      </nav>
      {aviso && <div className="aviso-v">{aviso}</div>}
      {nota != null && (
        <div className="menu" onClick={() => setNota(null)}>
          <div className="hoja" onClick={(e) => e.stopPropagation()}>
            <textarea autoFocus rows={4} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Una duda o nota sobre lo que ves…" />
            <div className="fila"><button className="primario" onClick={guardarNota}>Guardar</button><button className="boton" onClick={() => setNota(null)}>Cancelar</button></div>
          </div>
        </div>
      )}
      {lab && <LabHost b={lab} cerrar={() => { setLab(null); respondio() }} />}
    </div>
  )
}
