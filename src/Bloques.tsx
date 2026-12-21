// Render de los 10 tipos de bloque (v4.1 §2) y de sus flujos. Cada interacción se registra con `registrar`.
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { db, type Confianza, type EventoRow } from './db'
import { Markdown } from './Markdown'
import type { Medidor } from './medidor'
import { actualizarEvento, registrar } from './registro'
import { svgSeguro } from './sanear'
import { callar, hablar, textoPlano } from './voz'
import type { Bloque, Ventana } from './ventana'

export interface CtxVentana {
  v: Ventana
  m: Medidor
  respondidos: Set<string> // preguntas contestadas en esta apertura (el resto, si se vieron y nunca se contestaron, = «ignorada»)
  prev: EventoRow[] // eventos válidos de la ventana al abrirla: con ellos cada bloque se restaura donde Rod lo dejó
  respondio: () => void // tras cada respuesta se recalcula el estado de la ventana (y, si quedó «estudiada», se programa FSRS)
  abrirLab: (b: Bloque) => void
}
export const CtxV = createContext<CtxVentana | null>(null)
const useC = () => useContext(CtxV)!

// ---------- utilidades ----------
interface Opc { concepto?: string; nivel?: string; opciones?: string[]; correcta?: number; clases?: string[]; explica?: string; momento?: string; retro?: unknown; pregunta?: string; enunciado?: string }
const D = (b: Bloque) => (b.d ?? {}) as Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

function barajar<T>(a: T[]): T[] {
  const x = [...a]
  for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]] }
  return x
}
const esNoSe = (d: Opc, i: number) => d.clases?.[i] === 'no_se' || /^no lo s[eé]\b/i.test(d.opciones?.[i] ?? '')
/** Orden en que se muestran las opciones (índices originales): barajadas, salvo «No lo sé», que va siempre al final. */
function ordenOpciones(d: Opc): number[] {
  const idx = (d.opciones ?? []).map((_, i) => i)
  return [...barajar(idx.filter((i) => !esNoSe(d, i))), ...idx.filter((i) => esNoSe(d, i))]
}
/** Eventos previos de este bloque con esas acciones (en orden de tiempo). */
const previos = (c: CtxVentana, b: Bloque, ...acciones: string[]) => c.prev.filter((e) => e.bloque === b.id && acciones.includes(e.accion))
const maxPaso = (evs: EventoRow[]) => evs.reduce((m, e) => Math.max(m, Number((e.valor as { paso?: number } | null)?.paso ?? 0)), 0)
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

