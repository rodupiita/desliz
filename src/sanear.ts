// Sanitizador de SVG (SPEC v4 §1.2 "Seguridad" y v4.1 §2 "diagrama").
// Los diagramas vienen de lotes que escribe Claude, pero se tratan como no confiables: se limpian al importar
// y otra vez al mostrarlos. Es idempotente (limpiar algo ya limpio no cambia nada).
//
// Qué hace:
//  1. Elimina elementos que ejecutan o cargan cosas: script, foreignObject, image, iframe, a, style, use (y animaciones).
//  2. Elimina todo atributo on*, todo href (incluido xlink:href) y todo valor con javascript:.
//  3. De url(...) solo deja url(#id); cualquier otra URL borra el atributo.
//  4. Prefija cada id (y cada url(#…)) con "<ventana>-<bloque>-" para que dos diagramas con el mismo id no choquen.

const PROHIBIDOS = new Set([
  'script', 'foreignobject', 'image', 'iframe', 'a', 'style', 'use',
  'animate', 'animatemotion', 'animatetransform', 'set', 'embed', 'object', 'link', 'meta', 'audio', 'video', 'canvas',
])

export type ResultadoSvg =
  | { ok: true; svg: string; avisos: string[]; pasosEncontrados: string[]; anchoViewBox: string }
  | { ok: false; error: string }

export function sanearSvg(entrada: string, prefijo: string): ResultadoSvg {
  const doc = new DOMParser().parseFromString(entrada, 'image/svg+xml')
  const err = doc.querySelector('parsererror')
  if (err) return { ok: false, error: (err.textContent ?? 'XML mal formado').split('\n')[0].slice(0, 120) }
  const raiz = doc.documentElement
  if (raiz.localName.toLowerCase() !== 'svg') return { ok: false, error: 'la raíz no es <svg>' }

  const quitadosEl = new Set<string>()
  const quitadosAt = new Set<string>()

  // 1. elementos prohibidos (se recorre una lista estática para poder borrar mientras se itera)
  for (const el of Array.from(raiz.querySelectorAll('*'))) {
    if (PROHIBIDOS.has(el.localName.toLowerCase())) { quitadosEl.add(el.localName); el.remove() }
  }

  // 2 y 3. atributos
  const todos = [raiz, ...Array.from(raiz.querySelectorAll('*'))]
  const pasos: string[] = []
  for (const el of todos) {
    for (const a of Array.from(el.attributes)) {
      const nombre = a.name.toLowerCase()
      const v = a.value
      const peligroso =
        nombre.startsWith('on') ||
        nombre.includes('href') ||
        /javascript:/i.test(v) ||
        /url\(\s*(?!#)/i.test(v) // url( que no sea url(#…)
      if (peligroso) { quitadosAt.add(a.name); el.removeAttribute(a.name) }
    }
    const id = el.getAttribute('id')
    if (id && /^p\d+$/.test(id)) pasos.push(id)
  }

  // 4. prefijar ids y referencias
  for (const el of todos) {
    const id = el.getAttribute('id')
    if (id && !id.startsWith(prefijo)) el.setAttribute('id', prefijo + id)
    for (const a of Array.from(el.attributes)) {
      if (a.value.includes('url(#')) {
        el.setAttribute(a.name, a.value.replace(/url\(\s*#([^)\s]+)\s*\)/g, (_m, x: string) => `url(#${x.startsWith(prefijo) ? x : prefijo + x})`))
      }
    }
  }

  const avisos: string[] = []
  if (quitadosEl.size) avisos.push(`se limpió el SVG: se quitó <${[...quitadosEl].join('>, <')}>`)
  if (quitadosAt.size) avisos.push(`se limpió el SVG: se quitó el atributo ${[...quitadosAt].join(', ')}`)

  return {
    ok: true,
    svg: new XMLSerializer().serializeToString(raiz),
    avisos,
    pasosEncontrados: pasos.sort((a, b) => Number(a.slice(1)) - Number(b.slice(1))),
    anchoViewBox: (raiz.getAttribute('viewBox') ?? '').trim().split(/\s+/)[2] ?? '',
  }
}

// Al mostrar: vuelve a limpiar por si el SVG viene de un respaldo que alguien editó a mano.
export function svgSeguro(svg: string, prefijo: string): string {
  const r = sanearSvg(svg, prefijo)
  return r.ok ? r.svg : ''
}
