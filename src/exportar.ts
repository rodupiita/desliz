// Respaldo: un .json con TODAS las tablas (SPEC §10). Es la única copia fuera del iPhone.
import { db, setMeta } from './db'

export async function armarRespaldo(): Promise<File> {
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
  const fecha = new Date().toISOString().slice(0, 10)
  return new File([json], `desliz-respaldo-${fecha}.json`, { type: 'application/json' })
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
