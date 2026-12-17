// Ajustes: importar lote y exportar respaldo (SPEC §4 y §10).
import { useEffect, useState } from 'react'
import { db, getMeta, pedirPersistencia } from './db'
import { armarRespaldo, entregarRespaldo } from './exportar'
import { importarLote, type ResultadoImport } from './lote'
import * as motor from './motor'
import type { ModoPreguntas } from './db'

export function Ajustes({ cerrar, alImportar }: { cerrar: () => void; alImportar: () => void }) {
  const [texto, setTexto] = useState('')
  const [res, setRes] = useState<ResultadoImport | null>(null)
  const [stats, setStats] = useState<{ cartas: number; eventos: number; sesiones: number; persistente: boolean; ultimoExport: number | null } | null>(null)
  const [respaldo, setRespaldo] = useState<File | null>(null)
  const [msgExport, setMsgExport] = useState('')
  const [preguntas, setPreguntas] = useState<ModoPreguntas>(motor.getModoPreguntas())

  async function cambiarPreguntas(m: ModoPreguntas) {
    setPreguntas(m)
    await motor.setModoPreguntas(m)
    alImportar() // refresca la carta actual con el nuevo modo
  }

  async function cargarStats() {
    setStats({
      cartas: await db.cards.count(),
      eventos: await db.events.count(),
      sesiones: await db.sessions.count(),
      persistente: await pedirPersistencia(),
      ultimoExport: await getMeta<number | null>('ultimo-export', null),
    })
  }
  useEffect(() => { cargarStats() }, [])

  async function importar(contenido: string) {
    const r = await importarLote(contenido)
    setRes(r)
    if (r.ok) { setTexto(''); alImportar(); cargarStats() }
  }

  async function elegirArchivo(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    if (f) await importar(await f.text())
    e.target.value = ''
  }

  return (
    <div className="ajustes">
      <header>
        <h1>Ajustes</h1>
        <button className="cerrar" onClick={cerrar} aria-label="Cerrar">✕</button>
      </header>

      <section>
        <h2>Preguntas</h2>
        <div className="segmentos">
          {([['siempre', 'Siempre'], ['clave', 'Solo clave'], ['nunca', 'Nunca']] as const).map(([v, t]) => (
            <button key={v} className={preguntas === v ? 'activo' : ''} onClick={() => cambiarPreguntas(v)}>{t}</button>
          ))}
        </div>
        <p className="tenue">
          {preguntas === 'siempre' && 'Toda pregunta hay que contestarla para avanzar (o usar ⇄ / 😴).'}
          {preguntas === 'clave' && 'Solo bloquean las clave: predicción, abiertas o marcadas como clave. Las demás van plegadas y son opcionales.'}
          {preguntas === 'nunca' && 'Ninguna pregunta bloquea; todas van plegadas y son opcionales.'}
        </p>
      </section>

      <section>
        <h2>Importar lote</h2>
        <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={5} placeholder="Pega aquí el JSON del lote…" />
        <div className="fila">
          <button className="primario" disabled={!texto.trim()} onClick={() => importar(texto)}>Importar texto</button>
          <label className="boton">Elegir archivo .json<input type="file" accept=".json,application/json" onChange={elegirArchivo} hidden /></label>
        </div>
        {res && (
          <div className={`resultado ${res.ok ? '' : 'error'}`}>
            {res.ok ? (
              <>
                <p>Lote {res.lote ?? '¿?'}: <strong>{res.importadas}</strong> nuevas, <strong>{res.actualizadas}</strong> actualizadas, <strong>{res.invalidas.length}</strong> inválidas.</p>
                {res.invalidas.map((x) => <p key={x.id} className="tenue">✗ {x.id}: {x.error}</p>)}
              </>
            ) : <p>{res.error}</p>}
          </div>
        )}
      </section>

      <section>
        <h2>Respaldo</h2>
        <p className="tenue">Tus datos viven solo en este iPhone. Exporta cada semana y guarda el archivo en iCloud Drive.</p>
        {!respaldo ? (
          <button className="primario" onClick={async () => { setRespaldo(await armarRespaldo()); setMsgExport('') }}>Preparar respaldo</button>
        ) : (
          <button className="primario" onClick={async () => {
            const r = await entregarRespaldo(respaldo)
            setMsgExport(r === 'cancelado' ? 'Cancelado.' : 'Listo ✓')
            if (r !== 'cancelado') { setRespaldo(null); cargarStats() }
          }}>Guardar {respaldo.name} ({Math.ceil(respaldo.size / 1024)} KB)</button>
        )}
        {msgExport && <p className="tenue">{msgExport}</p>}
      </section>

      {stats && (
        <section className="tenue">
          <p>{stats.cartas} cartas · {stats.eventos} eventos · {stats.sesiones} sesiones</p>
          <p>Último respaldo: {stats.ultimoExport ? new Date(stats.ultimoExport).toLocaleString('es-MX') : 'nunca'}</p>
          <p>Almacenamiento protegido: {stats.persistente ? 'sí' : 'no (instala desde el ícono para protegerlo)'}</p>
        </section>
      )}
    </div>
  )
}
