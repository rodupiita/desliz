// Medidor de atención por bloque (v4.1 §4 + rediseño por agregación).
// Un bloque "se ve" si ≥ 60 % de su área está en pantalla (o, si es más alto que la pantalla, si ocupa ≥ 60 % de ella).
// El tiempo de lectura solo cuenta con la app visible Y con actividad (toque/scroll/tecla) en los últimos 90 s.
// El resto del tiempo con el bloque en pantalla se guarda como `ausencia_ms` (no es estudio, pero se registra).
// Cada «visita» es una fila `bloque_visto`. Una visita termina al salir el bloque de pantalla,
// al mandar la app a segundo plano o al abrir Ajustes / Mi patrón / el reporte. Volver abre otra visita.
import { actualizarEvento, INACTIVIDAD_MS, registrar, ultimaActividad } from './registro'
import { esperadoMs, HOJEO_FRAC } from './estado'
import type { Bloque, Ventana } from './ventana'

export const SALTO_MS = 300 // menos que esto en un bloque = saltado (se conserva como dato)
export const ATIPICO_X = 10 // más de 10× lo esperado = atípico (probable abandono del teléfono)
const UMBRAL = 0.6

interface Visita {
  b: Bloque
  ms: number
  ausencia: number
  entradas: number
  visible: boolean // según el IntersectionObserver (independiente de pausas)
  fila: number | null // id de la fila `bloque_visto` de la visita en curso (se actualiza en sitio)
  inicio: number
  sucio: boolean
  primera: boolean
}
type Oyente = (visible: boolean, primera: boolean) => void

let nVisita = 0
const idVisita = () => `v${Date.now().toString(36)}${(nVisita++).toString(36)}`

export class Medidor {
  private v: Ventana
  private visitas = new Map<string, Visita>()
  private oyentes = new Map<string, Set<Oyente>>()
  private io: IntersectionObserver | null = null
  private timer: number | null = null
  private ultimoTick = Date.now()
  private pausado = false
  private oculto = false // Ajustes / Mi patrón / reporte encima: no cuenta y corta la visita
  private visita = idVisita()
  private escrito = Promise.resolve()
  private vistos = new Set<string>() // bloques que entraron a pantalla en esta apertura de la ventana
  constructor(v: Ventana) {
    this.v = v
    for (const b of v.bloques) this.visitas.set(b.id, { b, ms: 0, ausencia: 0, entradas: 0, visible: false, fila: null, inicio: 0, sucio: false, primera: true })
    this.io = new IntersectionObserver((es) => es.forEach((e) => this.alCambiar(e)), { threshold: Array.from({ length: 21 }, (_, i) => i / 20) })
    this.timer = window.setInterval(() => this.tick(), 250)
    document.addEventListener('visibilitychange', this.alVisibilidad)
    window.addEventListener('pagehide', this.alOcultarse)
    window.addEventListener('pageshow', this.alMostrarse)
  }

  observar(el: Element, id: string): () => void {
    ;(el as HTMLElement).dataset.bid = id
    this.io!.observe(el)
    return () => { this.io?.unobserve(el); const v = this.visitas.get(id); if (v && v.visible) this.marcar(v, false) }
  }
  escuchar(id: string, f: Oyente): () => void {
    let s = this.oyentes.get(id); if (!s) this.oyentes.set(id, (s = new Set()))
    s.add(f)
    return () => { s!.delete(f) }
  }
  /** Tiempo activo en el bloque en ESTA visita (para ms_respuesta). */
  msVisibles(id: string): number { return this.visitas.get(id)?.ms ?? 0 }
  /** Bloque que está en pantalla ahora (el último que entró). */
  actual(): string | null { let r: string | null = null; this.visitas.forEach((x, k) => { if (x.visible) r = k }); return r }

