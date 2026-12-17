// Feed: una carta a pantalla completa. Deslizar hacia arriba = siguiente.
import { useEffect, useRef, useState } from 'react'
import { Markdown } from './Markdown'
import * as motor from './motor'
import type { Vista } from './motor'
import { callar, hablando, hablar, textoPlano } from './voz'

const NOMBRE_CARRIL = { eje: 'Eje', ingles: 'Inglés', variado: 'Variado', repaso: 'Repaso' } as const

interface Props {
  vista: Vista
  setVista: (v: Vista) => void
  abrirAjustes: () => void
}

export function Feed({ vista, setVista, abrirAjustes }: Props) {
  const { card, actual } = vista
  const [arcos, setArcos] = useState<Record<string, { titulo: string }>>({})
  const [aviso, setAviso] = useState<string | null>(null)
  const [sacudir, setSacudir] = useState(false)
  const ocupado = useRef(false)
  const scrollRef = useRef<HTMLDivElement>(null)
  const toque = useRef<{ x: number; y: number; abajo: boolean } | null>(null)

  useEffect(() => { motor.arcosInfo().then(setArcos) }, [vista.totalCartas])
  useEffect(() => { scrollRef.current?.scrollTo(0, 0); callar() }, [card?.id])
  useEffect(() => {
    if (!aviso) return
    const t = setTimeout(() => setAviso(null), 2200)
    return () => clearTimeout(t)
  }, [aviso])

  const pendiente = vista.bloquea && !actual?.respuesta

  async function hacer(fn: () => Promise<Vista>) {
    if (ocupado.current) return
    ocupado.current = true
    try { setVista(await fn()) } finally { ocupado.current = false }
  }

  // Al contestar, baja suave para que veas la explicación.
  useEffect(() => {
    if (actual?.respuesta) setTimeout(() => scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' }), 60)
  }, [actual?.respuesta])

  function siguiente() {
    if (!card) return
    if (pendiente) {
      setAviso('Contesta para seguir · o usa ⇄ / 😴')
      setSacudir(true)
      setTimeout(() => setSacudir(false), 400)
      return
    }
    hacer(() => motor.salir('siguiente'))
  }

  function alFondo(): boolean {
    const el = scrollRef.current
    return !el || el.scrollTop + el.clientHeight >= el.scrollHeight - 4
  }

  function onTouchStart(e: React.TouchEvent) {
    const t = e.target as HTMLElement
    if (t.closest('textarea, input, button, iframe')) { toque.current = null; return }
    toque.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, abajo: alFondo() }
  }
  function onTouchEnd(e: React.TouchEvent) {
    const ini = toque.current
    toque.current = null
    if (!ini) return
    const dx = e.changedTouches[0].clientX - ini.x
    const dy = e.changedTouches[0].clientY - ini.y
    if (dy < -70 && Math.abs(dy) > Math.abs(dx) * 1.3 && ini.abajo) siguiente()
  }

  // En compu: rueda del mouse o flecha abajo (para probar).
  const rueda = useRef(0)
  function onWheel(e: React.WheelEvent) {
    if (!alFondo() || e.deltaY <= 0) return
    const ahora = Date.now()
    if (ahora - rueda.current < 700) return
    if (e.deltaY > 30) { rueda.current = ahora; siguiente() }
  }
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('textarea, input')) return
      if (e.key === 'ArrowDown' || e.key === 'PageDown') siguiente()
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  })

  if (!card || !actual) {
    return (
      <div className="fin">
        <button className="engrane" onClick={abrirAjustes} aria-label="Ajustes">⋯</button>
        <h2>Se acabó el contenido</h2>
        <p>Viste las {vista.totalCartas} cartas que tienes. Pide el siguiente lote en tu chat con Claude e impórtalo.</p>
        {vista.bloqueados.length > 0 && <p className="tenue">Carriles en pausa por 😴: {vista.bloqueados.map((c) => NOMBRE_CARRIL[c]).join(', ')}. Vuelven en tu siguiente sesión.</p>}
        <button className="primario" onClick={abrirAjustes}>Importar lote</button>
      </div>
    )
  }

  const d = card.data
  const total = motor.pasosDeArco(card.arco)
  const idioma = card.carril === 'ingles' ? 'en-US' : 'es-MX'

  function escuchar() {
    if (hablando()) { callar(); return }
    const partes = [d.titulo, textoPlano(d.cuerpo), d.pregunta?.texto, ...(d.pregunta?.opciones ?? [])].filter(Boolean)
    hablar(partes.join('. '), idioma)
    hacer(() => motor.marcar('escuchar'))
  }

  return (
    <div className={`carta carril-${actual.carril}`} key={card.id} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} onWheel={onWheel}>
      <header className="cabeza">
        <span className="chip">{NOMBRE_CARRIL[actual.carril]}</span>
        <span className="arco">{arcos[card.arco]?.titulo ?? card.arco} · {card.paso}/{total}</span>
        <button className="engrane" onClick={abrirAjustes} aria-label="Ajustes">⋯</button>
      </header>

      <div className="contenido" ref={scrollRef}>
        <div className={`interior ${sacudir ? 'sacude' : ''}`}>
          <h1>{d.titulo}</h1>
          {d.media?.tipo === 'youtube' && (
            <div className="video">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${d.media.id}?playsinline=1&rel=0${d.media.inicio ? `&start=${d.media.inicio}` : ''}${d.media.fin ? `&end=${d.media.fin}` : ''}`}
                title={d.titulo} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen
              />
            </div>
          )}
          <div className="cuerpo"><Markdown texto={d.cuerpo} /></div>
          {d.pregunta && <Pregunta vista={vista} onResponder={(r) => hacer(() => motor.responder(r))} />}
          <div className="espacio-final">{!pendiente && <button className="siguiente" onClick={siguiente}>Siguiente ↑</button>}</div>
        </div>
      </div>

      <nav className="acciones">
        <button onClick={() => hacer(() => motor.salir('otro_carril'))}><span>⇄</span><small>Otro carril</small></button>
        <button onClick={() => hacer(() => motor.salir('aburre'))}><span>😴</span><small>Me aburre</small></button>
        <button className={actual.mas ? 'activo' : ''} onClick={() => hacer(() => motor.marcar('mas'))}><span>➕</span><small>Más así</small></button>
        <button onClick={escuchar}><span>🔊</span><small>Escuchar</small></button>
        <button className={vista.guardada ? 'activo' : ''} onClick={() => hacer(() => motor.marcar('guardar'))}><span>🔖</span><small>{vista.guardada ? 'Guardada' : 'Guardar'}</small></button>
      </nav>

      {aviso && <div className="aviso">{aviso}</div>}
    </div>
  )
}

function Pregunta({ vista, onResponder }: { vista: Vista; onResponder: (r: motor.RespuestaEstado) => void }) {
  const p = vista.card!.data.pregunta!
  const r = vista.actual!.respuesta
  const [texto, setTexto] = useState(r?.texto ?? '')
  const [abierta, setAbierta] = useState(false)

  // Pregunta que no bloquea: se muestra plegada y es opcional.
  if (!vista.bloquea && !r && !abierta) {
    return <button className="plegada" onClick={() => setAbierta(true)}>Pregunta opcional · Contéstala si quieres ▾</button>
  }

  if (p.tipo === 'abierta') {
    return (
      <section className="pregunta">
        <h2>{p.texto}</h2>
        {r ? (
          <>
            <blockquote className="mia">{r.texto}</blockquote>
            {p.explica && <p className="explica">{p.explica}</p>}
          </>
        ) : (
          <>
            <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={4} placeholder="Escribe tu respuesta…" />
            <button className="primario" disabled={!texto.trim()} onClick={() => onResponder({ texto: texto.trim(), correcta: null })}>Guardar respuesta</button>
          </>
        )}
      </section>
    )
  }

  return (
    <section className="pregunta">
      <h2>{p.texto}</h2>
      <div className="opciones">
        {p.opciones!.map((o, i) => {
          let cls = ''
          if (r) cls = i === p.correcta ? 'bien' : i === r.sel ? 'mal' : 'apagada'
          return (
            <button key={i} className={cls} disabled={!!r} onClick={() => onResponder({ sel: i, correcta: i === p.correcta })}>
              {o}
            </button>
          )
        })}
      </div>
      {r && <p className="explica"><strong>{r.correcta ? '✓ Correcto.' : '✗ No.'}</strong> {p.explica}</p>}
    </section>
  )
}
