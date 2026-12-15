import * as XLSX from 'xlsx'
import type { Column, DistributionResult, Employee } from './types'

export type Matrix = (string | number)[][]

export function buildMatrix(
  result: DistributionResult,
  columns: Column[],
  byId: Map<string, Employee>,
): Matrix {
  const head = ['Команда', 'Имя', ...columns.map((c) => c.title)]
  const rows: Matrix = [head]
  result.teams.forEach((ids, t) => {
    const teamName = result.teamNames[t] || `Команда ${t + 1}`
    for (const id of ids) {
      const e = byId.get(id)
      if (!e) continue
      rows.push([teamName, e.name, ...columns.map((c) => e.attrs[c.id] ?? '')])
    }
  })
  return rows
}

function csvCell(v: string | number): string {
  const s = String(v ?? '')
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** CSV с ';' и BOM — дружелюбно к русскому Excel */
export function toCsv(matrix: Matrix): string {
  return '\uFEFF' + matrix.map((r) => r.map(csvCell).join(';')).join('\r\n')
}

export function toMarkdown(result: DistributionResult, columns: Column[], byId: Map<string, Employee>): string {
  const lines: string[] = []
  result.teams.forEach((ids, t) => {
    const name = result.teamNames[t] || `Команда ${t + 1}`
    lines.push(`## ${name} (${ids.length} чел.)`)
    lines.push('')
    for (const id of ids) {
      const e = byId.get(id)
      if (!e) continue
      const attrs = columns
        .map((c) => {
          const v = e.attrs[c.id]
          return v === undefined || v === '' ? null : `${c.title}: ${v}`
        })
        .filter(Boolean)
        .join(' · ')
      lines.push(`- ${e.name}${attrs ? ` — ${attrs}` : ''}`)
    }
    lines.push('')
  })
  return lines.join('\n')
}

export function downloadText(content: string, filename: string, mime = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mime })
  downloadBlob(blob, filename)
}

export function downloadCsv(content: string, filename: string): void {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' })
  downloadBlob(blob, filename)
}

export function downloadXlsx(matrix: Matrix, filename: string, sheetName = 'Команды'): void {
  const ws = XLSX.utils.aoa_to_sheet(matrix)
  ws['!cols'] = matrix[0].map((_, i) => ({ wch: i === 0 ? 18 : 20 }))
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, sheetName)
  XLSX.writeFile(wb, filename)
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

export async function copyToClipboard(text: string): Promise<void> {
  await navigator.clipboard.writeText(text)
}
