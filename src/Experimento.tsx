// Experimento con navegación libre: Rod va adelante y atrás, salta, vuelve. La app solo recuerda dónde se quedó.
// Los repasos FSRS se ofrecen al abrir la app o al pasar de una ventana a otra, nunca a media ventana.
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ExperimentoRow, VentanaRow } from './db'
import type { DerivadoVentana } from './estado'
import {
  adelantarFase, aplicarReanudacion, cargarExperimento, derivarTodas, esFutura, faseDe, faseDisponible, fijarDia1,
  leerPosicion, ordenVentanas, repasoPendiente, ventanaInicial, type Motivo, type Posicion,
} from './expmotor'
import { Repaso } from './Repaso'
import { diaExp, iniciarRegistro, registrar } from './registro'
import { VentanaView } from './VentanaView'

type Pantalla =
  | { tipo: 'cargando' }
  | { tipo: 'vacio' }
  | { tipo: 'ventana'; idx: number }
  | { tipo: 'repaso'; r: NonNullable<Awaited<ReturnType<typeof repasoPendiente>>>; luego: number | null }
  | { tipo: 'listo'; idx: number | null } // fin de lo de hoy; idx = la siguiente (de un día futuro), si hay

const ETIQUETA: Record<DerivadoVentana['estado'], string> = { no_vista: 'sin ver', hojeada: 'hojeada', estudiada: 'estudiada', terminada: 'terminada' }

