import type {
  Column,
  DistributionReport,
  DistributionResult,
  Rule,
  RuleReportItem,
  RuleStatus,
  TeamStats,
} from './types'
import type { SolverInput } from './solver'
import { effectiveMaxSize, effectiveMinSize } from './solver'

/**
 * Строит отчёт по уже выполненному распределению: статус каждого правила,
 * статистика команд, число жёстких нарушений и индекс баланса.
 */
export function buildReport(
  input: SolverInput,
  result: DistributionResult,
  columns: Column[],
): DistributionReport {
  const { employees, config, rules } = input
  const k = result.teams.length
  const n = employees.length
  const byId = new Map(employees.map((e) => [e.id, e] as const))
  const teamOf = new Map<string, number>()
  result.teams.forEach((ids, t) => ids.forEach((id) => teamOf.set(id, t)))
  const teamName = (t: number) => result.teamNames[t] || `Команда ${t + 1}`
  const nameOf = (id: string) => byId.get(id)?.name ?? '?'

  const balanceRules = rules.filter(
    (r): r is Extract<Rule, { kind: 'balance' }> => r.kind === 'balance',
  )
  const colById = new Map(columns.map((c) => [c.id, c] as const))

  // --- статистика команд ---
  const teams: TeamStats[] = result.teams.map((ids) => {
    const stats: TeamStats = { size: ids.length, sums: {}, categoryCounts: {} }
    for (const br of balanceRules) {
      const col = colById.get(br.columnId)
      if (!col) continue
      if (col.type === 'number') {
        stats.sums[col.id] = ids.reduce(
          (s, id) => s + (Number(byId.get(id)?.attrs[col.id]) || 0),
          0,
        )
      } else {
        const counts: Record<string, number> = {}
        for (const id of ids) {
          const v = String(byId.get(id)?.attrs[col.id] ?? '').trim()
          if (v !== '') counts[v] = (counts[v] ?? 0) + 1
        }
        stats.categoryCounts[col.id] = counts
      }
    }
    return stats
  })

  // --- проверка правил ---
  const items: RuleReportItem[] = rules.map((rule): RuleReportItem => {
    if (rule.kind === 'together' || rule.kind === 'separate') {
      const members = rule.members.filter((m) => teamOf.has(m))
      const title =
        rule.kind === 'together' ? 'Вместе' : 'Раздельно'
      if (members.length < 2) {
        return {
          ruleId: rule.id,
          kind: rule.kind,
          title,
          status: 'skipped',
          details: 'Пропущено: в распределении участвует менее двух человек из правила.',
        }
      }
      const placement = members.map((m) => `${nameOf(m)} → ${teamName(teamOf.get(m)!)}`)
      if (rule.kind === 'together') {
        const same = new Set(members.map((m) => teamOf.get(m)!)).size === 1
        return {
          ruleId: rule.id,
          kind: rule.kind,
          title,
          status: same ? 'ok' : 'violated',
          details: same
            ? `Все вместе в «${teamName(teamOf.get(members[0])!)}»`
            : `Разнесены по командам: ${placement.join('; ')}`,
        }
      }
      const teamsUsed = members.map((m) => teamOf.get(m)!)
      const collisions: string[] = []
      for (let i = 0; i < teamsUsed.length; i++)
        for (let j = i + 1; j < teamsUsed.length; j++)
          if (teamsUsed[i] === teamsUsed[j])
            collisions.push(`${nameOf(members[i])} и ${nameOf(members[j])} вместе в «${teamName(teamsUsed[i])}»`)
      return {
        ruleId: rule.id,
        kind: rule.kind,
        title,
        status: collisions.length ? 'violated' : 'ok',
        details: collisions.length
          ? collisions.join('; ')
          : `Все в разных командах: ${placement.join('; ')}`,
      }
    }

    if (rule.kind === 'pin') {
      const person = byId.get(rule.personId)
      const actual = teamOf.get(rule.personId)
      if (!person || actual === undefined) {
        return {
          ruleId: rule.id,
          kind: 'pin',
          title: 'Закрепить',
          status: 'skipped',
          details: 'Пропущено: человек не участвует в распределении.',
        }
      }
      return {
        ruleId: rule.id,
        kind: 'pin',
        title: 'Закрепить',
        status: actual === rule.teamIndex ? 'ok' : 'violated',
        details:
          actual === rule.teamIndex
            ? `${person.name} в «${teamName(actual)}»`
            : `${person.name} должен быть в «${teamName(rule.teamIndex)}», а попал в «${teamName(actual)}»`,
      }
    }

    // balance — мягкое правило, считаем разброс
    const col = colById.get(rule.columnId)
    const title = `Баланс: ${col?.title ?? '—'}`
    if (!col) {
      return { ruleId: rule.id, kind: 'balance', title, status: 'skipped', details: 'Колонка удалена.' }
    }
    let details = ''
    if (col.type === 'number') {
      const sums = teams.map((t) => t.sums[col.id] ?? 0)
      const spread = Math.max(...sums) - Math.min(...sums)
      details = `Суммы по командам: ${sums.join(' / ')} (разброс ${spread})`
    } else {
      const values = new Set<string>()
      for (const e of employees) {
        const v = String(e.attrs[col.id] ?? '').trim()
        if (v !== '') values.add(v)
      }
      details =
        [...values]
          .map(
            (v) =>
              `${v} ${teams.map((t) => t.categoryCounts[col.id]?.[v] ?? 0).join('/')}`,
          )
          .join(', ') || 'Нет данных'
    }
    return { ruleId: rule.id, kind: 'balance', title, status: 'ok', details }
  })

  // --- жёсткие нарушения ---
  const minS = effectiveMinSize(n, k, config)
  const maxS = effectiveMaxSize(n, k, config)
  let violations = 0
  teams.forEach((t) => {
    if (t.size > maxS) violations += t.size - maxS
    if (t.size < minS) violations += minS - t.size
  })
  for (const item of items) if (item.status === 'violated') violations += 1

  // --- индекс баланса: насколько разбросы близки к идеалу ---
  let soft = 0
  let weightSum = 0
  for (const br of balanceRules) {
    if (br.weight <= 0) continue
    const col = colById.get(br.columnId)
    if (!col) continue
    weightSum += br.weight
    if (col.type === 'number') {
      const sums = teams.map((t) => t.sums[col.id] ?? 0)
      const total = sums.reduce((s, x) => s + x, 0)
      if (total > 0) soft += ((Math.max(...sums) - Math.min(...sums)) / total) * br.weight
    } else {
      const values = new Set<string>()
      for (const e of employees) {
        const v = String(e.attrs[col.id] ?? '').trim()
        if (v !== '') values.add(v)
      }
      let spread = 0
      for (const v of values) {
        const counts = teams.map((t) => t.categoryCounts[col.id]?.[v] ?? 0)
        spread += Math.max(...counts) - Math.min(...counts)
      }
      soft += (spread / Math.max(1, n)) * br.weight
    }
  }
  const hardViolated = items.some((i) => i.status === 'violated') || violations > 0
  const quality = hardViolated
    ? 0
    : weightSum > 0
      ? Math.round(100 * Math.max(0, 1 - soft / weightSum))
      : 100

  return { rules: items, teams, violations, quality }
}

export const statusLabel: Record<RuleStatus, string> = {
  ok: 'Выполнено',
  violated: 'Нарушено',
  skipped: 'Пропущено',
}
