import { useEffect, useState } from 'react'
import { Ajustes } from './Ajustes'
import { pedirPersistencia } from './db'
import { Feed } from './Feed'
import { MiPatron } from './MiPatron'
import * as motor from './motor'
import type { Vista } from './motor'

type Pantalla = 'feed' | 'menu' | 'patron' | 'ajustes'

export default function App() {
  const [vista, setVista] = useState<Vista | null>(null)
  const [pantalla, setPantalla] = useState<Pantalla>('feed')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    motor.iniciar().then(setVista).catch((e) => setError(String(e)))
    pedirPersistencia()
    // El tiempo en la carta solo cuenta con la app visible (SPEC §7).
    const vis = () => motor.cambioVisibilidad(document.visibilityState === 'visible').then((v) => v && setVista(v))
    const ocultar = () => motor.cambioVisibilidad(false)
    document.addEventListener('visibilitychange', vis)
    window.addEventListener('pagehide', ocultar)
    return () => { document.removeEventListener('visibilitychange', vis); window.removeEventListener('pagehide', ocultar) }
  }, [])

  // Fuera del feed (menú, Mi patrón, Ajustes) el tiempo en la carta se pausa.
  async function ir(p: Pantalla) {
    if (pantalla === 'feed' && p !== 'feed') await motor.cambioVisibilidad(false)
    if (p === 'feed' && pantalla !== 'feed') {
      setPantalla('feed')
      const v = await motor.cambioVisibilidad(true)
      setVista(v ?? (await motor.recargar()))
      return
    }
    setPantalla(p)
  }

  if (error) return <div className="fin"><h2>Algo falló</h2><p className="tenue">{error}</p></div>
  if (!vista) return <div className="fin" />
  return (
    <>
      <Feed vista={vista} setVista={setVista} abrirAjustes={() => ir('ajustes')} abrirMenu={() => ir('menu')} />
      {pantalla === 'menu' && (
        <div className="menu" onClick={() => ir('feed')}>
          <div className="hoja" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => ir('patron')}>Mi patrón</button>
            <button onClick={() => ir('ajustes')}>Ajustes</button>
            <button className="tenue" onClick={() => ir('feed')}>Volver al feed</button>
          </div>
        </div>
      )}
      {pantalla === 'patron' && <MiPatron cerrar={() => ir('feed')} />}
      {pantalla === 'ajustes' && <Ajustes cerrar={() => ir('feed')} alImportar={async () => setVista(await motor.recargar())} />}
    </>
  )
}