export function Experimento({ abrirMenu, otroContenido, oculto }: { abrirMenu: () => void; otroContenido: () => void; oculto: boolean }) {
  const [exp, setExp] = useState<ExperimentoRow | null>(null)
  const [orden, setOrden] = useState<VentanaRow[]>([])
  const [pant, setPant] = useState<Pantalla>({ tipo: 'cargando' })
  const [indice, setIndice] = useState<Map<string, DerivadoVentana> | null>(null)
  const [pos, setPos] = useState<Posicion | null>(null)
  const expRef = useRef<ExperimentoRow | null>(null)
  expRef.current = exp
  const ordenRef = useRef<VentanaRow[]>([])

  /** Muestra la ventana idx; antes ofrece un repaso vencido si toca (entre ventanas). */
  const mostrar = useCallback(async (idx: number, conRepaso: boolean) => {
    if (conRepaso) {
      const r = await repasoPendiente()
      if (r) { setPant({ tipo: 'repaso', r, luego: idx }); return }
    }
    let e = expRef.current!
    const fila = ordenRef.current[idx]
    // El día 1 es el de la primera ventana mostrada; una reanudación pendiente recorre todo el calendario a hoy.
    e = await fijarDia1(e)
    e = await aplicarReanudacion(e)
    const fa = faseDe(e, fila.id)
    if (fa && !faseDisponible(e, fa)) e = await adelantarFase(e, fa) // entrar a una ventana de un día futuro = «adelantada»
    setExp(e)
    setPant({ tipo: 'ventana', idx })
  }, [])

  const arrancar = useCallback(async () => {
    const e = await cargarExperimento()
    if (!e) { setExp(null); setPant({ tipo: 'vacio' }); return }
    const o = await ordenVentanas(e)
    setExp(e); expRef.current = e; setOrden(o); ordenRef.current = o
    const p = await leerPosicion()
    setPos(p)
    let idx = p ? o.findIndex((r) => r.id === p.ventana) : -1
    if (idx < 0) {
      const ini = await ventanaInicial(e, o, await derivarTodas(o))
      idx = ini ? o.indexOf(ini) : -1
    }
    // Al abrir la app: primero los repasos vencidos (si hay), luego donde se quedó.
    const r = await repasoPendiente()
    if (r) { setPant({ tipo: 'repaso', r, luego: idx >= 0 ? idx : null }); return }
    if (idx < 0) { setPant({ tipo: 'listo', idx: o.findIndex((x) => esFutura(e, x.id) && !faseDisponible(e, faseDe(e, x.id)!)) }); return }
    await mostrar(idx, false)
  }, [mostrar])

  useEffect(() => {
    const quitar = iniciarRegistro()
    void arrancar()
    return quitar
  }, [arrancar])

  /** Ir a la ventana vecina. Pasar de lo de hoy a un día futuro muestra «Listo por hoy» (con «Abrir ya»). */
  const ir = useCallback((desde: number, delta: 1 | -1, motivo: Motivo) => {
    const e = expRef.current!
    const a = desde + delta
    setPos(null)
    if (a < 0) return
    if (a >= orden.length) { setPant({ tipo: 'listo', idx: null }); return }
    const fa = faseDe(e, orden[a].id)
    const actualFutura = esFutura(e, orden[desde].id)
    if (delta === 1 && fa && !faseDisponible(e, fa) && !actualFutura && motivo !== 'indice') { setPant({ tipo: 'listo', idx: a }); return }
    void registrar({ accion: 'navegar', ventana: null, experimento: e.id, fase: null, valor: { desde: orden[desde].id, a: orden[a].id, motivo } })
    void mostrar(a, true)
  }, [orden, mostrar])

  async function abrirIndice() { setIndice(await derivarTodas(orden)) }
  function irIndice(a: number) {
    const e = expRef.current!
    const desde = pant.tipo === 'ventana' ? orden[pant.idx].id : null
    setPos(null)
    void registrar({ accion: 'navegar', ventana: null, experimento: e.id, fase: null, valor: { desde, a: orden[a].id, motivo: 'indice' } })
    // El índice se cierra cuando la nueva ventana ya está puesta (si no, la anterior contaría unos ms «visible» detrás).
    void mostrar(a, pant.tipo === 'ventana' && pant.idx !== a).then(() => setIndice(null))
  }

  if (pant.tipo === 'cargando') return <div className="fin" />
  if (pant.tipo === 'vacio' || !exp) return <div className="fin"><button className="engrane" aria-label="Menú" onClick={abrirMenu}>⋯</button><p className="tenue">No hay experimento cargado.</p></div>
  const dia = diaExp(exp) ?? 1

  const capaIndice = indice && (
    <div className="ajustes indice">
      <header><h1>Ventanas</h1><button className="cerrar" onClick={() => setIndice(null)} aria-label="Cerrar">✕</button></header>
      <p className="tenue">{exp.titulo} · hoy es el día {dia}. Puedes abrir cualquiera; las de días futuros quedan marcadas como «adelantadas».</p>
      {[...exp.fases].sort((a, b) => a.dia - b.dia).map((fa) => {
        const vs = orden.map((r, i) => ({ r, i })).filter(({ r }) => fa.ventanas.includes(r.id))
        if (!vs.length) return null
        const fut = fa.dia > dia
        return (
          <section key={fa.id}>
            <h2>{fa.id} · {fa.titulo} <small className="tenue">día {fa.dia}{fut ? (fa.id in exp.adelantadas ? ' · adelantada' : ' · futura') : ''}</small></h2>
            {vs.map(({ r, i }) => {
              const d = indice.get(r.id)
              const es = d?.estado ?? 'no_vista'
              const aqui = pant.tipo === 'ventana' && pant.idx === i
              return (
                <button key={r.id} className={`indice-fila${aqui ? ' aqui' : ''}`} onClick={() => irIndice(i)}>
                  <span>{r.data.titulo}</span>
                  <span className={`chip e-${es}`}>{ETIQUETA[es]}{d && d.actividades ? ` · ${d.respondidas}/${d.actividades}` : ''}</span>
                </button>
              )
            })}
          </section>
        )
      })}
    </div>
  )

  if (pant.tipo === 'ventana') {
    const fila = orden[pant.idx]
    const fa = faseDe(exp, fila.id)
    const fut = esFutura(exp, fila.id)
    return (
      <>
        <VentanaView key={fila.id} fila={fila} exp={exp.id} oculto={oculto || !!indice}
          aviso={fut && fa ? `Adelantada: es del día ${fa.dia}.` : null}
          posicion={pos && pos.ventana === fila.id ? pos : null}
          ir={(d, m) => ir(pant.idx, d, m)} abrirIndice={abrirIndice} abrirMenu={abrirMenu} numero={`${pant.idx + 1} de ${orden.length}`} />
        {capaIndice}
      </>
    )
  }
  if (pant.tipo === 'repaso') {
    const { r, luego } = pant
    const seguir = async () => {
      const otro = await repasoPendiente()
      if (otro) { setPant({ tipo: 'repaso', r: otro, luego }); return }
      if (luego != null) void mostrar(luego, false); else setPant({ tipo: 'listo', idx: null })
    }
    return <Repaso key={r.item.id} item={r.item} ventana={r.ventana} exp={exp.id} alTerminar={() => void seguir()} abrirMenu={abrirMenu} />
  }
  // «Listo por hoy»: lo de hoy se acabó (o Rod llegó al final). Puede abrir ya lo siguiente o ir al índice.
  const sig = pant.idx != null && pant.idx >= 0 ? orden[pant.idx] : null
  const faSig = sig ? faseDe(exp, sig.id) : null
  return (
    <div className="fin listo">
      <button className="engrane" aria-label="Menú" onClick={abrirMenu}>⋯</button>
      <h2>Listo por hoy</h2>
      <p className="tenue">{exp.titulo} · día {dia}</p>
      {faSig && <p>{faSig.dia === dia + 1 ? 'Mañana' : `Día ${faSig.dia}`}: <strong>{faSig.titulo}</strong></p>}
      {!faSig && <p className="tenue">No hay más ventanas disponibles por ahora.</p>}
      <div className="fila" style={{ marginTop: 18 }}>
        {sig && <button className="primario" onClick={() => void mostrar(pant.idx!, false)}>Abrir ya</button>}
        <button className="boton" onClick={abrirIndice}>Ver todas</button>
        <button className="boton" onClick={otroContenido}>Seguir con otro contenido</button>
      </div>
      {capaIndice}
    </div>
  )
}
