// Ventanas (SPEC v4 §1 y v4.1 §2): tipos, lectura de un .md y validación.
// Las reglas de validación son un port de tools/validar_lote.py (la referencia), con zod para las formas.
// Un .md = front matter YAML + bloques `:::tipo {#id atributos}` … `:::`.
import { load as yamlLoad } from 'js-yaml'
import { z } from 'zod'
import { sanearSvg } from './sanear'

export const TIPOS_BLOQUE = ['texto', 'diagrama', 'audio', 'prediccion', 'ejemplo', 'problema', 'producir', 'ingles', 'item', 'lab'] as const
export type TipoBloque = (typeof TIPOS_BLOQUE)[number]
const ESTRUCTURADOS = new Set<TipoBloque>(['audio', 'prediccion', 'ejemplo', 'problema', 'producir', 'ingles', 'item', 'lab'])
export const CLASES = ['correcta', 'par_cruzado', 'concepto', 'signo', 'unidad', 'no_se'] as const
export type Clase = (typeof CLASES)[number]
export const NIVELES = ['recordar', 'aplicar', 'deducir'] as const
export type Nivel = (typeof NIVELES)[number]

// ---------- tipos del modelo ----------
export interface Opcionado { opciones: string[]; correcta: number; clases?: Clase[]; explica?: string }

export interface Recall extends Partial<Opcionado> {
  id: string
  concepto: string
  fuente: string
  nivel: Nivel
  tipo?: 'opcion' | 'abierta'
  pregunta: string
  respuesta?: string
  criterios?: string[]
}

export interface Bloque {
  id: string
  tipo: TipoBloque
  cond: Record<string, string> // etiqueta del experimento (no filtra: solo se registra)
  reloj?: number
  pasos?: number
  palabras: number // calculadas al importar
  esperado_s: number
  md?: string // texto
  svg?: string // diagrama, ya sanitizado y con ids prefijados
  d?: Record<string, unknown> // cuerpo YAML de los bloques estructurados
}

export interface Ventana {
  id: string
  curso: string
  fase?: string
  orden: number
  tipo?: 'leccion' | 'practica' | 'test' | 'lab'
  momento?: 'pre' | 'post' | 'retest'
  titulo: string
  area: string
  conceptos: string[]
  prerequisitos: string[]
  dificultad: number
  tiempo_esperado_seg: number
  objetivo: string
  cond: Record<string, string>
  sigue?: string
  umbral_dominio: number
  senales_clave: string[]
  recall: Recall[]
  bloques: Bloque[]
}

// ---------- esquemas zod ----------
const reCond = z.record(z.string(), z.coerce.string())

const recallSchema = z.object({
  id: z.string().min(1),
  concepto: z.string().min(1),
  fuente: z.string().min(1),
  nivel: z.enum(NIVELES),
  tipo: z.enum(['opcion', 'abierta']).optional(),
  pregunta: z.string().min(1),
  opciones: z.array(z.string()).optional(),
  correcta: z.number().int().optional(),
  clases: z.array(z.enum(CLASES)).optional(),
  explica: z.string().optional(),
  respuesta: z.string().optional(),
  criterios: z.array(z.string()).optional(),
})

export const frontMatterSchema = z.object({
  id: z.string().min(1),
  curso: z.string().min(1),
  fase: z.string().optional(),
  orden: z.number(),
  tipo: z.enum(['leccion', 'practica', 'test', 'lab']).optional(),
  momento: z.enum(['pre', 'post', 'retest']).optional(),
  titulo: z.string().min(1),
  area: z.string().min(1),
  conceptos: z.array(z.string()).default([]),
  prerequisitos: z.array(z.string()).default([]),
  dificultad: z.number().int().min(1).max(5),
  tiempo_esperado_seg: z.number().positive(),
  objetivo: z.string().min(1),
  cond: reCond.default({}),
  sigue: z.string().optional(),
  evaluacion: z.object({
    umbral_dominio: z.number().min(0).max(1).default(0.8),
    señales_clave: z.array(z.string()).default([]),
    recall: z.array(recallSchema).default([]),
  }),
})

