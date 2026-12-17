// 🔊 Escuchar: usa la voz del propio iPhone (speechSynthesis). Sin internet ni costo.
export function hablando(): boolean {
  return 'speechSynthesis' in window && speechSynthesis.speaking
}

export function hablar(texto: string, idioma: 'es-MX' | 'en-US') {
  if (!('speechSynthesis' in window)) return
  speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(texto)
  u.lang = idioma
  const voces = speechSynthesis.getVoices()
  const base = idioma.slice(0, 2)
  u.voice = voces.find((v) => v.lang.replace('_', '-') === idioma) ?? voces.find((v) => v.lang.startsWith(base)) ?? null
  u.rate = 1
  speechSynthesis.speak(u)
}

export function callar() {
  if ('speechSynthesis' in window) speechSynthesis.cancel()
}

// Quita el markdown para que la voz no lea asteriscos.
export function textoPlano(md: string): string {
  return md.replace(/[*_`>#]/g, '').replace(/^\s*[-\d]+\.?\s+/gm, '').replace(/\n+/g, '. ')
}