  private alCambiar(e: IntersectionObserverEntry) {
    const id = (e.target as HTMLElement).dataset.bid!
    const v = this.visitas.get(id); if (!v) return
    const vh = e.rootBounds?.height ?? window.innerHeight
    const vis = e.isIntersecting && (e.intersectionRatio >= UMBRAL || e.intersectionRect.height >= UMBRAL * vh)
    if (vis !== v.visible) this.marcar(v, vis)
  }
  private marcar(v: Visita, vis: boolean) {
    v.visible = vis
    if (vis && !this.oculto && document.visibilityState === 'visible') this.entrar(v)
    else if (!vis) { v.sucio = true; this.volcar() }
    const primera = vis && v.primera
    if (vis) v.primera = false
    this.oyentes.get(v.b.id)?.forEach((f) => f(vis, primera))
  }
  /** ¿El bloque estuvo en pantalla en algún momento desde que se abrió la ventana? */
  seVio(id: string): boolean { return this.vistos.has(id) }
  private entrar(v: Visita) {
    this.vistos.add(v.b.id)
    v.entradas++
    v.sucio = true
    if (v.fila == null) { v.inicio = Date.now(); this.crearFila(v) }
  }
  private crearFila(v: Visita) {
    const visita = this.visita
    this.escrito = this.escrito.then(async () => {
      if (v.fila != null) return
      v.fila = await registrar({ accion: 'bloque_visto', bloque: v.b, valor: { visita }, visible_ms: Math.round(v.ms), entradas: v.entradas, palabras: v.b.palabras, ventana: this.v })
    })
  }
  private tick() {
    const ahora = Date.now()
    const dt = Math.min(ahora - this.ultimoTick, 1000)
    const desde = ahora - dt
    this.ultimoTick = ahora
    if (this.oculto || this.fuera || document.visibilityState !== 'visible') return
    const limite = ultimaActividad() + INACTIVIDAD_MS
    const activo = Math.max(0, Math.min(ahora, limite) - desde)
    const inactivo = dt - activo
    if (ahora > limite) {
      if (!this.pausado) {
        this.pausado = true
        const vis: string[] = []; this.visitas.forEach((x, k) => x.visible && vis.push(k))
        if (vis.length) void registrar({ accion: 'pausa_inactividad', valor: { bloques: vis, desde_actividad_ms: ahora - ultimaActividad() }, ventana: this.v })
      }
    } else this.pausado = false
    this.visitas.forEach((x) => {
      if (!x.visible) return
      if (x.fila == null && x.entradas === 0) this.entrar(x) // volvió de segundo plano con el bloque ya en pantalla
      if (activo > 0) x.ms += activo
      if (inactivo > 0) x.ausencia += inactivo
      if (activo > 0 || inactivo > 0) x.sucio = true
    })
    if (ahora % 2000 < 260) void this.volcar()
  }
  private volcar() {
    this.escrito = this.escrito.then(async () => {
      for (const v of this.visitas.values()) {
        if (!v.sucio || v.fila == null) continue
        v.sucio = false
        const esp = esperadoMs(v.b)
        await actualizarEvento(v.fila, {
          visible_ms: Math.round(v.ms), entradas: v.entradas,
          valor: {
            visita: this.visita, ausencia_ms: Math.round(v.ausencia), ultima_ts: Date.now(), esperado_ms: Math.round(esp),
            clase: v.ms === 0 && v.ausencia > 0 ? 'ausencia' : v.ms >= HOJEO_FRAC * esp ? 'lectura' : 'hojeo',
            salto: v.ms < SALTO_MS, atipico: v.ms > ATIPICO_X * esp,
          },
        })
      }
    })
    return this.escrito
  }
  /** Corta todas las visitas abiertas: lo siguiente que se vea será una visita nueva. */
  private async cortar() {
    this.visitas.forEach((v) => { if (v.fila != null) v.sucio = true })
    await this.volcar()
    this.visita = idVisita()
    this.visitas.forEach((v) => { v.fila = null; v.ms = 0; v.ausencia = 0; v.entradas = 0 })
  }
  private fuera = false // la página se está cerrando (pagehide): no abrir visitas nuevas
  private alVisibilidad = () => {
    if (document.visibilityState !== 'visible') void this.cortar()
    else { this.fuera = false; this.ultimoTick = Date.now() }
  }
  private alOcultarse = () => { this.fuera = true; void this.cortar() }
  private alMostrarse = () => { this.fuera = false; this.ultimoTick = Date.now() }

  /** Ajustes / Mi patrón / reporte encima de la ventana: no cuenta tiempo y corta la visita. */
  setOculto(o: boolean) {
    if (o === this.oculto) return
    this.oculto = o
    if (o) void this.cortar()
    else this.ultimoTick = Date.now()
  }

  async cerrar(): Promise<void> {
    if (this.timer != null) clearInterval(this.timer)
    this.timer = null
    this.visitas.forEach((v) => { if (v.visible) { v.visible = false; v.sucio = true; this.oyentes.get(v.b.id)?.forEach((f) => f(false, false)) } })
    this.io?.disconnect(); this.io = null
    document.removeEventListener('visibilitychange', this.alVisibilidad)
    window.removeEventListener('pagehide', this.alOcultarse)
    window.removeEventListener('pageshow', this.alMostrarse)
    await this.volcar()
  }
}