const nivelReq = z.enum(NIVELES)
const opcionesCampos = { opciones: z.array(z.string()).optional(), correcta: z.number().int().optional(), clases: z.array(z.enum(CLASES)).optional() }
const cuerpoSchemas: Partial<Record<TipoBloque, z.ZodType>> = {
  prediccion: z.object({ momento: z.enum(['antes', 'despues']), concepto: z.string().optional(), nivel: nivelReq, pregunta: z.string().min(1), explica: z.string().optional(), ...opcionesCampos }),
  item: z.object({ concepto: z.string().optional(), nivel: nivelReq, retro: z.union([z.string(), z.boolean()]).optional(), pregunta: z.string().min(1), explica: z.string().optional(), ...opcionesCampos }),
  ejemplo: z.object({ enunciado: z.string().optional(), pasos: z.array(z.string()).min(1, 'ejemplo sin pasos') }),
  problema: z.object({
    concepto: z.string().optional(), nivel: z.string().optional(), enunciado: z.string(), pistas: z.array(z.string()).default([]), solucion: z.string(),
    autocalificar: z.union([z.literal('tres'), z.object({ escala: z.number().int().positive() })]),
  }),
  producir: z.object({ concepto: z.string().optional(), consigna: z.string().min(1), criterios: z.array(z.string()).default([]) }),
  ingles: z.object({
    concepto: z.string().optional(), modo: z.enum(['elegir', 'escribir']), enunciado: z.string(), explica: z.string().optional(), modelo: z.string().optional(), ...opcionesCampos,
  }),
  lab: z.object({ src: z.string().min(1), escenario: z.string().optional(), reloj: z.number().nonnegative().optional(), pistas: z.boolean().optional() }),
  audio: z.object({ src: z.string().optional(), transcripcion: z.string().min(1, 'audio sin transcripción') }),
}

