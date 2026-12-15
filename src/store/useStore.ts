import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type {
  Column,
  ColumnType,
  DistributionReport,
  DistributionResult,
  Employee,
  Rule,
  TeamConfig,
} from '@/lib/types'
import { defaultTeamName, uid } from '@/lib/types'
import { distribute, validate, type SolverInput } from '@/lib/solver'
import { buildReport } from '@/lib/report'
import { randomSeed } from '@/lib/rng'
import type { ParsedTable } from '@/lib/import'
import { DEMO_COLUMNS, DEMO_CONFIG, DEMO_EMPLOYEES, DEMO_RULES } from '@/lib/demo'

interface AppState {
  columns: Column[]
  employees: Employee[]
  config: TeamConfig
  rules: Rule[]
  result: DistributionResult | null
  report: DistributionReport | null
  errors: string[]
  /** Результат солвера до ручных правок */
  original: DistributionResult | null
  /** true — состав изменён вручную */
  manual: boolean
  theme: 'light' | 'dark'

  replaceTable: (parsed: ParsedTable) => void
  appendTable: (parsed: ParsedTable) => void
  addEmployee: () => void
  updateEmployee: (id: string, patch: Partial<Pick<Employee, 'name' | 'selected'>>) => void
  updateAttr: (id: string, columnId: string, value: string | number) => void
  removeEmployee: (id: string) => void
  setAllSelected: (selected: boolean) => void

  addColumn: () => void
  updateColumn: (id: string, patch: Partial<Pick<Column, 'title' | 'type'>>) => void
  removeColumn: (id: string) => void

  setConfig: (patch: Partial<Omit<TeamConfig, 'names' | 'count'>>) => void
  setCount: (count: number) => void
  setTeamName: (index: number, name: string) => void

  addRule: (kind: Rule['kind']) => void
  updateRule: (id: string, patch: Partial<Rule> & Record<string, unknown>) => void
  removeRule: (id: string) => void

  runDistribution: (seed?: number) => boolean
  movePerson: (id: string, toTeam: number) => void
  resetManual: () => void
  setTheme: (theme: 'light' | 'dark') => void
  clearResult: () => void
  loadDemo: () => void
  resetAll: () => void
}

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')

/** Целевые колонки для импорта: первая колонка разбора — имя, остальные — параметры.
 *  Существующие колонки сопоставляются по нормализованному заголовку. */
function targetColumns(parsed: ParsedTable, existing: Column[]): Column[] {
  const byTitle = new Map(existing.map((c) => [norm(c.title), c] as const))
  return parsed.columns.slice(1).map((pc) => byTitle.get(norm(pc.title)) ?? { id: uid(), title: pc.title, type: pc.type })
}

function rowsToEmployees(parsed: ParsedTable, columns: Column[]): Employee[] {
  return parsed.rows
    .map((row) => ({
      id: uid(),
      name: String(row[0] ?? ''),
      selected: true,
      attrs: Object.fromEntries(columns.map((c, i) => [c.id, row[i + 1] ?? ''])) as Record<string, string | number>,
    }))
    .filter((e) => e.name.trim() !== '' || Object.values(e.attrs).some((v) => v !== ''))
}

/** Отчёт для текущего состава команд */
function reportFor(s: Pick<AppState, 'employees' | 'config' | 'rules' | 'columns' | 'result'>): DistributionReport | null {
  if (!s.result) return null
  return buildReport(
    { employees: s.employees.filter((e) => e.selected), config: s.config, rules: s.rules, seed: s.result.seed },
    s.result,
    s.columns,
  )
}