// ---------- pregunta con opciones (predicción, ítem, inglés «elegir») ----------
function Pregunta({ b, texto, accion, revela, conConfianza }: { b: Bloque; texto: string; accion: string; revela: boolean; conConfianza: boolean }) {
  const c = useC()
  const d = D(b) as Opc
  // Respuestas anteriores (de cualquier visita): se muestra la última; la que cuenta es la primera.
  const antes = useMemo(() => previos(c, b, accion).filter((e) => typeof e.valor === 'object' && e.valor !== null), []) // eslint-disable-line react-hooks/exhaustive-deps
  const ult = antes[antes.length - 1] as EventoRow | undefined
  const uv = ult?.valor as { elegida?: number; orden_mostrado?: number[]; confianza_omitida?: boolean } | undefined
  const [orden, setOrden] = useState<number[]>(() => (uv?.orden_mostrado?.length === d.opciones?.length ? uv!.orden_mostrado! : ordenOpciones(d)))
  const [el, setEl] = useState<number | null>(uv?.elegida ?? null)
  // Al restaurar, una respuesta sin confianza se toma como «omitida» (no se vuelve a preguntar).
  const [conf, setConf] = useState<Confianza | 'omitida' | null>(ult ? (ult.confianza ?? 'omitida') : null)
  const [repetida, setRepetida] = useState(antes.length > 0)
  const fila = useRef<Promise<number> | null>(null)
  if (!d.opciones?.length) return <Markdown texto={texto} />
  const noSe = el != null && esNoSe(d, el)
  const listo = el != null && (!conConfianza || noSe || conf != null)
  const mostrar = listo && revela

  function elegir(i: number) {
    if (el != null) return
    setEl(i)
    c.respondidos.add(b.id)
    const ok = i === d.correcta
    fila.current = registrar({
      accion, bloque: b, ms_respuesta: Math.round(c.m.msVisibles(b.id)), clase_error: ok ? null : (d.clases?.[i] ?? null), repetida,
      valor: { concepto: d.concepto ?? null, nivel: d.nivel ?? null, elegida: i, correcta: ok, clase: d.clases?.[i] ?? null, orden_mostrado: orden, texto_elegido: d.opciones![i], momento: d.momento ?? null, revela, ...(repetida ? { repetida: true } : {}) },
    })
    // «No lo sé» no pide confianza: queda en null.
    if (!conConfianza || esNoSe(d, i)) void fila.current.then(() => c.respondio())
  }
  async function marcar(x: Confianza | 'omitida') {
    setConf(x)
    if (x !== 'omitida' && fila.current) await actualizarEvento(await fila.current, { confianza: x })
    c.respondio()
  }
  function otraVez() {
    setRepetida(true); setEl(null); setConf(null); setOrden(ordenOpciones(d)); fila.current = null
    void registrar({ accion: 'contestar_de_nuevo', bloque: b, valor: { de: accion } })
  }
  return (
    <div className="pregunta">
      <Markdown texto={texto} />
      <div className="opciones">
        {orden.map((i) => {
          const cls = ['opcion']
          if (el === i) cls.push('elegida')
          if (mostrar && i === d.correcta) cls.push('ok')
          if (mostrar && el === i && i !== d.correcta) cls.push('mal')
          return <button key={i} className={cls.join(' ')} disabled={el != null} onClick={() => elegir(i)}>{d.opciones![i]}</button>
        })}
      </div>
      {el != null && conConfianza && !noSe && conf == null && (
        <div className="confianza">
          <span className="tenue">¿Qué tan seguro?</span>
          <div className="fila">
            <button onClick={() => marcar('adivine')}>Adiviné</button>
            <button onClick={() => marcar('creo')}>Creo</button>
            <button onClick={() => marcar('seguro')}>Seguro</button>
            <button className="tenue" onClick={() => marcar('omitida')}>Omitir</button>
          </div>
        </div>
      )}
      {listo && !revela && <p className="tenue">Respuesta registrada.</p>}
      {mostrar && d.explica && <div className="explica"><Markdown texto={d.explica} /></div>}
      {listo && <p className="tenue chico">{repetida ? 'Cuenta tu primera respuesta. ' : ''}<button className="enlace" onClick={otraVez}>Contestar de nuevo</button></p>}
    </div>
  )
}

const sinRetro = (d: Opc) => d.retro === false || String(d.retro ?? '').toLowerCase() === 'no'

function Prediccion({ b }: { b: Bloque }) {
  const d = D(b) as Opc
  return <Pregunta b={b} texto={d.pregunta ?? ''} accion="prediccion" revela conConfianza />
}
function Item({ b }: { b: Bloque }) {
  const d = D(b) as Opc
  return <Pregunta b={b} texto={d.pregunta ?? ''} accion="item" revela={!sinRetro(d)} conConfianza />
}

// ---------- diagrama con pasos ----------
function Diagrama({ b }: { b: Bloque }) {
  const c = useC()
  const prefijo = `${c.v.id}-${b.id}-`
  const html = useMemo(() => svgSeguro(b.svg ?? '', prefijo), [b.svg, prefijo])
  const ref = useRef<HTMLDivElement>(null)
  const N = b.pasos ?? 0
  const [paso, setPaso] = useState(() => (N ? Math.max(1, Math.min(N, maxPaso(previos(c, b, 'paso_diagrama')))) : 0))
  const ultimo = useRef(0)
  useEffect(() => {
    if (!N || !ref.current) return
    for (let k = 2; k <= N; k++) {
      const g = ref.current.querySelector<SVGElement>(`[id="${prefijo}p${k}"]`)
      if (g) g.style.display = k <= paso ? '' : 'none'
    }
  }, [paso, N, prefijo, html])
  function mas() {
    if (paso >= N) return
    const k = paso + 1
    const ms = Math.round(c.m.msVisibles(b.id))
    void registrar({ accion: 'paso_diagrama', bloque: b, valor: { paso: k, de: N, ms_desde_anterior: ms - ultimo.current }, ms_respuesta: ms - ultimo.current })
    ultimo.current = ms
    setPaso(k)
  }
  return (
    <div>
      <div className="dg" ref={ref} dangerouslySetInnerHTML={{ __html: html }} />
      {N > 0 && (paso < N
        ? <button className="boton" onClick={mas}>Mostrar paso {paso + 1} de {N}</button>
        : <p className="tenue">Paso {N} de {N}</p>)}
    </div>
  )
}

