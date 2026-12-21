// Reporte «Hoy» (v4 §4) + «Copiar resumen para Claude» (v4 §5).
// Mientras el experimento no termine (examen del día 5), NO se muestran aciertos ni porcentajes: contaminarían la prueba.
import { useEffect, useState } from 'react'
import { armarResumenV2, calcularHoy, marcarResumenCopiado, type Hoy } from './resumen'

export function Reporte({ cerrar }: { cerrar: () => void }) {
  const [h, setH] = useState<Hoy | null>(null)
  const [msg, setMsg] = useState('')
  const [manual, setManual] = useState<string | null>(null)
  useEffect(() => { void calcularHoy().then(setH) }, [])

  async function copiar() {
    const { texto, hasta } = await armarResumenV2()
    try {
      await navigator.clipboard.writeText(texto)
      await marcarResumenCopiado(hasta)
      setMsg(`Copiado (${texto.split('\n').length} líneas). Pégalo en el chat.`)
    } catch {
      setManual(texto) // sin permiso de portapapeles: se muestra para copiarlo a mano
      setMsg('No se pudo copiar solo: selecciona el texto y cópialo.')
    }
  }
  if (!h) return <div className="fin" />
  const hay = h.min > 0 || h.ventanas > 0
  return (
    <div className="ajustes">
      <header><h1>Hoy</h1><button className="cerrar" onClick={cerrar} aria-label="Cerrar">✕</button></header>
      {!hay && <p className="tenue">Todavía no hay datos de hoy.</p>}
      {hay && (
        <>
          <section><h2>Tiempo</h2><p><strong>{h.min}</strong> min en Desliz{h.reels != null ? <> · <strong>{h.reels}</strong> min de Reels anotados ({h.min - h.reels >= 0 ? '+' : ''}{Math.round((h.min - h.reels) * 10) / 10})</> : ' · sin minutos de Reels anotados (Mi patrón)'}</p></section>
          <section><h2>Hoy</h2><p>{h.sesiones} {h.sesiones === 1 ? 'sesión' : 'sesiones'} · {h.ventanas} {h.ventanas === 1 ? 'ventana' : 'ventanas'} · {h.bloques} bloques leídos · {h.preguntas} {h.preguntas === 1 ? 'pregunta contestada' : 'preguntas contestadas'}</p></section>
          <section><h2>Racha</h2><p>{h.racha} {h.racha === 1 ? 'día' : 'días'} seguidos</p></section>
          <section><h2>Lectura</h2><p><strong>{h.metricas.minutos_lectura.valor}</strong> min de lectura efectiva (n {h.metricas.minutos_lectura.n} visitas){h.metricas.tasa_hojeo.valor != null ? <> · hojeo {Math.round(h.metricas.tasa_hojeo.valor * 100)} % (n {h.metricas.tasa_hojeo.n})</> : null}</p>{h.metricas.ppm.valor != null && <p className="tenue">Velocidad: {h.metricas.ppm.valor} palabras/min (mediana; {h.metricas.ppm.p25}–{h.metricas.ppm.p75}; n {h.metricas.ppm.n})</p>}</section>
          {h.temaMasTiempo && <section><h2>Más tiempo</h2><p>«{h.temaMasTiempo.titulo}» · {h.temaMasTiempo.min} min</p></section>}
          {h.atasco && <section><h2>Dónde te atoraste</h2><p>{h.atasco.ventana}, bloque {h.atasco.bloque}: {h.atasco.x}× lo esperado</p></section>}
          {h.aciertos && <section><h2>Aciertos</h2><p>{h.aciertos.a} de {h.aciertos.n}</p></section>}
          {!h.verAciertos && <p className="tenue">Los aciertos se muestran al terminar el examen (día 5), para no contaminar el experimento.</p>}
        </>
      )}
      <section>
        <h2>Para Claude</h2>
        <button className="primario" onClick={copiar}>Copiar resumen para Claude</button>
        {msg && <p className="tenue">{msg}</p>}
        {manual && <textarea readOnly rows={10} value={manual} onFocus={(e) => e.currentTarget.select()} />}
      </section>
    </div>
  )
}
