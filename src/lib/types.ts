export type ColumnType = 'text' | 'number'

/** Динамическая колонка с параметром сотрудника (роль, грейд, город…) */
export interface Column {
  id: string
  title: string
  type: ColumnType
}

export interface Employee {
  id: string
  name: string
  /** Значения параметров по id колонки */
  attrs: Record<string, string | number>
  /** Участвует ли в распределении */
  selected: boolean
}

export type Rule =
  | { id: string; kind: 'together'; members: string[] }
  | { id: string; kind: 'separate'; members: string[] }
  | { id: string; kind: 'balance'; columnId: string; weight: number }
  | { id: string; kind: 'pin'; personId: string; teamIndex: number }

export interface TeamConfig {
  count: number
  /** null = автоматически ⌊N/K⌋ */
  minSize: number | null
  /** null = автоматически ⌈N/K⌉ */
  maxSize: number | null
  /** Длина = count */
  names: string[]
}

export interface DistributionResult {
  seed: number
  teamNames: string[]
  /** id сотрудников по командам */
  teams: string[][]
}

export type RuleStatus = 'ok' | 'violated' | 'skipped'

export interface RuleReportItem {
  ruleId: string
  kind: Rule['kind']
  title: string
  status: RuleStatus
  details: string
}

export interface TeamStats {
  size: number
  /** Суммы по числовым колонкам с правилом баланса */
  sums: Record<string, number>
  /** Количество значений по категориальным колонкам с правилом баланса */
  categoryCounts: Record<string, Record<string, number>>
}

export interface DistributionReport {
  rules: RuleReportItem[]
  teams: TeamStats[]
  /** Число жёстких нарушений (раздельно / лимиты) */
  violations: number
  /** 0..100 — индекс качества баланса */
  quality: number
}

export const uid = (): string => crypto.randomUUID()

export function defaultTeamName(i: number): string {
  return `Команда ${i + 1}`
}
