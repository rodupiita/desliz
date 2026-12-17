// Markdown mínimo y seguro (sin innerHTML): párrafos, listas (- y 1.), citas (>), **negrita**, *itálica*, `código`.
import type { ReactNode } from 'react'

function enLinea(t: string, k = 0): ReactNode[] {
  const out: ReactNode[] = []
  const re = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g
  let ultimo = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(t))) {
    if (m.index > ultimo) out.push(t.slice(ultimo, m.index))
    const s = m[0]
    const key = `${k}-${m.index}`
    if (s.startsWith('**')) out.push(<strong key={key}>{enLinea(s.slice(2, -2), k + 1)}</strong>)
    else if (s.startsWith('`')) out.push(<code key={key}>{s.slice(1, -1)}</code>)
    else out.push(<em key={key}>{enLinea(s.slice(1, -1), k + 1)}</em>)
    ultimo = m.index + s.length
  }
  if (ultimo < t.length) out.push(t.slice(ultimo))
  return out
}

export function Markdown({ texto }: { texto: string }) {
  const bloques = texto.trim().split(/\n\s*\n/)
  return (
    <>
      {bloques.map((b, i) => {
        const lineas = b.split('\n')
        if (lineas.every((l) => /^\s*-\s+/.test(l)))
          return <ul key={i}>{lineas.map((l, j) => <li key={j}>{enLinea(l.replace(/^\s*-\s+/, ''))}</li>)}</ul>
        if (lineas.every((l) => /^\s*\d+\.\s+/.test(l)))
          return <ol key={i}>{lineas.map((l, j) => <li key={j}>{enLinea(l.replace(/^\s*\d+\.\s+/, ''))}</li>)}</ol>
        if (lineas.every((l) => /^\s*>/.test(l)))
          return <blockquote key={i}>{enLinea(lineas.map((l) => l.replace(/^\s*>\s?/, '')).join(' '))}</blockquote>
        return <p key={i}>{lineas.flatMap((l, j) => (j ? [<br key={j} />, ...enLinea(l, j)] : enLinea(l, j)))}</p>
      })}
    </>
  )
}
