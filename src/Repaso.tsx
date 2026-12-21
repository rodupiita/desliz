// Repaso FSRS de un ítem (v4 §2 capa 3). Muestra la pregunta, pide confianza y califica.
import { useMemo, useRef, useState } from 'react'
import type { Confianza, ItemRow, VentanaRow } from './db'
import { calificarRepaso, type Calif } from './expmotor'
import { Markdown } from './Markdown'
import { registrar } from './registro'

const esNoSe = (it: ItemRow, i: number) => it.data.clases?.[i] === 'no_se' || /^no lo s[eé]\b/i.test(it.data.opciones?.[i] ?? '')
function barajar<T>(a: T[]): T[] { const x = [...a]; for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]] } return x }

export function Repaso({ item, ventana, exp, alTerminar, abrirMenu }: { item: ItemRow; ventana: VentanaRow | undefined; exp: string; alTerminar: () => void; abrirMenu: () => void }) {
  const d = item.data
  const abierta = d.tipo === 'abierta' || !d.opciones?.length
  const t0 = useRef(Date.now())
  const orden = useMemo(() => {
    const idx = (d.opciones ?? []).map((_, i) => i)
    return [...barajar(idx.filter((i) => !esNoSe(item, i))), ...idx.filter((i) => esNoSe(item, i))]
  }, [item]) // eslint-disable-line react-hooks/exhaustive-deps
  const [el, setEl] = useState<number | null>(null)
  const [conf, setConf] = useState<Confianza | 'omitida' | null>(null)
  const [verResp, setVerResp] = useState(false)
  const [hecho, setHecho] = useState(false)
  const ms = useRef(0)

  async function terminar(calif: Calif, confianza: Confianza | null, elegida: number | null) {
    setHecho(true)
    const ok = calif === 'bien'
    const clase = elegida != null && !ok ? (d.clases?.[elegida] ?? null) : null
    const nuevo = await calificarRepaso(item, calif, { confianza, ms: ms.current, clase_error: clase })
    await registrar({
      accion: 'recall', ventana: ventana?.data ?? null, experimento: exp, fase: ventana?.fase ?? null, confianza, clase_error: clase, ms_respuesta: ms.current,
      valor: { item: item.data.id, concepto: item.concepto, nivel: item.nivel, ok, calif, elegida, orden_mostrado: abierta ? null : orden, n_repaso: nuevo.historial.length, horas_desde_programado: item.programado_ts ? Math.round((Date.now() - item.programado_ts) / 360000) / 10 : null },
    })
  }
  function elegir(i: number) {
    if (el != null) return
    ms.current = Date.now() - t0.current; setEl(i)
    if (esNoSe(item, i)) { setConf('omitida'); void terminar('mal', null, i) } // «No lo sé» no pide confianza
  }
  async function marcar(c: Confianza | 'omitida') { setConf(c); await terminar(el === d.correcta ? 'bien' : 'mal', c === 'omitida' ? null : c, el) }
  const reveladaOpc = el != null && conf != null

  return (
    <div className="ventana repaso">
      <header className="v-cab"><span /><span className="tenue v-fase">Repaso</span><button className="engrane" aria-label="Menú" onClick={abrirMenu}>⋯</button></header>
      <div className="v-scroll">
        <p className="tenue">Repaso · {item.concepto}</p>
        <section className="bloque">
          <Markdown texto={d.pregunta} />
          {!abierta ? (
            <div className="opciones">
              {orden.map((i) => {
                const cls = ['opcion']
                if (el === i) cls.push('elegida')
                if (reveladaOpc && i === d.correcta) cls.push('ok')
                if (reveladaOpc && el === i && i !== d.correcta) cls.push('mal')
                return <button key={i} className={cls.join(' ')} disabled={el != null} onClick={() => elegir(i)}>{d.opciones![i]}</button>
              })}
            </div>
          ) : (
            !verResp && <button className="primario" onClick={() => { ms.current = Date.now() - t0.current; setVerResp(true) }}>Ver respuesta</button>
          )}
          {!abierta && el != null && conf == null && (
            <div className="confianza"><span className="tenue">¿Qué tan seguro?</span>
              <div className="fila"><button onClick={() => marcar('adivine')}>Adiviné</button><button onClick={() => marcar('creo')}>Creo</button><button onClick={() => marcar('seguro')}>Seguro</button><button className="tenue" onClick={() => marcar('omitida')}>Omitir</button></div>
            </div>
          )}
          {abierta && verResp && (
            <>
              <div className="explica"><strong>Respuesta.</strong> <Markdown texto={d.respuesta ?? ''} /></div>
              {!hecho && <div className="fila"><button onClick={() => terminar('bien', null, null)}>✓ Bien</button><button onClick={() => terminar('casi', null, null)}>Casi</button><button onClick={() => terminar('mal', null, null)}>✗ No</button></div>}
            </>
          )}
          {reveladaOpc && d.explica && <div className="explica"><Markdown texto={d.explica} /></div>}
          {hecho && <div className="fila" style={{ marginTop: 14 }}><button className="primario" onClick={alTerminar}>Seguir</button></div>}
        </section>
      </div>
    </div>
  )
}
