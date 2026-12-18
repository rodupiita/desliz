// Medidor de atención por bloque (v4.1 §4).
// Un bloque "se ve" si ≥ 60 % de su área está en pantalla (o, si es más alto que la pantalla, si ocupa ≥ 60 % de ella).
// El tiempo solo cuenta con la pestaña visible Y con actividad (toque/scroll/tecla) en los últimos 90 s;
// pasado ese límite se pausa y se registra `pausa_inactividad`.
import { actualizarEvento, INACTIVIDAD_MS, registrar, ultimaActividad } from './registro'
import type { Bloque, Ventana } from './ventana'

export const SALTO_MS = 300 // menos que esto en un bloque = saltado
export const ATIPICO_X = 10 // más de 10× lo esperado = atípico (probable abandono del teléfono)
const UMBRAL = 0.6

interface Visita {
  b: Bloque
  ms: number
  entradas: number
  visible: boolean
  fila: number | null // id de la fila `bloque_visto` (se actualiza en sitio)
  sucio: boolean
  primera: boolean
}
type Oyente = (visible: boolean, primera: boolean) => void

export class Medidor {
  private visitas = new Map<string, Visita>()
  private oyentes = new Map<string, Set<Oyente>>()
  private io: IntersectionObserver | null = null
  private timer: number | null = null
  private ultimoTick = Date.now()
  private pausado = false
  private escrito = Promise.resolve()
  private v: Ventana
  constructor(v: Ventana) {
    this.v = v
    for (const b of v.bloques) this.visitas.set(b.id, { b, ms: 0, entradas: 0, visible: false, fila: null, sucio: false, primera: true })
    this.io = new IntersectionObserver((es) => es.forEach((e) => this.alCambiar(e)), { threshold: Array.from({ length: 21 }, (_, i) => i / 20) })
    this.timer = window.setInterval(() => this.tick(), 250)
    document.addEventListener('visibilitychange', this.alOcultar)
    window.addEventListener('pagehide', this.alOcultar)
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
  msVisibles(id: string): number { return this.visitas.get(id)?.ms ?? 0 }
  entradas(id: string): number { return this.visitas.get(id)?.entradas ?? 0 }
  visto(id: string): boolean { const x = this.visitas.get(id); return !!x && x.entradas > 0 }
  /** Bloque que está en pantalla ahora (el último que entró). */
  actual(): string | null { let r: string | null = null; this.visitas.forEach((x, k) => { if (x.visible) r = k }); return r }
  /** Fracción de bloques de la ventana que no se saltaron (≥ 300 ms visibles). */
  pctVisto(): number {
    let n = 0
    this.visitas.forEach((x) => { if (x.ms >= SALTO_MS) n++ })
    return this.v.bloques.length ? n / this.v.bloques.length : 0
  }
  totalMs(): number { let t = 0; this.visitas.forEach((x) => (t += x.ms)); return t }
  saltados(): number { let n = 0; this.visitas.forEach((x) => { if (x.entradas > 0 && x.ms < SALTO_MS) n++ }); return n }

  private alCambiar(e: IntersectionObserverEntry) {
    const id = (e.target as HTMLElement).dataset.bid!
    const v = this.visitas.get(id); if (!v) return
    const vh = e.rootBounds?.height ?? window.innerHeight
    const vis = e.isIntersecting && (e.intersectionRatio >= UMBRAL || e.intersectionRect.height >= UMBRAL * vh)
    if (vis !== v.visible) this.marcar(v, vis)
  }
  private marcar(v: Visita, vis: boolean) {
    v.visible = vis
    if (vis) {
      v.entradas++
      v.sucio = true
      if (v.fila == null) this.crearFila(v)
    } else v.sucio = true
    const primera = vis && v.primera
    if (vis) v.primera = false
    this.oyentes.get(v.b.id)?.forEach((f) => f(vis, primera))
    if (!vis) this.volcar()
  }
  private crearFila(v: Visita) {
    this.escrito = this.escrito.then(async () => {
      if (v.fila != null) return
      v.fila = await registrar({ accion: 'bloque_visto', bloque: v.b, valor: {}, visible_ms: Math.round(v.ms), entradas: v.entradas, palabras: v.b.palabras, ventana: this.v })
    })
  }
  private tick() {
    const ahora = Date.now()
    const dt = Math.min(ahora - this.ultimoTick, 1000)
    const desde = ahora - dt
    this.ultimoTick = ahora
    if (document.visibilityState !== 'visible') return
    const limite = ultimaActividad() + INACTIVIDAD_MS
    const contable = Math.max(0, Math.min(ahora, limite) - desde)
    if (ahora > limite) {
      if (!this.pausado) {
        this.pausado = true
        const vis: string[] = []; this.visitas.forEach((x, k) => x.visible && vis.push(k))
        if (vis.length) void registrar({ accion: 'pausa_inactividad', valor: { bloques: vis, desde_actividad_ms: ahora - ultimaActividad() }, ventana: this.v })
      }
    } else this.pausado = false
    if (contable > 0) this.visitas.forEach((x) => { if (x.visible) { x.ms += contable; x.sucio = true } })
    if (ahora % 2000 < 260) this.volcar()
  }
  private volcar() {
    this.escrito = this.escrito.then(async () => {
      for (const v of this.visitas.values()) {
        if (!v.sucio || v.fila == null) continue
        v.sucio = false
        const esp = v.b.esperado_s * 1000
        await actualizarEvento(v.fila, { visible_ms: Math.round(v.ms), entradas: v.entradas, valor: { salto: v.ms < SALTO_MS, atipico: esp > 0 && v.ms > ATIPICO_X * esp, esperado_ms: Math.round(esp) } })
      }
    })
    return this.escrito
  }
  private alOcultar = () => { if (document.visibilityState !== 'visible') void this.volcar() }

  /** Cierra la ventana: apaga lo visible y espera a que todo quede escrito. */
  async cerrar(): Promise<void> {
    if (this.timer != null) clearInterval(this.timer)
    this.timer = null
    this.visitas.forEach((v) => { if (v.visible) { v.visible = false; v.sucio = true; this.oyentes.get(v.b.id)?.forEach((f) => f(false, false)) } })
    this.io?.disconnect(); this.io = null
    document.removeEventListener('visibilitychange', this.alOcultar)
    window.removeEventListener('pagehide', this.alOcultar)
    await this.volcar()
  }
}