// ---------- audio ----------
function Audio({ b }: { b: Bloque }) {
  const d = D(b)
  const [url, setUrl] = useState<string | null>(null)
  const [cargado, setCargado] = useState(false)
  const [suena, setSuena] = useState(false)
  const [vel, setVel] = useState(1)
  const [prog, setProg] = useState(0)
  const au = useRef<HTMLAudioElement>(null)
  useEffect(() => {
    let u: string | null = null
    let vivo = true
    ;(async () => {
      const a = d.src ? await db.assets.get(d.src as string) : undefined
      if (!vivo) return
      if (a) { u = URL.createObjectURL(a.blob); setUrl(u) }
      setCargado(true)
    })()
    return () => { vivo = false; if (u) URL.revokeObjectURL(u); callar() }
  }, [d.src])
  const fuente = url ? 'mp3' : 'tts'
  const reg = (accion: string, extra: object = {}) => registrar({ accion: 'audio', bloque: b, valor: { evento: accion, fuente, audio_fuente: fuente, velocidad: vel, ...extra } })
  function alternar() {
    if (url && au.current) {
      if (au.current.paused) { void au.current.play(); setSuena(true); void reg('play', { t: au.current.currentTime }) } else { au.current.pause(); setSuena(false); void reg('pausa', { t: au.current.currentTime }) }
    } else if (suena) { callar(); setSuena(false); void reg('pausa') } else {
      hablar(textoPlano(d.transcripcion as string), 'es-MX'); setSuena(true); void reg('play')
      const t = setInterval(() => { if (!speechSynthesis.speaking) { clearInterval(t); setSuena(false) } }, 500)
    }
  }
  function velocidad(x: number) { setVel(x); if (au.current) au.current.playbackRate = x }
  if (!cargado) return <p className="tenue">Cargando audio…</p>
  return (
    <div className="audio">
      {url && <audio ref={au} src={url} preload="metadata" playsInline onTimeUpdate={(e) => setProg(e.currentTarget.duration ? e.currentTarget.currentTime / e.currentTarget.duration : 0)} onEnded={() => { setSuena(false); void reg('fin', { t: au.current?.duration ?? null }) }} />}
      <div className="fila">
        <button className="primario" onClick={alternar}>{suena ? 'Pausa' : 'Reproducir'}</button>
        {url && [1, 1.25, 1.5].map((x) => <button key={x} className={`boton${vel === x ? ' sel' : ''}`} onClick={() => velocidad(x)}>{x}×</button>)}
      </div>
      {url && <div className="barra"><div style={{ width: `${Math.round(prog * 100)}%` }} /></div>}
      {!url && <p className="tenue">Sin archivo de audio: se lee con la voz de tu teléfono.</p>}
      <details><summary>Transcripción</summary><Markdown texto={d.transcripcion as string} /></details>
    </div>
  )
}

// ---------- ejemplo resuelto ----------
function Ejemplo({ b }: { b: Bloque }) {
  const c = useC()
  const d = D(b)
  const pasos = d.pasos as string[]
  const [k, setK] = useState(() => Math.min(pasos.length, maxPaso(previos(c, b, 'ejemplo_paso'))))
  const ultimo = useRef(0)
  function mas() {
    const n = k + 1
    const ms = Math.round(c.m.msVisibles(b.id))
    void registrar({ accion: 'ejemplo_paso', bloque: b, valor: { paso: n, de: pasos.length, ms_desde_anterior: ms - ultimo.current }, ms_respuesta: ms - ultimo.current })
    ultimo.current = ms
    setK(n)
  }
  return (
    <div>
      {d.enunciado && <Markdown texto={d.enunciado as string} />}
      {pasos.slice(0, k).map((p, i) => <div key={i} className="paso"><span className="n">{i + 1}</span><Markdown texto={p} /></div>)}
      {k < pasos.length
        ? <button className="boton" onClick={mas}>{k === 0 ? 'Ver el primer paso' : `Ver el paso ${k + 1} de ${pasos.length}`}</button>
        : <p className="tenue">Ejemplo completo.</p>}
    </div>
  )
}

