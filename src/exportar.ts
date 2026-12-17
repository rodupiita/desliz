// Respaldo: un .json con TODAS las tablas (SPEC §10). Es la única copia fuera del iPhone.
import { db, setMeta } from './db'

export async function armarRespaldo(prefijo = 'desliz-respaldo'): Promise<File> {
  const tablas = {
    cards: await db.cards.toArray(),
    sessions: await db.sessions.toArray(),
    events: await db.events.toArray(),
    arms: await db.arms.toArray(),
    progress: await db.progress.toArray(),
    daily: await db.daily.toArray(),
    meta: await db.meta.toArray(),
  }
  const json = JSON.stringify({ app: 'desliz', formato: 1, exportado: new Date().toISOString(), tablas })
  const d = new Date()
  const fecha = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}-${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}`
  return new File([json], `${prefijo}-${fecha}.json`, { type: 'application/json' })
}

// En iPhone abre la hoja de Compartir ("Guardar en Archivos", AirDrop, etc.). En compu, descarga el archivo.
export async function entregarRespaldo(file: File): Promise<'compartido' | 'descargado' | 'cancelado'> {
  try {
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: 'Respaldo de Desliz' })
      await setMeta('ultimo-export', Date.now())
      return 'compartido'
    }
  } catch (e) {
    if ((e as Error).name === 'AbortError') return 'cancelado'
  }
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  await setMeta('ultimo-export', Date.now())
  return 'descargado'
}
