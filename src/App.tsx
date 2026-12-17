import { useEffect, useState } from 'react'
import { Ajustes } from './Ajustes'
import { pedirPersistencia } from './db'
import { Feed } from './Feed'
import * as motor from './motor'
import type { Vista } from './motor'

export default function App() {
  const [vista, setVista] = useState<Vista | null>(null)
  const [ajustes, setAjustes] = useState(false)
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

  async function abrirAjustes() { await motor.cambioVisibilidad(false); setAjustes(true) }
  async function cerrarAjustes() { setAjustes(false); const v = await motor.cambioVisibilidad(true); setVista(v ?? (await motor.recargar())) }

  if (error) return <div className="fin"><h2>Algo falló</h2><p className="tenue">{error}</p></div>
  if (!vista) return <div className="fin" />
  return (
    <>
      <Feed vista={vista} setVista={setVista} abrirAjustes={abrirAjustes} />
      {ajustes && <Ajustes cerrar={cerrarAjustes} alImportar={async () => setVista(await motor.recargar())} />}
    </>
  )
}