// ---------- problema ----------
function Problema({ b }: { b: Bloque }) {
  const c = useC()
  const d = D(b)
  const pistas = (d.pistas as string[]) ?? []
  const pr = useMemo(() => previos(c, b, 'pista', 'intento_marcado', 'solucion_vista', 'autocalif', 'pendiente', 'tiempo_agotado'), []) // eslint-disable-line react-hooks/exhaustive-deps
  const hay = (a: string) => pr.some((e) => e.accion === a)
  const ultCal = [...pr].reverse().find((e) => e.accion === 'autocalif')
  const [np, setNp] = useState(() => Math.min(pistas.length, pr.filter((e) => e.accion === 'pista').reduce((m, e) => Math.max(m, Number((e.valor as { n?: number })?.n ?? 0)), 0)))
  const [intento, setIntento] = useState(hay('intento_marcado'))
  const [solucion, setSolucion] = useState(hay('solucion_vista'))
  const [calif, setCalif] = useState<string | null>(ultCal ? String((ultCal.valor as { calif?: string })?.calif ?? '') : null)
  const [luego, setLuego] = useState(hay('pendiente') && !hay('intento_marcado') && !hay('solucion_vista'))
  const [t0, setT0] = useState<number | null>(null)
  const [resta, setResta] = useState<number | null>(b.reloj ?? null)
  const [agotado, setAgotado] = useState(hay('tiempo_agotado'))
  const yaCalif = useRef(!!ultCal)
  const parado = intento || solucion || luego
  // La cuenta regresiva empieza cuando el bloque está ≥ 60 % visible por primera vez.
  useEffect(() => { if (!b.reloj) return; return c.m.escuchar(b.id, (vis, primera) => { if (vis && primera) setT0(Date.now()) }) }, [b.id, b.reloj, c.m])
  useEffect(() => {
    if (!b.reloj || t0 == null || parado || agotado) return
    const t = setInterval(() => {
      const r = Math.max(0, b.reloj! - Math.floor((Date.now() - t0) / 1000))
      setResta(r)
      if (r === 0) { setAgotado(true); void registrar({ accion: 'tiempo_agotado', bloque: b, valor: { reloj: b.reloj } }) }
    }, 250)
    return () => clearInterval(t)
  }, [t0, parado, agotado, b])
  const ms = () => Math.round(c.m.msVisibles(b.id))
  function pista() {
    const n = np + 1; setNp(n)
    void registrar({ accion: 'pista', bloque: b, valor: { n, de: pistas.length }, ms_respuesta: ms() })
  }
  function yaIntente() { setIntento(true); c.respondidos.add(b.id); void registrar({ accion: 'intento_marcado', bloque: b, ms_respuesta: ms(), valor: { agotado, resta } }).then(c.respondio) }
  function verSolucion() {
    setSolucion(true)
    void registrar({ accion: 'solucion_vista', bloque: b, ms_respuesta: ms(), valor: { solucion_sin_intento: !intento } })
  }
  function autocalif(v: string, extra: object) {
    setCalif(v)
    const rep = yaCalif.current; yaCalif.current = true
    void registrar({ accion: 'autocalif', bloque: b, ms_respuesta: ms(), repetida: rep, valor: { calif: v, ...extra, ...(rep ? { repetida: true } : {}) } }).then(c.respondio)
  }
  function despues() { setLuego(true); void registrar({ accion: 'pendiente', bloque: b, ms_respuesta: ms() }) }
  const esc = typeof d.autocalificar === 'object' ? (d.autocalificar.escala as number) : null
  return (
    <div className="problema">
      {b.reloj ? <div className={`reloj${agotado ? ' fin' : ''}`}>{agotado ? 'Se acabó el tiempo' : `⏱ ${fmt(resta ?? b.reloj)}`}</div> : null}
      <Markdown texto={d.enunciado as string} />
      {pistas.slice(0, np).map((p, i) => <div key={i} className="explica"><strong>Pista {i + 1}.</strong> <Markdown texto={p} /></div>)}
      {!luego && calif == null && (
        <div className="fila">
          {np < pistas.length && <button className="boton" onClick={pista}>Pista ({np + 1}/{pistas.length})</button>}
          {!intento && <button className="boton" onClick={yaIntente}>Ya lo intenté</button>}
          {!solucion && <button className="boton" onClick={verSolucion}>Ver solución</button>}
          {!intento && !solucion && <button className="boton tenue" onClick={despues}>Lo hago luego</button>}
        </div>
      )}
      {solucion && <div className="explica"><strong>Solución.</strong> <Markdown texto={d.solucion as string} /></div>}
      {intento && calif == null && (
        <div className="confianza">
          <span className="tenue">{solucion ? '¿Cómo te fue?' : 'Cuando termines, abre la solución y califícate:'}</span>
          {!solucion && <div className="fila"><button className="boton" onClick={verSolucion}>Ver solución</button></div>}
          {solucion && (esc != null
            ? <div className="fila chips">{Array.from({ length: esc + 1 }, (_, i) => <button key={i} onClick={() => autocalif(String(i), { puntos: i, escala: esc })}>{i}</button>)}</div>
            : <div className="fila"><button onClick={() => autocalif('bien', {})}>✓ Bien</button><button onClick={() => autocalif('casi', {})}>Casi</button><button onClick={() => autocalif('mal', {})}>✗ No</button></div>)}
        </div>
      )}
      {calif != null && <p className="tenue">Anotado: {esc != null ? `${calif} de ${esc}` : calif}. <button className="enlace" onClick={() => setCalif(null)}>Calificar de nuevo</button></p>}
      {luego && <p className="tenue">Pendiente: lo harás luego.</p>}
    </div>
  )
}

