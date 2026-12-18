// Una ventana a pantalla completa: bloques en columna, medición por bloque, barra de acciones y pie.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BloqueView, CtxV, textoDeBloque } from './Bloques'
import { db, type Energia, type VentanaRow } from './db'
import { abrirVentana, cerrarVentana, dormirVentana, marcarTerminada, type Motivo } from './expmotor'
import { LabHost } from './LabHost'
import { Medidor } from './medidor'
import { entrarVentana, fijarEnergia, registrar, salirVentana, sesionActual, suscribirSesion } from './registro'
import { callar, hablar, hablando } from './voz'
import type { Bloque } from './ventana'

interface Props {
  fila: VentanaRow
  onSiguiente: () => void
  onAnterior?: () => void
  abrirMenu: () => void
}

export function VentanaView({ fila, onSiguiente, onAnterior, abrirMenu }: Props) {
  const v = fila.data
  const [m, setM] = useState<Medidor | null>(null)
  const respondidos = useRef(new Set<string>())
  const cerrada = useRef(false)
  const pieRef = useRef<HTMLDivElement>(null)
  const llegoPie = useRef(false)
  const [lab, setLab] = useState<Bloque | null>(null)
  const [energia, setEnergia] = useState<Energia>(sesionActual()?.energia ?? '?')
  const [ocultaEnergia, setOcultaEnergia] = useState(false)
  const [nota, setNota] = useState<string | null>(null)
  const [aviso, setAviso] = useState('')
  const [like, setLike] = useState(false)
  const [fav, setFav] = useState(false)
  const [auto, setAuto] = useState<string | null>(null)

  useEffect(() => suscribirSesion(() => setEnergia(sesionActual()?.energia ?? '?')), [])

  // Abrir: medidor + contexto + avance. Cerrar (desmontar): lo escribe todo.
  useEffect(() => {
    let med: Medidor | null = null
    let vivo = true
    cerrada.current = false; llegoPie.current = false
    respondidos.current = new Set()
    ;(async () => {
      await entrarVentana(v, fila.experimento)
      await abrirVentana(v)
      if (!vivo) return
      med = new Medidor(v)
      setM(med)
    })()
    return () => {
      vivo = false
      if (med && !cerrada.current) { cerrada.current = true; void cerrarVentana(v, med, respondidos.current, llegoPie.current ? 'terminada' : 'salida') }
      salirVentana()
      callar()
    }
  }, [fila.id, fila.importada_en]) // eslint-disable-line react-hooks/exhaustive-deps

  // Pie ≥ 50 % visible = ventana terminada.
  useEffect(() => {
    if (!m || !pieRef.current) return
    const io = new IntersectionObserver((es) => {
      if (es.some((e) => e.isIntersecting) && !llegoPie.current) { llegoPie.current = true; void marcarTerminada(v, m.pctVisto()) }
    }, { threshold: 0.5 })
    io.observe(pieRef.current)
    return () => io.disconnect()
  }, [m, v])

  const ctx = useMemo(() => (m ? { v, m, respondidos: respondidos.current, abrirLab: setLab } : null), [m, v])

  const cerrar = useCallback(async (motivo: Motivo) => {
    if (!m || cerrada.current) return
    cerrada.current = true
    await cerrarVentana(v, m, respondidos.current, motivo)
  }, [m, v])

  async function siguiente() { await cerrar(llegoPie.current ? 'terminada' : 'salida'); onSiguiente() }
  async function anterior() { await cerrar(llegoPie.current ? 'terminada' : 'salida'); onAnterior?.() }
  async function dormir() {
    if (!m) return
    await registrar({ accion: 'aburre', valor: { pct_visto: Math.round(m.pctVisto() * 100) / 100, bloque_actual: m.actual() } })
    await cerrar('dormida')
    await dormirVentana(v)
    onSiguiente()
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
    <div className="ventana">
      <header className="v-cab">
        {onAnterior ? <button className="boton" onClick={anterior}>← Anterior</button> : <span />}
        <span className="tenue v-fase">{v.fase ?? ''} · {v.curso}</span>
        <button className="engrane" aria-label="Menú" onClick={abrirMenu}>⋯</button>
      </header>
      <div className="v-scroll">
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
        <div className="pie" ref={pieRef}>
          {v.sigue && <p className="sigue"><strong>Sigue:</strong> {v.sigue}</p>}
          <p className="tenue">¿Cómo se sintió?</p>
          <div className="fila">
            {(['Fácil', 'Justo', 'Difícil'] as const).map((x) => <button key={x} className={`boton${auto === x ? ' sel' : ''}`} onClick={() => autoeval(x)}>{x}</button>)}
          </div>
          <div className="fila" style={{ marginTop: 14 }}><button className="primario" onClick={siguiente}>Siguiente</button></div>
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
      {lab && <LabHost b={lab} cerrar={() => setLab(null)} />}
    </div>
  )
}
