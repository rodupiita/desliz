// Temas visuales. El aspecto completo vive en variables CSS (src/index.css); un tema solo cambia sus valores.
import { getMeta, setMeta } from './db'

export type Tema = 'oscuro' | 'editorial' | 'terminal'
export const TEMAS: [Tema, string][] = [['oscuro', 'Oscuro'], ['editorial', 'Editorial'], ['terminal', 'Terminal']]
const FONDO: Record<Tema, string> = { oscuro: '#0b0b0f', editorial: '#f4efe6', terminal: '#101211' }

export function temaActual(): Tema {
  return (document.documentElement.dataset.tema as Tema) || 'oscuro'
}

export function aplicarTema(t: Tema) {
  if (t === 'oscuro') delete document.documentElement.dataset.tema
  else document.documentElement.dataset.tema = t
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', FONDO[t])
}

// La elección se guarda en la base (entra al respaldo). localStorage es solo una copia
// para pintar el tema correcto desde el primer cuadro, antes de que abra la base.
export async function guardarTema(t: Tema) {
  try { localStorage.setItem('desliz-tema', t) } catch { /* sin localStorage: no pasa nada */ }
  await setMeta('tema', t)
}

export function temaInicial() {
  try { const t = localStorage.getItem('desliz-tema') as Tema | null; if (t) aplicarTema(t) } catch { /* nada */ }
}

export async function temaDeLaBase() {
  const t = await getMeta<Tema>('tema', 'oscuro')
  aplicarTema(t)
  try { localStorage.setItem('desliz-tema', t) } catch { /* nada */ }
}
