// Anfitrión de laboratorios (v4.1 §6): el HTML del lab corre en un iframe aislado
// (sandbox="allow-scripts", SIN allow-same-origin) y solo habla con la app por postMessage.
import { useEffect, useRef, useState } from 'react'
import { db } from './db'
import { registrar } from './registro'
import type { Bloque } from './ventana'

export function LabHost({ b, cerrar }: { b: Bloque; cerrar: () => void }) {
  const d = (b.d ?? {}) as { src: string; escenario?: string; reloj?: number; pistas?: boolean }
  const [url, setUrl] = useState<string | null>(null)
  const [falta, setFalta] = useState(false)
  const frame = useRef<HTMLIFrameElement>(null)
  const hubo = useRef({ fin: false, cumplio: false, intentos: 0 })
  const cfg = { escenario: d.escenario ?? '', reloj: d.reloj ?? 0, pistas: d.pistas !== false }

  useEffect(() => {
    let u: string | null = null
    let vivo = true
    db.assets.get(d.src).then((a) => {
      if (!vivo) return
      if (!a) { setFalta(true); return }
      u = URL.createObjectURL(new Blob([a.blob], { type: 'text/html' }))
      setUrl(`${u}#escenario=${encodeURIComponent(cfg.escenario)}&reloj=${cfg.reloj}&pistas=${cfg.pistas ? 1 : 0}`)
    })
    return () => { vivo = false; if (u) URL.revokeObjectURL(u) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d.src])

  useEffect(() => {
    const h = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow) return // solo el iframe que abrimos
      const m = e.data as Record<string, unknown> | null
      if (!m || typeof m !== 'object' || m.fuente !== 'desliz-lab') return
      if (m.tipo === 'fin') hubo.current.fin = true
      if (m.tipo === 'intento') { hubo.current.intentos++; if (m.cumple_todo) hubo.current.cumplio = true }
      void registrar({ accion: 'lab', bloque: b, valor: m })
    }
    window.addEventListener('message', h)
    return () => window.removeEventListener('message', h)
  }, [b])

  function alCargar() {
    // Además del hash, la config viaja por postMessage (el iframe tiene origen opaco: destino '*').
    frame.current?.contentWindow?.postMessage({ fuente: 'desliz-app', tipo: 'config', ...cfg }, '*')
  }
  async function salir() {
    // Si el lab no alcanzó a mandar su `fin` (quitar el iframe a veces no dispara `pagehide`), lo registra el anfitrión.
    if (!hubo.current.fin) {
      hubo.current.fin = true
      await registrar({ accion: 'lab', bloque: b, valor: { fuente: 'desliz-app', tipo: 'fin', motivo: hubo.current.cumplio ? 'cumplio' : 'salio', intentos: hubo.current.intentos, origen: 'anfitrion' } })
    }
    cerrar()
  }
  return (
    <div className="lab-capa">
      <div className="lab-barra"><span className="tenue">Laboratorio{cfg.escenario ? ` · ${cfg.escenario}` : ''}</span><button className="boton" onClick={salir}>Cerrar</button></div>
      {falta && <p className="tenue" style={{ padding: 20 }}>Falta el archivo del laboratorio ({d.src}). Reimporta el lote.</p>}
      {url && <iframe ref={frame} title="Laboratorio" sandbox="allow-scripts" src={url} onLoad={alCargar} />}
    </div>
  )
}
