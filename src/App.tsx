import { useEffect, useRef, useState } from 'react'
import { Ajustes } from './Ajustes'
import { db, pedirPersistencia } from './db'
import { Experimento } from './Experimento'
import { Feed } from './Feed'
import { MiPatron } from './MiPatron'
import { Reporte } from './Reporte'
import * as motor from './motor'
import type { Vista } from './motor'

type Pantalla = 'feed' | 'menu' | 'patron' | 'ajustes' | 'reporte'

export default function App() {
  const [vista, setVista] = useState<Vista | null>(null)
  const [pantalla, setPantalla] = useState<Pantalla>('feed')
  const [error, setError] = useState<string | null>(null)
  // Si hay un experimento importado, el inicio es el experimento; «otro contenido» son las cartas de siempre.
  const [modo, setModo] = useState<'exp' | 'cartas' | null>(null)
  const [hayExp, setHayExp] = useState(false)
  const [expClave, setExpClave] = useState(0) // cambia tras importar o reparar: el experimento se vuelve a montar
  const modoRef = useRef<'exp' | 'cartas' | null>(null)
  modoRef.current = modo

  useEffect(() => {
    motor.iniciar().then(async (v) => {
      setVista(v)
      const hay = (await db.experimentos.count()) > 0
      setHayExp(hay)
      if (hay) { await motor.cambioVisibilidad(false); setModo('exp') } else setModo('cartas')
    }).catch((e) => setError(String(e)))
    pedirPersistencia()
    // El tiempo en la carta solo cuenta con la app visible (SPEC §7).
    const vis = () => { if (modoRef.current === 'cartas') void motor.cambioVisibilidad(document.visibilityState === 'visible').then((v) => v && setVista(v)) }
    const ocultar = () => motor.cambioVisibilidad(false)
    document.addEventListener('visibilitychange', vis)
    window.addEventListener('pagehide', ocultar)
    return () => { document.removeEventListener('visibilitychange', vis); window.removeEventListener('pagehide', ocultar) }
  }, [])

  // Fuera del feed (menú, Mi patrón, Ajustes) el tiempo en la carta se pausa.
  async function ir(p: Pantalla) {
    if (pantalla === 'feed' && p !== 'feed' && modo === 'cartas') await motor.cambioVisibilidad(false)
    if (p === 'feed' && pantalla !== 'feed') {
      setPantalla('feed')
      if (modo === 'cartas') {
        const v = await motor.cambioVisibilidad(true)
        setVista(v ?? (await motor.recargar()))
      }
      return
    }
    setPantalla(p)
  }
  // Cambia entre el experimento y las cartas de siempre (el tiempo de cada uno corre solo mientras se ve).
  async function cambiarModo(m: 'exp' | 'cartas') {
    if (m === 'cartas') { setModo('cartas'); setPantalla('feed'); const v = await motor.cambioVisibilidad(true); setVista(v ?? (await motor.recargar())) }
    else { await motor.cambioVisibilidad(false); setModo('exp'); setPantalla('feed') }
  }

  if (error) return <div className="fin"><h2>Algo falló</h2><p className="tenue">{error}</p></div>
  if (!vista || !modo) return <div className="fin" />
  return (
    <>
      {/* El experimento queda montado debajo de menú, Mi patrón, Ajustes y reporte: abrirlos no reinicia nada (solo pausa la medición). */}
      {modo === 'exp' && <Experimento key={expClave} oculto={pantalla !== 'feed'} abrirMenu={() => ir('menu')} otroContenido={() => cambiarModo('cartas')} />}
      {modo === 'cartas' && <Feed vista={vista} setVista={setVista} abrirAjustes={() => ir('ajustes')} abrirMenu={() => ir('menu')} />}
      {pantalla === 'menu' && (
        <div className="menu" onClick={() => ir('feed')}>
          <div className="hoja" onClick={(e) => e.stopPropagation()}>
            {hayExp && modo === 'cartas' && <button onClick={() => cambiarModo('exp')}>Volver al experimento</button>}
            {hayExp && modo === 'exp' && <button onClick={() => cambiarModo('cartas')}>Otro contenido (cartas)</button>}
            <button onClick={() => ir('reporte')}>Reporte de hoy</button>
            <button onClick={() => ir('patron')}>Mi patrón</button>
            <button onClick={() => ir('ajustes')}>Ajustes</button>
            <button className="tenue" onClick={() => ir('feed')}>Volver al feed</button>
          </div>
        </div>
      )}
      {pantalla === 'patron' && <MiPatron cerrar={() => ir('feed')} />}
      {pantalla === 'reporte' && <Reporte cerrar={() => ir('feed')} />}
      {pantalla === 'ajustes' && <Ajustes cerrar={() => ir('feed')} alImportar={async () => {
        setVista(await motor.recargar())
        setExpClave((k) => k + 1)
        const hay = (await db.experimentos.count()) > 0
        if (hay && !hayExp) { setHayExp(true); await motor.cambioVisibilidad(false); setModo('exp') } else setHayExp(hay)
      }} />}
    </>
  )
}