// ---------- utilidades ----------
// Igual que el validador: quita marcas de markdown y cuenta "palabras" que tengan al menos una letra o dígito.
export function contarPalabras(md: string): number {
  const t = md.replace(/[*_`>#-]/g, ' ')
  return t.split(/\s+/).filter((w) => /[\p{L}\p{N}_]/u.test(w)).length
}

function erroresOpciones(d: { opciones?: string[]; correcta?: number; clases?: Clase[] }, donde: string): string[] {
  const { opciones: op, correcta: c, clases: cl } = d
  if (!Array.isArray(op) || op.length < 2) return [`${donde}: opciones inválidas`]
  const errs: string[] = []
  if (typeof c !== 'number' || c < 0 || c >= op.length) { errs.push(`${donde}: correcta fuera de rango`); return errs }
  if (cl) {
    if (cl.length !== op.length) errs.push(`${donde}: clases ≠ opciones`)
    else if (cl[c] !== 'correcta' || cl.filter((x) => x === 'correcta').length !== 1) errs.push(`${donde}: clase 'correcta' mal puesta`)
    if (cl.includes('no_se') && cl[cl.length - 1] !== 'no_se') errs.push(`${donde}: 'no_se' debe ir al final`)
  }
  return errs
}

const reBloque = /^:::(\w+)\s*\{#([\w-]+)([^}]*)\}\s*$/
interface BloqueCrudo { tipo: string; id: string; attrs: Record<string, string>; cuerpo: string }

export function leerVentanaMd(texto: string): { fm: unknown; bloques: BloqueCrudo[] } {
  const s = texto.replace(/\r\n?/g, '\n')
  const m = s.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/)
  if (!m) throw new Error('sin front matter')
  const fm = yamlLoad(m[1])
  const bloques: BloqueCrudo[] = []
  let actual: (BloqueCrudo & { lineas: string[] }) | null = null
  for (const linea of m[2].split('\n')) {
    const mb = linea.match(reBloque)
    if (mb && actual === null) {
      const attrs: Record<string, string> = {}
      for (const a of mb[3].matchAll(/(\w+)=(?:"([^"]*)"|(\S+))/g)) attrs[a[1]] = a[2] ?? a[3]
      actual = { tipo: mb[1], id: mb[2], attrs, cuerpo: '', lineas: [] }
    } else if (linea.trim() === ':::' && actual !== null) {
      const { lineas, ...resto } = actual
      bloques.push({ ...resto, cuerpo: lineas.join('\n').replace(/^\n+|\n+$/g, '') })
      actual = null
    } else if (actual !== null) actual.lineas.push(linea)
    else if (linea.trim()) throw new Error(`texto fuera de bloque: ${JSON.stringify(linea.slice(0, 60))}`)
  }
  if (actual !== null) throw new Error(`bloque sin cerrar: ${actual.id}`)
  return { fm, bloques }
}

export function parsearCond(s: string | undefined): Record<string, string> {
  const out: Record<string, string> = {}
  for (const par of (s ?? '').split(',')) {
    const i = par.indexOf(':')
    if (i > 0) out[par.slice(0, i).trim()] = par.slice(i + 1).trim()
  }
  return out
}

export interface ContextoValidacion {
  experimento: boolean // el lote declara experimento: entonces fase y tipo son obligatorios (como en v4.1)
  archivos: Set<string> // rutas dentro del lote, para comprobar lab.src y audio.src
}
export type ResultadoVentana = { ok: true; ventana: Ventana; avisos: string[] } | { ok: false; errores: string[] }

export function parsearVentana(texto: string, nombre: string, ctx: ContextoValidacion): ResultadoVentana {
  const errores: string[] = []
  const avisos: string[] = []
  let crudo
  try { crudo = leerVentanaMd(texto) } catch (e) { return { ok: false, errores: [`${nombre}: ${(e as Error).message}`] } }

  const fmR = frontMatterSchema.safeParse(crudo.fm)
  if (!fmR.success) {
    return { ok: false, errores: fmR.error.issues.map((i) => `${nombre}: front matter · ${i.path.map(String).join('.') || '(raíz)'}: ${i.message}`) }
  }
  const fm = fmR.data
  const vid = fm.id
  if (ctx.experimento) {
    if (!fm.fase) errores.push(`${nombre}: falta 'fase' en front matter`)
    if (!fm.tipo) errores.push(`${nombre}: falta 'tipo' en front matter`)
  }

  const ids = crudo.bloques.map((b) => b.id)
  if (ids.length !== new Set(ids).size) errores.push(`${nombre}: ids de bloque repetidos`)

  const bloques: Bloque[] = []
  const n = crudo.bloques.length
  for (const b of crudo.bloques) {
    const donde = `${vid}#${b.id}`
    if (!(TIPOS_BLOQUE as readonly string[]).includes(b.tipo)) { errores.push(`${donde}: tipo desconocido ${b.tipo}`); continue }
    const tipo = b.tipo as TipoBloque
    const base: Bloque = {
      id: b.id, tipo, cond: parsearCond(b.attrs.cond), palabras: 0, esperado_s: fm.tiempo_esperado_seg / n,
    }
    if (b.attrs.reloj !== undefined) base.reloj = Number(b.attrs.reloj)
    if (b.attrs.pasos !== undefined) base.pasos = Number(b.attrs.pasos)

    if (ESTRUCTURADOS.has(tipo)) {
      let d: unknown
      try { d = yamlLoad(b.cuerpo) ?? {} } catch (e) { errores.push(`${donde}: YAML inválido: ${(e as Error).message.split('\n')[0]}`); continue }
      const r = cuerpoSchemas[tipo]!.safeParse(d)
      if (!r.success) { for (const i of r.error.issues) errores.push(`${donde}: ${i.path.map(String).join('.') || ''} ${i.message}`.replace(/\s+/g, ' ').trim()); continue }
      const dd = r.data as Record<string, unknown>
      if (tipo === 'prediccion' || tipo === 'item') errores.push(...erroresOpciones(dd, donde))
      if (tipo === 'ingles' && dd.modo === 'elegir') errores.push(...erroresOpciones(dd, donde))
      if (tipo === 'ingles' && dd.modo === 'escribir' && !dd.modelo) errores.push(`${donde}: falta modelo`)
      if (tipo === 'lab' && !ctx.archivos.has(String(dd.src))) errores.push(`${donde}: no existe ${dd.src}`)
      if (tipo === 'audio' && dd.src && !ctx.archivos.has(String(dd.src))) avisos.push(`${donde}: falta ${dd.src} (se usará la voz del iPhone)`)
      base.d = dd
      // Palabras por bloque estructurado: lo que se lee (enunciado, pregunta, consigna, transcripción…).
      base.palabras = contarPalabras([dd.enunciado, dd.pregunta, dd.consigna, dd.transcripcion, ...((dd.pasos as string[]) ?? [])].filter(Boolean).join(' '))
    } else if (tipo === 'texto') {
      const p = contarPalabras(b.cuerpo)
      base.md = b.cuerpo
      base.palabras = p
      base.esperado_s = p / 3 // v4.1 §4: palabras ÷ 3 s
      if (p > 200) errores.push(`${donde}: ${p} palabras (> 200)`)
      else if (p > 110) avisos.push(`${donde}: bloque largo (${p} palabras)`)
    } else if (tipo === 'diagrama') {
      const s = sanearSvg(b.cuerpo, `${vid}-${b.id}-`)
      if (!s.ok) { errores.push(`${donde}: SVG inválido: ${s.error}`); continue }
      for (const a of s.avisos) avisos.push(`${donde}: ${a}`)
      if (base.pasos && JSON.stringify(s.pasosEncontrados) !== JSON.stringify(Array.from({ length: base.pasos }, (_, i) => `p${i + 1}`))) {
        errores.push(`${donde}: pasos=${base.pasos} pero grupos [${s.pasosEncontrados.join(', ')}]`)
      }
      if (s.anchoViewBox !== '360') avisos.push(`${donde}: ancho de viewBox distinto de 360`)
      base.svg = s.svg
    }
    bloques.push(base)
  }

  for (const k of fm.evaluacion.señales_clave) if (!ids.includes(k)) errores.push(`${vid}: señal clave ${k} no existe`)
  const recallIds = new Set<string>()
  for (const it of fm.evaluacion.recall) {
    const donde = `${vid}:${it.id}`
    if (recallIds.has(it.id)) errores.push(`${donde}: id de ítem repetido`)
    recallIds.add(it.id)
    if (!ids.includes(it.fuente)) errores.push(`${donde}: fuente ${it.fuente} no existe`)
    if (it.tipo === 'abierta') { if (!it.respuesta) errores.push(`${donde}: abierta sin respuesta`) }
    else errores.push(...erroresOpciones(it, donde))
  }

  if (errores.length) return { ok: false, errores }
  const { evaluacion, ...resto } = fm
  const ventana: Ventana = {
    ...resto,
    umbral_dominio: evaluacion.umbral_dominio,
    senales_clave: evaluacion.señales_clave,
    recall: evaluacion.recall as Recall[],
    bloques,
  }
  return { ok: true, ventana, avisos }
}

// ---------- lote.yml ----------
const fechaStr = z.preprocess((v) => (v instanceof Date ? v.toISOString().slice(0, 10) : v), z.string())
export const loteYmlSchema = z.object({
  lote: z.string().min(1),
  version_formato: z.coerce.string().optional(),
  creado: fechaStr.optional(),
  experimento: z.object({
    id: z.string().min(1), titulo: z.string(), protocolo: z.string().optional(), inicio: z.string().default('primer_uso'),
  }).optional(),
  cursos: z.array(z.object({ id: z.string().min(1), titulo: z.string(), area: z.string().optional(), meta: z.string().optional(), prerequisitos: z.array(z.string()).default([]) })).default([]),
  fases: z.array(z.object({ id: z.string().min(1), dia: z.number().int().positive(), titulo: z.string(), ventanas: z.array(z.string()).default([]) })).default([]),
  pendientes: z.array(z.object({ id: z.string().min(1), dia: z.number().int().positive(), titulo: z.string() })).default([]),
  assets: z.object({ labs: z.array(z.string()).default([]), audio: z.array(z.string()).default([]) }).partial().optional(),
})
export type LoteYml = z.infer<typeof loteYmlSchema>
