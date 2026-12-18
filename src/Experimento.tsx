// Feed del experimento (v4.1 §3): repasos → ventana del día → «Listo por hoy».
import { useCallback, useEffect, useRef, useState } from 'react'
import { db, type ExperimentoRow, type VentanaRow } from './db'
import { adelantarFase, cargarExperimento, fijarDia1, siguienteTarea, type Tarea } from './expmotor'
import { Repaso } from './Repaso'
import { diaExp, iniciarRegistro, registrar } from './registro'
import { VentanaView } from './VentanaView'

export function Experimento({ abrirMenu, otroContenido }: { abrirMenu: () => void; otroContenido: () => void }) {
  const [exp, setExp] = useState<ExperimentoRow | null>(null)
  const [tarea, setTarea] = useState<Tarea | null>(null)
  const [forzada, setForzada] = useState<VentanaRow | null>(null)
  const [clave, setClave] = useState(0)
  const historial = useRef<string[]>([])
  const actual = useRef<string | null>(null)

  const refrescar = useCallback(async () => {
    let e = await cargarExperimento()
    if (!e) { setExp(null); setTarea({ tipo: 'vacio' }); return }
    const t = await siguienteTarea(e)
    if (t.tipo === 'ventana') e = await fijarDia1(e) // el día 1 es el de la primera ventana mostrada
    setExp(e); setTarea(t); setForzada(null); setClave((c) => c + 1)
  }, [])

  useEffect(() => {
    const quitar = iniciarRegistro()
    void refrescar()
    // Al volver a la app (p. ej. al día siguiente) se recalcula lo que toca.
    const vis = () => { if (document.visibilityState === 'visible') setTarea((t) => { if (t && (t.tipo === 'listo' || t.tipo === 'vacio')) void refrescar(); return t }) }
    document.addEventListener('visibilitychange', vis)
    return () => { quitar(); document.removeEventListener('visibilitychange', vis) }
  }, [refrescar])

  const siguiente = useCallback(() => { if (actual.current) historial.current.push(actual.current); void refrescar() }, [refrescar])
  async function anterior() {
    const id = historial.current.pop()
    if (!id) return
    const f = await db.ventanas.get(id)
    if (!f) return
    await registrar({ accion: 'volver', ventana: f.data, experimento: f.experimento, valor: { a: id, desde: actual.current } })
    setForzada(f); setClave((c) => c + 1)
  }

  if (!tarea || !exp) return <div className="fin" />
  const fila = forzada ?? (tarea.tipo === 'ventana' ? tarea.fila : null)
  if (fila) {
    actual.current = fila.id
    return <VentanaView key={`${fila.id}-${clave}`} fila={fila} onSiguiente={siguiente} onAnterior={historial.current.length ? anterior : undefined} abrirMenu={abrirMenu} />
  }
  if (tarea.tipo === 'repaso') {
    return <Repaso key={`${tarea.item.id}-${clave}`} item={tarea.item} ventana={tarea.venta} exp={exp.id} alTerminar={() => void refrescar()} />
  }
  // «Listo por hoy»
  const dia = diaExp(exp) ?? 1
  const sig = tarea.tipo === 'listo' ? tarea.siguiente : null
  const pend = tarea.tipo === 'listo' ? tarea.pendientes : []
  return (
    <div className="fin listo">
      <button className="engrane" aria-label="Menú" onClick={abrirMenu}>⋯</button>
      <h2>Listo por hoy</h2>
      <p className="tenue">{exp.titulo} · día {dia}</p>
      {sig && <p>{sig.dia === dia + 1 ? 'Mañana' : `Día ${sig.dia}`}: <strong>{sig.fase.titulo}</strong></p>}
      {pend.length > 0 && <div className="tenue">{pend.map((p) => <p key={p.id}>Llega pronto · {p.titulo} (día {p.dia})</p>)}</div>}
      {!sig && !pend.length && <p className="tenue">No hay nada más disponible por ahora.</p>}
      <div className="fila" style={{ marginTop: 18 }}>
        {sig && <button className="primario" onClick={async () => { setExp(await adelantarFase(exp, sig.fase)); await refrescar() }}>Abrir ya</button>}
        <button className="boton" onClick={otroContenido}>Seguir con otro contenido</button>
      </div>
    </div>
  )
}