// ---------- producir ----------
function Producir({ b }: { b: Bloque }) {
  const c = useC()
  const d = D(b)
  const pr = useMemo(() => previos(c, b, 'producir', 'producir_saltado'), []) // eslint-disable-line react-hooks/exhaustive-deps
  const ultP = [...pr].reverse().find((e) => e.accion === 'producir')
  const [txt, setTxt] = useState(String((ultP?.valor as { texto?: string } | undefined)?.texto ?? ''))
  const [est, setEst] = useState<'abierto' | 'guardado' | 'saltado'>(ultP ? 'guardado' : pr.length ? 'saltado' : 'abierto')
  const yaGuardo = useRef(!!ultP)
  function guardar() {
    setEst('guardado')
    const rep = yaGuardo.current; yaGuardo.current = true
    c.respondidos.add(b.id)
    void registrar({ accion: 'producir', bloque: b, ms_respuesta: Math.round(c.m.msVisibles(b.id)), repetida: rep, valor: { texto: txt, caracteres: txt.length, palabras: txt.trim().split(/\s+/).filter(Boolean).length, ...(rep ? { repetida: true } : {}) } }).then(c.respondio)
  }
  function saltar() { setEst('saltado'); void registrar({ accion: 'producir_saltado', bloque: b, ms_respuesta: Math.round(c.m.msVisibles(b.id)) }) }
  return (
    <div className="producir">
      <Markdown texto={d.consigna as string} />
      {est === 'abierto'
        ? <>
          <textarea rows={5} value={txt} onChange={(e) => setTxt(e.target.value)} placeholder="Escríbelo (o dicta con el micrófono del teclado)…" />
          <div className="fila"><button className="primario" disabled={!txt.trim()} onClick={guardar}>Guardar</button><button className="boton" onClick={saltar}>Saltar</button></div>
        </>
        : <><p className="tenue">{est === 'guardado' ? 'Guardado.' : 'Saltado.'} <button className="enlace" onClick={() => setEst('abierto')}>{est === 'guardado' ? 'Editar' : 'Escribirlo ahora'}</button></p>{est === 'guardado' && txt && <div className="explica">{txt}</div>}</>}
    </div>
  )
}

