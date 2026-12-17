// Validar e importar lotes de cartas (SPEC §6 y §10).
// zod revisa que cada carta tenga la forma correcta. Una carta inválida se salta y se reporta;
// no tumba la importación. Un id repetido actualiza la carta y conserva su historial (los eventos viven aparte).
import { z } from 'zod'
import { db, getMeta, setMeta } from './db'

const carril = z.enum(['eje', 'ingles', 'variado', 'repaso'])
const modo = z.enum(['complejo', 'suelto', 'reflexivo', 'practico'])

const pregunta = z.object({
  tipo: z.enum(['opcion', 'prediccion', 'abierta']),
  texto: z.string().min(1),
  opciones: z.array(z.string()).optional(),
  correcta: z.number().int().nonnegative().optional(),
  explica: z.string().optional(),
}).refine(
  (p) => p.tipo === 'abierta' || ((p.opciones?.length ?? 0) >= 2 && p.correcta !== undefined && p.correcta < p.opciones!.length),
  { message: 'opcion/prediccion necesita opciones (≥2) y un índice "correcta" válido' },
)

const media = z.object({
  tipo: z.literal('youtube'),
  id: z.string().min(1),
  inicio: z.number().nonnegative().optional(),
  fin: z.number().positive().optional(),
})

export const tiposCarta = ['beat', 'prediccion', 'desenlace', 'producir', 'ayer'] as const
export type TipoCarta = (typeof tiposCarta)[number]

export const cartaSchema = z.object({
  id: z.string().min(1),
  carril,
  arco: z.string().min(1).optional(), // en cartas de serie puede faltar: se usa el id de la serie
  paso: z.number().int().positive(),
  modo,
  formato: z.enum(['texto', 'video', 'pregunta', 'reto']),
  titulo: z.string().min(1),
  cuerpo: z.string(),
  media: media.optional(),
  pregunta: pregunta.optional(),
  clave: z.boolean().optional(), // pregunta clave: bloquea el avance en modo "Solo clave"
  lectura_seg: z.number().positive().default(30),
  // --- formato serie (opcional; los lotes viejos siguen igual) ---
  serie: z.string().min(1).optional(),
  tipo_carta: z.enum(tiposCarta).optional(),
  abre: z.string().optional(), // gancho corto al pie: "Sigue: …"
})
  .refine((c) => c.arco || c.serie, { message: 'falta "arco" (o "serie")', path: ['arco'] })
  .refine((c) => c.tipo_carta !== 'prediccion' || !!c.pregunta, { message: 'una carta "prediccion" necesita "pregunta"', path: ['pregunta'] })
  .refine((c) => !c.tipo_carta || !!c.serie, { message: '"tipo_carta" solo va en cartas con "serie"', path: ['serie'] })
  .transform((c) => ({ ...c, arco: c.arco ?? c.serie! }))
export type Carta = z.infer<typeof cartaSchema>

// La pregunta efectiva de una carta. Una carta 'producir' sin pregunta pide explicarlo con tus palabras.
export function preguntaDe(c: Carta): Carta['pregunta'] {
  if (c.pregunta) return c.pregunta
  if (c.tipo_carta === 'producir') return { tipo: 'abierta', texto: 'Explícalo con tus palabras, como si se lo contaras a alguien.' }
  return undefined
}

const serieSchema = z.object({
  id: z.string().min(1),
  titulo: z.string().min(1),
  gancho: z.string().optional(),
  fuente: z.string().optional(),
})
export type Serie = z.infer<typeof serieSchema>

const arcoSchema = z.object({
  id: z.string().min(1),
  carril,
  titulo: z.string(),
  meta: z.string().optional(),
})
export type Arco = z.infer<typeof arcoSchema>

export interface ResultadoImport {
  ok: boolean
  lote?: string
  importadas: number
  actualizadas: number
  invalidas: { id: string; error: string }[]
  error?: string
}

export async function importarLote(entrada: unknown): Promise<ResultadoImport> {
  const base = { importadas: 0, actualizadas: 0, invalidas: [] as ResultadoImport['invalidas'] }
  if (typeof entrada === 'string') {
    try { entrada = JSON.parse(entrada) } catch { return { ...base, ok: false, error: 'No es JSON válido.' } }
  }
  const raiz = z.object({ lote: z.string().optional(), arcos: z.array(z.unknown()).default([]), series: z.array(z.unknown()).default([]), cartas: z.array(z.unknown()) })
    .safeParse(entrada)
  if (!raiz.success) return { ...base, ok: false, error: 'Falta la lista "cartas".' }

  // Arcos: se guardan en meta (título y carril) para mostrarlos en el feed.
  const arcos = await getMeta<Record<string, Arco>>('arcos', {})
  for (const a of raiz.data.arcos) {
    const r = arcoSchema.safeParse(a)
    if (r.success) arcos[r.data.id] = r.data
  }
  const series = await getMeta<Record<string, Serie>>('series', {})
  for (const s of raiz.data.series) {
    const r = serieSchema.safeParse(s)
    if (r.success) series[r.data.id] = r.data
    else base.invalidas.push({ id: `serie ${(s as { id?: string })?.id ?? '?'}`, error: r.error.issues.map((x) => `${x.path.map(String).join('.')}: ${x.message}`).join('; ') })
  }

  const ahora = Date.now()
  const validas: Carta[] = []
  raiz.data.cartas.forEach((c, i) => {
    const r = cartaSchema.safeParse(c)
    if (r.success) validas.push(r.data)
    else {
      const id = c && typeof c === 'object' && 'id' in c ? String((c as { id: unknown }).id) : `#${i + 1}`
      base.invalidas.push({ id, error: r.error.issues.map((x) => `${x.path.map(String).join('.')}: ${x.message}`).join('; ') })
    }
  })

  await db.transaction('rw', db.cards, db.progress, db.meta, async () => {
    for (const c of validas) {
      const previa = await db.cards.get(c.id)
      if (previa) base.actualizadas++
      else base.importadas++
      await db.cards.put({
        id: c.id, carril: c.carril, arco: c.arco, paso: c.paso, modo: c.modo, formato: c.formato, serie: c.serie ?? null,
        data: c, importada_en: previa?.importada_en ?? ahora,
      })
      if (!arcos[c.arco]) arcos[c.arco] = { id: c.arco, carril: c.carril, titulo: (c.serie && series[c.serie]?.titulo) || c.arco }
      if (!(await db.progress.get(c.arco))) await db.progress.put({ arco: c.arco, paso_actual: 0 })
    }
    await setMeta('arcos', arcos)
    await setMeta('series', series)
  })

  return { ...base, ok: true, lote: raiz.data.lote }
}
