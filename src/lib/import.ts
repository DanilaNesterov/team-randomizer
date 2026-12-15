import Papa from 'papaparse'
import * as XLSX from 'xlsx'
import type { ColumnType } from './types'

/** Результат разбора текста/файла до наложения на стор */
export interface ParsedTable {
  /** Заголовки всех колонок, включая первую (имя) */
  columns: { title: string; type: ColumnType }[]
  /** Строки значений (первая ячейка — имя) */
  rows: (string | number)[][]
}

function inferType(rows: string[][], i: number): ColumnType {
  let nums = 0
  let total = 0
  for (const r of rows) {
    const v = (r[i] ?? '').trim()
    if (v !== '') {
      total++
      if (Number.isFinite(Number(v.replace(',', '.')))) nums++
    }
  }
  return total > 0 && nums === total ? 'number' : 'text'
}

function toCell(v: string, type: ColumnType): string | number {
  const s = v.trim()
  if (type === 'number' && s !== '') {
    const n = Number(s.replace(',', '.'))
    if (Number.isFinite(n)) return n
  }
  return s
}

function fromMatrix(raw: string[][], header: boolean): ParsedTable | null {
  const rows = raw.filter((r) => r.some((c) => String(c ?? '').trim() !== ''))
  if (rows.length === 0) return null
  const width = Math.max(...rows.map((r) => r.length))
  const matrix = rows.map((r) => {
    const c = r.map((x) => String(x ?? '').trim())
    while (c.length < width) c.push('')
    return c
  })
  const headerRow = header ? matrix.shift()! : null
  const body = matrix
  if (body.length === 0 && headerRow) return null
  const titles =
    headerRow?.map((t, i) => (t === '' ? `Колонка ${i + 1}` : t)) ??
    Array.from({ length: width }, (_, i) => (i === 0 ? 'Имя' : `Колонка ${i + 1}`))
  const columns = titles.map((title, i) => ({ title, type: inferType(body, i) }))
  return { columns, rows: body.map((r) => r.map((v, i) => toCell(v, columns[i].type))) }
}

export interface TextParseOptions {
  /** '' = автоопределение; иначе ';', ',', '\t', ' ' */
  delimiter?: string
  header?: boolean
}

export function parseDelimitedText(text: string, opts: TextParseOptions = {}): ParsedTable | null {
  const trimmed = text.replace(/^\uFEFF/, '').trim()
  if (!trimmed) return null
  const res = Papa.parse<string[]>(trimmed, {
    delimiter: opts.delimiter || undefined,
    header: false,
    skipEmptyLines: 'greedy',
  })
  return fromMatrix(res.data, opts.header ?? true)
}

export async function parseFile(file: File): Promise<ParsedTable | null> {
  const name = file.name.toLowerCase()
  if (name.endsWith('.xlsx') || name.endsWith('.xls') || name.endsWith('.xlsm')) {
    const buf = await file.arrayBuffer()
    const wb = XLSX.read(buf, { type: 'array' })
    const ws = wb.Sheets[wb.SheetNames[0]]
    if (!ws) return null
    const raw = XLSX.utils.sheet_to_json<string[]>(ws, { header: 1, defval: '', raw: true })
    return fromMatrix(raw.map((r) => r.map((c) => String(c ?? ''))), true)
  }
  const text = await file.text()
  const delimiter = name.endsWith('.tsv') ? '\t' : ''
  return parseDelimitedText(text, { delimiter })
}
