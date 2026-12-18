// Importador de lotes v4/v4.1: .zip (carpeta con lote.yml) o ventana .md suelta.
// Reglas: una ventana inválida NO tumba el lote (se reporta); no se borra nada; reimportar actualiza el contenido
// y conserva el historial (avance, eventos, ítems FSRS viven en otras tablas).
import { unzipSync, strFromU8 } from 'fflate'
import { load as yamlLoad } from 'js-yaml'
import { db, type ExperimentoRow, type ItemRow } from './db'
import { loteYmlSchema, parsearVentana, type Ventana } from './ventana'

export interface ReporteLote {
  ok: boolean
  lote: string | null
  ventanas: number
  items: number
  invalidas: { nombre: string; errores: string[] }[]
  avisos: string[]
  errores: string[]
}

const MIME: Record<string, string> = { html: 'text/html', mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', ogg: 'audio/ogg', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml' }
const vacio = (): ReporteLote => ({ ok: false, lote: null, ventanas: 0, items: 0, invalidas: [], avisos: [], errores: [] })

// js-yaml 5 sigue YAML 1.2: 'no' es texto. El parser de ventanas ya maneja ambos casos.
function leerYaml(t: string): unknown { return yamlLoad(t) }

/** Normaliza rutas del zip: quita carpeta contenedora común y entradas basura. */
function normalizar(archivos: Record<string, Uint8Array>): Map<string, Uint8Array> {
  const rutas = Object.keys(archivos).filter((r) => !r.endsWith('/') && !r.startsWith('__MACOSX/') && !r.split('/').pop()!.startsWith('._'))
  let prefijo = ''
  if (!rutas.includes('lote.yml')) {
    const cand = rutas.find((r) => r.endsWith('/lote.yml') && r.split('/').length === 2)
    if (cand) prefijo = cand.slice(0, cand.length - 'lote.yml'.length)
  }
  const m = new Map<string, Uint8Array>()
  for (const r of rutas) if (r.startsWith(prefijo)) m.set(r.slice(prefijo.length), archivos[r])
  return m
}

export async function importarZip(buf: ArrayBuffer): Promise<ReporteLote> {
  let crudo: Record<string, Uint8Array>
  try { crudo = unzipSync(new Uint8Array(buf)) } catch { const r = vacio(); r.errores.push('No se pudo abrir el .zip'); return r }
  return importarArchivos(normalizar(crudo))
}