export const useStore = create<AppState>()(
  persist(
    (set, get) => ({
      columns: [],
      employees: [],
      config: { count: 2, minSize: null, maxSize: null, names: ['Команда 1', 'Команда 2'] },
      rules: [],
      result: null,
      report: null,
      errors: [],
      original: null,
      manual: false,
      theme: 'light',

      replaceTable: (parsed) => {
        // переиспользуем существующие колонки с тем же заголовком — правила баланса не отвязываются
        const columns = targetColumns(parsed, get().columns)
        set({ columns, employees: rowsToEmployees(parsed, columns), result: null, report: null, errors: [] })
      },

      appendTable: (parsed) => {
        const { columns, employees } = get()
        const targets = targetColumns(parsed, columns)
        const added = rowsToEmployees(parsed, targets)
        const newColumns = targets.filter((c) => !columns.some((x) => x.id === c.id))
        set({
          columns: [...columns, ...newColumns],
          employees: [...employees, ...added],
          result: null,
          report: null,
          errors: [],
        })
      },

      addEmployee: () =>
        set((s) => ({
          employees: [...s.employees, { id: uid(), name: '', selected: true, attrs: {} }],
        })),

      updateEmployee: (id, patch) =>
        set((s) => ({
          employees: s.employees.map((e) => (e.id === id ? { ...e, ...patch } : e)),
        })),

      updateAttr: (id, columnId, value) =>
        set((s) => ({
          employees: s.employees.map((e) =>
            e.id === id ? { ...e, attrs: { ...e.attrs, [columnId]: value } } : e,
          ),
        })),

      removeEmployee: (id) =>
        set((s) => ({
          employees: s.employees.filter((e) => e.id !== id),
          rules: s.rules.map((r) =>
            r.kind === 'together' || r.kind === 'separate'
              ? { ...r, members: r.members.filter((m) => m !== id) }
              : r,
          ),
        })),

      setAllSelected: (selected) =>
        set((s) => ({ employees: s.employees.map((e) => ({ ...e, selected })) })),

      addColumn: () =>
        set((s) => ({
          columns: [
            ...s.columns,
            { id: uid(), title: `Параметр ${s.columns.length + 1}`, type: 'text' as ColumnType },
          ],
        })),

      updateColumn: (id, patch) =>
        set((s) => ({ columns: s.columns.map((c) => (c.id === id ? { ...c, ...patch } : c)) })),

      removeColumn: (id) =>
        set((s) => ({
          columns: s.columns.filter((c) => c.id !== id),
          rules: s.rules.filter((r) => !(r.kind === 'balance' && r.columnId === id)),
        })),

      setConfig: (patch) => set((s) => ({ config: { ...s.config, ...patch } })),

      setCount: (count) =>
        set((s) => ({
          config: {
            ...s.config,
            count,
            names: Array.from({ length: count }, (_, i) => s.config.names[i] ?? defaultTeamName(i)),
          },
        })),

      setTeamName: (index, name) =>
        set((s) => ({
          config: {
            ...s.config,
            names: s.config.names.map((n, i) => (i === index ? name : n)),
          },
        })),

      addRule: (kind) =>
        set((s) => {
          if (kind === 'together' || kind === 'separate') {
            return { rules: [...s.rules, { id: uid(), kind, members: [] }] }
          }
          if (kind === 'balance') {
            const columnId = s.columns[0]?.id ?? ''
            return { rules: [...s.rules, { id: uid(), kind, columnId, weight: 1 }] }
          }
          return { rules: [...s.rules, { id: uid(), kind: 'pin', personId: '', teamIndex: 0 }] }
        }),

      updateRule: (id, patch) =>
        set((s) => ({
          rules: s.rules.map((r) => (r.id === id ? ({ ...r, ...patch } as Rule) : r)),
        })),

      removeRule: (id) => set((s) => ({ rules: s.rules.filter((r) => r.id !== id) })),

      runDistribution: (seed) => {
        const { employees, columns, config, rules } = get()
        const input: SolverInput = {
          employees: employees.filter((e) => e.selected),
          config,
          rules,
          seed: seed ?? randomSeed(),
        }
        const errors = validate(input)
        if (errors.length > 0) {
          set({ errors, result: null, report: null })
          return false
        }
        const result = distribute(input)
        const report = buildReport(input, result, columns)
        set({ errors: [], result, report, original: result, manual: false })
        return true
      },

      movePerson: (id, toTeam) => {
        const { result, employees } = get()
        if (!result) return
        const nameOf = new Map(employees.map((e) => [e.id, e.name] as const))
        const teams = result.teams.map((ids) => ids.filter((x) => x !== id))
        if (!teams[toTeam]) return
        teams[toTeam] = [...teams[toTeam], id]
        teams[toTeam].sort((x, y) => nameOf.get(x)!.localeCompare(nameOf.get(y)!, 'ru'))
        const next = { ...result, teams }
        set({ result: next, report: reportFor({ ...get(), result: next }), manual: true })
      },

      resetManual: () => {
        const { original } = get()
        if (!original) return
        set({ result: original, report: reportFor({ ...get(), result: original }), manual: false })
      },

      setTheme: (theme) => set({ theme }),

      clearResult: () => set({ result: null, report: null, original: null, manual: false, errors: [] }),

      loadDemo: () =>
        set({
          columns: DEMO_COLUMNS.map((c) => ({ ...c })),
          employees: DEMO_EMPLOYEES.map((e) => ({ ...e, attrs: { ...e.attrs } })),
          rules: DEMO_RULES.map((r) => ({ ...r, members: 'members' in r ? [...r.members] : undefined } as Rule)),
          config: { ...DEMO_CONFIG, names: [...DEMO_CONFIG.names] },
          result: null,
          report: null,
          errors: [],
        }),

      resetAll: () =>
        set({
          columns: [],
          employees: [],
          rules: [],
          config: { count: 2, minSize: null, maxSize: null, names: ['Команда 1', 'Команда 2'] },
          result: null,
          report: null,
          errors: [],
        }),
    }),
    {
      name: 'team-randomizer-v1',
      partialize: (s) => ({
        columns: s.columns,
        employees: s.employees,
        config: s.config,
        rules: s.rules,
        result: s.result,
        report: s.report,
        original: s.original,
        manual: s.manual,
        theme: s.theme,
      }),
    },
  ),
)
