// Ajustes: importar lote y exportar respaldo (SPEC §4 y §10).
import { useEffect, useState } from 'react'
import { db, getMeta, pedirPersistencia } from './db'
import { armarRespaldo, entregarRespaldo } from './exportar'
import { importarLote, type ResultadoImport } from './lote'
import { restaurar, validarRespaldo, type Respaldo } from './restaurar'
import * as motor from './motor'
import { aplicarTema, guardarTema, TEMAS, temaActual, type Tema } from './tema'
import type { ModoPreguntas } from './db'

export function Ajustes({ cerrar, alImportar }: { cerrar: () => void; alImportar: () => void }) {
  const [texto, setTexto] = useState('')
  const [res, setRes] = useState<ResultadoImport | null>(null)
  const [stats, setStats] = useState<{ cartas: number; eventos: number; sesiones: number; persistente: boolean; ultimoExport: number | null } | null>(null)
  const [respaldo, setRespaldo] = useState<File | null>(null)
  const [msgExport, setMsgExport] = useState('')
  const [preguntas, setPreguntas] = useState<ModoPreguntas>(motor.getModoPreguntas())
  const [tema, setTema] = useState<Tema>(temaActual())
  // Restaurar: archivo validado + respaldo automático de lo actual, listos antes de confirmar.
  const [rest, setRest] = useState<{ respaldo: Respaldo; nombre: string; previo: File } | null>(null)
  const [restErr, setRestErr] = useState<string[] | null>(null)
  const [restMsg, setRestMsg] = useState('')

  async function elegirRespaldo(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    e.target.value = ''
    setRest(null); setRestErr(null); setRestMsg('')
    if (!f) return
    const v = validarRespaldo(await f.text())
    if (!v.ok) { setRestErr(v.errores); return }
    setRest({ respaldo: v.respaldo, nombre: f.name, previo: await armarRespaldo('desliz-antes-de-restaurar') })
  }

  async function confirmarRestaurar() {
    if (!rest) return
    // 1) Primero se guarda lo que hay ahora en el teléfono. Si cancelas ese guardado, no se restaura nada.
    const r = await entregarRespaldo(rest.previo)
    if (r === 'cancelado') { setRestMsg('No se restauró nada: primero hay que guardar el respaldo automático de lo actual.'); return }
    // 2) Reemplazar todas las tablas y recargar la app.
    await restaurar(rest.respaldo)
    setRestMsg('Restaurado ✓ Recargando…')
    setTimeout(() => location.reload(), 600)
  }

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
    if (/^\s*\{\s*"app"\s*:\s*"desliz"/.test(contenido)) {
      setRes({ ok: false, importadas: 0, actualizadas: 0, invalidas: [], error: 'Esto es un respaldo, no un lote. Usa "Restaurar desde respaldo" más abajo.' })
      return
    }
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
        <h2>Tema</h2>
        <div className="segmentos">
          {TEMAS.map(([v, t]) => (
            <button key={v} className={tema === v ? 'activo' : ''} onClick={() => { setTema(v); aplicarTema(v); guardarTema(v) }}>{t}</button>
          ))}
        </div>
      </section>

      <section>
        <h2>Preguntas</h2>
        <div className="segmentos">
          {([['siempre', 'Siempre'], ['clave', 'Solo clave'], ['nunca', 'Nunca']] as const).map(([v, t]) => (
            <button key={v} className={preguntas === v ? 'activo' : ''} onClick={() => cambiarPreguntas(v)}>{t}</button>
          ))}
        </div>
        <p className="tenue">
          {preguntas === 'siempre' && 'Toda pregunta hay que contestarla para avanzar (o usar Otro carril / Me aburre).'}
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
        <h2>Exportar todo</h2>
        <p className="tenue">Tus datos viven solo en este iPhone. Exporta cada semana y guarda el archivo en iCloud Drive.</p>
        {!respaldo ? (
          <button className="primario" onClick={async () => { setRespaldo(await armarRespaldo()); setMsgExport('') }}>Exportar todo (JSON)</button>
        ) : (
          <button className="primario" onClick={async () => {
            const r = await entregarRespaldo(respaldo)
            setMsgExport(r === 'cancelado' ? 'Cancelado.' : 'Listo ✓')
            if (r !== 'cancelado') { setRespaldo(null); cargarStats() }
          }}>Guardar {respaldo.name} ({Math.ceil(respaldo.size / 1024)} KB)</button>
        )}
        {msgExport && <p className="tenue">{msgExport}</p>}
      </section>

      <section>
        <h2>Restaurar desde respaldo</h2>
        <p className="tenue">Reemplaza <strong>todo</strong> lo que hay en este teléfono por el contenido del archivo. Antes, se guarda un respaldo automático de lo actual.</p>
        <label className="boton">Elegir respaldo .json<input type="file" accept=".json,application/json" onChange={elegirRespaldo} hidden /></label>
        {restErr && (
          <div className="resultado error">
            <p><strong>Archivo inválido. No se cambió nada.</strong></p>
            {restErr.map((x, i) => <p key={i} className="tenue">✗ {x}</p>)}
          </div>
        )}
        {rest && (
          <div className="resultado">
            <p><strong>{rest.nombre}</strong> · exportado {new Date(rest.respaldo.exportado).toLocaleString('es-MX')}</p>
            <p className="tenue">{rest.respaldo.tablas.cards.length} cartas · {rest.respaldo.tablas.events.length} eventos · {rest.respaldo.tablas.sessions.length} sesiones</p>
            <p>¿Reemplazar todo lo de este teléfono con este respaldo? Primero se guardará <em>{rest.previo.name}</em>.</p>
            <div className="fila">
              <button className="primario peligro" onClick={confirmarRestaurar}>Sí, guardar lo actual y restaurar</button>
              <button className="boton" onClick={() => setRest(null)}>Cancelar</button>
            </div>
          </div>
        )}
        {restMsg && <p className="tenue">{restMsg}</p>}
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