export async function importarArchivos(files: Map<string, Uint8Array>): Promise<ReporteLote> {
  const rep = vacio()
  const ly = files.get('lote.yml')
  if (!ly) { rep.errores.push('Falta lote.yml'); return rep }
  let manif
  try {
    const r = loteYmlSchema.safeParse(leerYaml(strFromU8(ly)))
    if (!r.success) { rep.errores.push(...r.error.issues.map((i) => `lote.yml · ${i.path.map(String).join('.') || '(raíz)'}: ${i.message}`)); return rep }
    manif = r.data
  } catch (e) { rep.errores.push(`lote.yml no es YAML válido: ${(e as Error).message}`); return rep }
  rep.lote = manif.lote

  const rutas = new Set(files.keys())
  const ctx = { experimento: !!manif.experimento, archivos: rutas }
  const ventanas: Ventana[] = []
  const nombres = [...rutas].filter((r) => /^ventanas\/[^/]+\.md$/.test(r)).sort()
  if (!nombres.length) rep.errores.push('El lote no tiene ventanas/*.md')
  for (const n of nombres) {
    const res = parsearVentana(strFromU8(files.get(n)!), n, ctx)
    if (res.ok) { ventanas.push(res.ventana); rep.avisos.push(...res.avisos) } else rep.invalidas.push({ nombre: n, errores: res.errores })
  }
  // Reglas de conjunto (como el validador): id repetido, ventana que lote.yml no lista, ítem repetido.
  const listadas = new Set(manif.fases.flatMap((f) => f.ventanas))
  const vistos = new Set<string>()
  const itemsVistos = new Set<string>()
  for (const v of [...ventanas]) {
    const errs: string[] = []
    if (vistos.has(v.id)) errs.push(`id de ventana repetido: ${v.id}`)
    else if (manif.experimento && !listadas.has(v.id)) errs.push(`${v.id} no está en lote.yml`)
    for (const r of v.recall) if (itemsVistos.has(r.id)) errs.push(`${v.id}:${r.id}: id de ítem repetido`)
    if (errs.length) { rep.invalidas.push({ nombre: `ventanas/${v.id}`, errores: errs }); ventanas.splice(ventanas.indexOf(v), 1); continue }
    vistos.add(v.id)
    for (const r of v.recall) itemsVistos.add(r.id)
  }
  for (const id of listadas) if (!vistos.has(id)) rep.invalidas.push({ nombre: 'lote.yml', errores: [`lote.yml lista ${id} pero no hay ventana válida`] })
  if (!ventanas.length) { rep.errores.push('Ninguna ventana válida'); return rep }

  const protoNombre = manif.experimento?.protocolo
  const protoMd = protoNombre && files.has(protoNombre) ? strFromU8(files.get(protoNombre)!) : null
  const ahora = Date.now()

  await db.transaction('rw', [db.ventanas, db.items, db.assets, db.lotes, db.experimentos], async () => {
    // assets (labs y audio)
    for (const [ruta, bytes] of files) {
      if (!/^(labs|audio)\//.test(ruta)) continue
      const ext = ruta.split('.').pop()!.toLowerCase()
      await db.assets.put({ ruta, blob: new Blob([bytes.slice().buffer as ArrayBuffer], { type: MIME[ext] ?? 'application/octet-stream' }), mime: MIME[ext] ?? '', lote: manif.lote })
    }
    // ventanas + ítems (se conserva el historial FSRS de ítems ya existentes)
    for (const v of ventanas) {
      await db.ventanas.put({ id: v.id, curso: v.curso, fase: v.fase ?? null, orden: v.orden, experimento: manif.experimento?.id ?? null, lote: manif.lote, importada_en: ahora, data: v })
      for (const r of v.recall) {
        const id = `${v.id}/${r.id}`
        const previo = await db.items.get(id)
        const fila: ItemRow = previo
          ? { ...previo, concepto: r.concepto, nivel: r.nivel, fuente: r.fuente, data: r }
          : { id, ventana: v.id, concepto: r.concepto, nivel: r.nivel, fuente: r.fuente, proxima: null, fsrs: null, historial: [], programado_ts: null, data: r }
        await db.items.put(fila)
        rep.items++
      }
    }
    await db.lotes.put({ lote: manif.lote, version_formato: manif.version_formato ?? '', creado: manif.creado ?? '', importado_en: ahora, experimento: manif.experimento?.id ?? null, ventanas: ventanas.length, avisos: rep.avisos })

    // fusión del experimento por id (unión de ventanas; pendientes que ya llegan se quitan)
    if (manif.experimento) {
      const e = manif.experimento
      const ex = await db.experimentos.get(e.id)
      const fases = new Map((ex?.fases ?? []).map((f) => [f.id, { ...f }]))
      for (const f of manif.fases) {
        const prev = fases.get(f.id)
        fases.set(f.id, { id: f.id, dia: f.dia, titulo: f.titulo, ventanas: [...new Set([...(prev?.ventanas ?? []), ...f.ventanas])] })
      }
      const pend = new Map((ex?.pendientes ?? []).map((p) => [p.id, p]))
      for (const p of manif.pendientes) pend.set(p.id, p)
      for (const id of fases.keys()) pend.delete(id)
      const cursos = new Map((ex?.cursos ?? []).map((c) => [c.id, c]))
      for (const c of manif.cursos) cursos.set(c.id, c)
      const fila: ExperimentoRow = {
        id: e.id, titulo: e.titulo, inicio: e.inicio,
        protocolo: protoNombre ?? ex?.protocolo ?? null, protocolo_md: protoMd ?? ex?.protocolo_md ?? null,
        dia1: ex?.dia1 ?? null, adelantadas: ex?.adelantadas ?? {},
        cursos: [...cursos.values()], fases: [...fases.values()], pendientes: [...pend.values()],
        lotes: [...new Set([...(ex?.lotes ?? []), manif.lote])],
      }
      await db.experimentos.put(fila)
    }
  })
  rep.ventanas = ventanas.length
  rep.ok = true
  return rep
}

/** Ventana .md suelta (sin lote.yml): se importa sin experimento. */
export async function importarMd(texto: string, nombre: string): Promise<ReporteLote> {
  const rep = vacio()
  const res = parsearVentana(texto, nombre, { experimento: false, archivos: new Set() })
  if (!res.ok) { rep.invalidas.push({ nombre, errores: res.errores }); rep.errores.push('Ventana inválida'); return rep }
  const v = res.ventana
  await db.ventanas.put({ id: v.id, curso: v.curso, fase: v.fase ?? null, orden: v.orden, experimento: null, lote: 'suelta', importada_en: Date.now(), data: v })
  for (const r of v.recall) {
    const id = `${v.id}/${r.id}`
    const previo = await db.items.get(id)
    await db.items.put(previo ? { ...previo, concepto: r.concepto, nivel: r.nivel, fuente: r.fuente, data: r } : { id, ventana: v.id, concepto: r.concepto, nivel: r.nivel, fuente: r.fuente, proxima: null, fsrs: null, historial: [], programado_ts: null, data: r })
    rep.items++
  }
  rep.lote = 'suelta'; rep.ventanas = 1; rep.avisos = [...res.avisos, 'Ventana suelta guardada: solo se muestra dentro de un lote con experimento.']; rep.ok = true
  return rep
}

export async function importarArchivo(f: File): Promise<ReporteLote> {
  if (/\.zip$/i.test(f.name)) return importarZip(await f.arrayBuffer())
  if (/\.md$/i.test(f.name)) return importarMd(await f.text(), f.name)
  const r = vacio(); r.errores.push('Formato no soportado (usa .zip o .md)'); return r
}

export interface EntradaIndice { lote: string; archivo: string; creado?: string }
/** Lee public/lotes/indice.json (mismo origen, sin caché) y devuelve los lotes aún no importados. */
export async function buscarLotes(base: string): Promise<{ nuevos: EntradaIndice[]; todos: EntradaIndice[] }> {
  const r = await fetch(`${base}lotes/indice.json`, { cache: 'no-store' })
  if (!r.ok) throw new Error(`indice.json: HTTP ${r.status}`)
  const todos = (await r.json()) as EntradaIndice[]
  const ya = new Set((await db.lotes.toArray()).map((l) => l.lote))
  return { nuevos: todos.filter((e) => !ya.has(e.lote)), todos }
}
export async function importarDeIndice(base: string, e: EntradaIndice): Promise<ReporteLote> {
  const r = await fetch(`${base}lotes/${e.archivo}`, { cache: 'no-store' })
  if (!r.ok) { const x = vacio(); x.errores.push(`${e.archivo}: HTTP ${r.status}`); return x }
  return importarZip(await r.arrayBuffer())
}