// ---------- inglés ----------
function Ingles({ b }: { b: Bloque }) {
  const c = useC()
  const d = D(b)
  const ultI = useMemo(() => previos(c, b, 'ingles').filter((e) => (e.valor as { modo?: string } | null)?.modo === 'escribir').pop(), []) // eslint-disable-line react-hooks/exhaustive-deps
  const iv = ultI?.valor as { texto?: string; calif?: string } | undefined
  const [txt, setTxt] = useState(iv?.texto ?? '')
  const [modelo, setModelo] = useState(!!ultI)
  const [calif, setCalif] = useState<string | null>(iv?.calif ?? null)
  if (d.modo === 'elegir') return <Pregunta b={b} texto={d.enunciado as string} accion="ingles" revela conConfianza={false} />
  function cal(v: string) {
    setCalif(v)
    c.respondidos.add(b.id)
    const rep = !!ultI || calif != null
    void registrar({ accion: 'ingles', bloque: b, ms_respuesta: Math.round(c.m.msVisibles(b.id)), repetida: rep, valor: { modo: 'escribir', texto: txt, calif: v, modelo: d.modelo ?? null, ...(rep ? { repetida: true } : {}) } }).then(c.respondio)
  }
  return (
    <div className="ingles">
      <Markdown texto={d.enunciado as string} />
      <textarea rows={3} value={txt} onChange={(e) => setTxt(e.target.value)} disabled={modelo} placeholder="Write it here…" />
      {!modelo && <button className="primario" onClick={() => setModelo(true)}>Ver modelo</button>}
      {modelo && <div className="explica"><strong>Modelo.</strong> <Markdown texto={String(d.modelo ?? '')} />{d.explica && <Markdown texto={d.explica as string} />}</div>}
      {modelo && calif == null && <div className="fila"><button onClick={() => cal('bien')}>✓ Bien</button><button onClick={() => cal('casi')}>Casi</button><button onClick={() => cal('mal')}>✗ No</button></div>}
      {calif != null && <p className="tenue">Anotado.</p>}
    </div>
  )
}

// ---------- laboratorio ----------
function Lab({ b }: { b: Bloque }) {
  const c = useC()
  const d = D(b)
  return (
    <div className="lab">
      <p>Laboratorio interactivo{d.escenario ? `: ${d.escenario}` : ''}.</p>
      <button className="primario" onClick={() => c.abrirLab(b)}>Abrir laboratorio</button>
    </div>
  )
}

// ---------- contenedor de bloque: se observa para medir ----------
export function BloqueView({ b }: { b: Bloque }) {
  const c = useC()
  const ref = useRef<HTMLElement>(null)
  useEffect(() => (ref.current ? c.m.observar(ref.current, b.id) : undefined), [b.id, c.m])
  let cuerpo
  switch (b.tipo) {
    case 'texto': cuerpo = <Markdown texto={b.md ?? ''} />; break
    case 'diagrama': cuerpo = <Diagrama b={b} />; break
    case 'audio': cuerpo = <Audio b={b} />; break
    case 'prediccion': cuerpo = <Prediccion b={b} />; break
    case 'item': cuerpo = <Item b={b} />; break
    case 'ejemplo': cuerpo = <Ejemplo b={b} />; break
    case 'problema': cuerpo = <Problema b={b} />; break
    case 'producir': cuerpo = <Producir b={b} />; break
    case 'ingles': cuerpo = <Ingles b={b} />; break
    case 'lab': cuerpo = <Lab b={b} />; break
  }
  return <section ref={ref} className={`bloque b-${b.tipo}`} id={`blq-${b.id}`}>{cuerpo}</section>
}

/** Texto plano de un bloque, para 🔊 Escuchar. */
export function textoDeBloque(b: Bloque): string {
  const d = D(b)
  const partes: string[] = []
  if (b.md) partes.push(b.md)
  for (const k of ['pregunta', 'enunciado', 'consigna', 'transcripcion']) if (typeof d[k] === 'string') partes.push(d[k] as string)
  return textoPlano(partes.join('. '))
}
