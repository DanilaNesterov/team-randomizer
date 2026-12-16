import type { DistributionResult, Employee, Rule, TeamConfig } from './types'
import { mulberry32 } from './rng'

export interface SolverInput {
  /** Только участники распределения (selected) */
  employees: Employee[]
  config: TeamConfig
  rules: Rule[]
  seed: number
}

/** Юнит — «вместе»-группа из одного и более человек, двигается как целое */
interface Unit {
  ids: string[]
  pinnedTeam: number | null
}

const HARD_WEIGHT = 1000

export function effectiveMinSize(n: number, k: number, config: TeamConfig): number {
  return config.minSize ?? Math.max(1, Math.floor(n / k))
}

export function effectiveMaxSize(n: number, k: number, config: TeamConfig): number {
  return config.maxSize ?? Math.max(1, Math.ceil(n / k))
}

function buildUnits(participants: Employee[], rules: Rule[]) {
  const ids = participants.map((e) => e.id)
  const index = new Map(ids.map((id, i) => [id, i] as const))
  const parent = ids.map((_, i) => i)
  const find = (x: number): number => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]]
      x = parent[x]
    }
    return x
  }
  const union = (a: number, b: number) => {
    const ra = find(a)
    const rb = find(b)
    if (ra !== rb) parent[ra] = rb
  }

  for (const rule of rules) {
    if (rule.kind !== 'together') continue
    const members = rule.members.filter((m) => index.has(m))
    for (let i = 1; i < members.length; i++) {
      union(index.get(members[0])!, index.get(members[i])!)
    }
  }

  const groups = new Map<number, string[]>()
  ids.forEach((id, i) => {
    const r = find(i)
    const arr = groups.get(r) ?? []
    arr.push(id)
    groups.set(r, arr)
  })

  // Закрепления: несколько pin в одном юните с разными командами — конфликт
  const pinnedByRoot = new Map<number, Map<number, string>>()
  for (const rule of rules) {
    if (rule.kind !== 'pin') continue
    const i = index.get(rule.personId)
    if (i === undefined) continue
    const r = find(i)
    const byTeam = pinnedByRoot.get(r) ?? new Map<number, string>()
    byTeam.set(rule.teamIndex, rule.personId)
    pinnedByRoot.set(r, byTeam)
  }

  const units: Unit[] = []
  const unitOf = new Map<string, number>()
  for (const [root, members] of groups) {
    const byTeam = pinnedByRoot.get(root)
    let pinned: number | null = null
    if (byTeam) {
      // если в юните несколько закреплений — берём первое, конфликт поймает validate
      pinned = byTeam.keys().next().value ?? null
    }
    units.push({ ids: members, pinnedTeam: pinned })
    for (const id of members) unitOf.set(id, units.length - 1)
  }
  return { units, unitOf, pinnedByRoot, index }
}

/** Блокирующие проверки. Пустой массив — можно распределять. */
export function validate(input: SolverInput): string[] {
  const errors: string[] = []
  const { employees, config, rules } = input
  const n = employees.length
  const k = config.count
  const nameOf = new Map(employees.map((e) => [e.id, e.name] as const))

  if (n < 2) errors.push('Выберите минимум двух сотрудников для распределения.')
  if (k < 2) errors.push('Укажите минимум две команды.')
  if (n < k) errors.push(`Сотрудников (${n}) меньше, чем команд (${k}).`)

  const minS = effectiveMinSize(Math.max(n, k), k, config)
  const maxS = effectiveMaxSize(Math.max(n, k), k, config)
  if (minS > maxS) errors.push(`Минимальный размер команды (${minS}) больше максимального (${maxS}).`)
  if (n >= k && k >= 2) {
    if (minS * k > n)
      errors.push(
        `Не хватает людей: ${k} команд × минимум ${minS} = ${minS * k} мест, а участников ${n}.`,
      )
    if (maxS * k < n)
      errors.push(
        `Слишком много людей: ${k} команд × максимум ${maxS} = ${maxS * k} мест, а участников ${n}.`,
      )
  }

  const { units, unitOf, pinnedByRoot } = buildUnits(employees, rules)

  units.forEach((u) => {
    if (u.ids.length > maxS) {
      const names = u.ids.map((id) => nameOf.get(id)).join(', ')
      errors.push(
        `Группа «вместе» (${u.ids.length} чел.: ${names}) не помещается в команду — максимум ${maxS}.`,
      )
    }
  })

  for (const rule of rules) {
    if (rule.kind !== 'separate') continue
    const members = rule.members.filter((m) => unitOf.has(m))
    const seen = new Map<number, string>()
    for (const m of members) {
      const u = unitOf.get(m)!
      const prev = seen.get(u)
      if (prev !== undefined) {
        errors.push(
          `«Раздельно» конфликтует с «вместе»: ${nameOf.get(prev)} и ${nameOf.get(m)} объединены в одну группу.`,
        )
      } else {
        seen.set(u, m)
      }
    }
  }

  for (const byTeam of pinnedByRoot.values()) {
    if (byTeam.size > 1) {
      const desc = [...byTeam.entries()]
        .map(([team, id]) => `${nameOf.get(id)} → команда ${team + 1}`)
        .join('; ')
      errors.push(`Конфликт «закрепить» внутри группы «вместе»: ${desc}.`)
    }
  }

  // переполнение команд закреплёнными
  const pinnedSizes = new Map<number, number>()
  units.forEach((u) => {
    if (u.pinnedTeam !== null) {
      pinnedSizes.set(u.pinnedTeam, (pinnedSizes.get(u.pinnedTeam) ?? 0) + u.ids.length)
    }
  })
  for (const [team, size] of pinnedSizes) {
    if (team >= k) errors.push(`Закрепление указывает на команду ${team + 1}, а команд всего ${k}.`)
    else if (size > maxS)
      errors.push(
        `В команду ${team + 1} закреплено ${size} чел. — больше максимума ${maxS}.`,
      )
  }

  return errors
}

/** Распределяет участников по командам (имитация отжига с рестартами). */
export function distribute(input: SolverInput): DistributionResult {
  const { config, rules, seed } = input
  const people = input.employees
  const k = config.count
  const n = people.length
  const nameOf = new Map(people.map((e) => [e.id, e.name] as const))

  const minS = effectiveMinSize(n, k, config)
  const maxS = effectiveMaxSize(n, k, config)

  const { units, unitOf } = buildUnits(people, rules)

  // Пары «раздельно» на уровне юнитов (симметричные)
  const sep = new Map<number, Set<number>>()
  const addSep = (a: number, b: number) => {
    const s = sep.get(a) ?? new Set<number>()
    s.add(b)
    sep.set(a, s)
  }
  for (const rule of rules) {
    if (rule.kind !== 'separate') continue
    const us = [...new Set(rule.members.filter((m) => unitOf.has(m)).map((m) => unitOf.get(m)!))]
    for (let i = 0; i < us.length; i++)
      for (let j = i + 1; j < us.length; j++) {
        addSep(us[i], us[j])
        addSep(us[j], us[i])
      }
  }

  const balanceRules = rules.filter(
    (r): r is Extract<Rule, { kind: 'balance' }> => r.kind === 'balance',
  )

  const costOf = (a: number[]): { hard: number; soft: number } => {
    const sizes = new Array<number>(k).fill(0)
    for (let u = 0; u < units.length; u++) sizes[a[u]] += units[u].ids.length
    let hard = 0
    for (let t = 0; t < k; t++) {
      if (sizes[t] > maxS) hard += sizes[t] - maxS
      if (sizes[t] < minS) hard += minS - sizes[t]
    }
    for (const [u, set] of sep) for (const v of set) if (a[u] === a[v]) hard += 0.5

    let soft = 0
    for (const br of balanceRules) {
      if (br.weight <= 0) continue
      const perPerson = new Map<string, string | number>(
        people.map((e) => [e.id, e.attrs[br.columnId] ?? ''] as const),
      )
      const numeric = [...perPerson.values()].some((v) => v !== '' && !Number.isNaN(Number(v)))
      if (numeric && [...perPerson.values()].every((v) => v === '' || !Number.isNaN(Number(v)))) {
        const sums = new Array<number>(k).fill(0)
        let total = 0
        for (let u = 0; u < units.length; u++)
          for (const id of units[u].ids) {
            const v = Number(perPerson.get(id)) || 0
            sums[a[u]] += v
            total += v
          }
        if (total > 0) soft += ((Math.max(...sums) - Math.min(...sums)) / total) * br.weight
      } else {
        const values = new Set<string>()
        for (const v of perPerson.values()) if (v !== '') values.add(String(v))
        let spread = 0
        for (const val of values) {
          const counts = new Array<number>(k).fill(0)
          let ctotal = 0
          for (let u = 0; u < units.length; u++)
            for (const id of units[u].ids)
              if (String(perPerson.get(id)) === val) {
                counts[a[u]]++
                ctotal++
              }
          if (ctotal > 0) spread += Math.max(...counts) - Math.min(...counts)
        }
        soft += (spread / Math.max(1, n)) * br.weight
      }
    }
    const avg = n / k
    soft += 0.3 * (sizes.reduce((s, x) => s + Math.abs(x - avg), 0) / Math.max(1, n))
    return { hard, soft }
  }

  const rand = mulberry32(seed)
  const movable = units.map((_, i) => i).filter((i) => units[i].pinnedTeam === null)

  const initial = (): number[] => {
    const a = new Array<number>(units.length).fill(0)
    const sizes = new Array<number>(k).fill(0)
    units.forEach((u, i) => {
      if (u.pinnedTeam !== null) {
        a[i] = u.pinnedTeam
        sizes[u.pinnedTeam] += u.ids.length
      }
    })
    const rest = movable.slice().sort((x, y) => units[y].ids.length - units[x].ids.length)
    for (const u of rest) {
      let best = -1
      let bestCost = Infinity
      for (let t = 0; t < k; t++) {
        if (sizes[t] + units[u].ids.length > maxS) continue
        a[u] = t
        const c = costOf(a)
        const score = c.hard * HARD_WEIGHT + c.soft + rand() * 1e-6
        if (score < bestCost) {
          bestCost = score
          best = t
        }
      }
      if (best < 0) best = sizes.indexOf(Math.min(...sizes))
      a[u] = best
      sizes[best] += units[u].ids.length
    }
    return a
  }

  const anneal = (start: number[]): number[] => {
    const a = start.slice()
    const cur = costOf(a)
    let curCost = cur.hard * HARD_WEIGHT + cur.soft
    let best = a.slice()
    let bestCost = curCost
    const iters = Math.min(6000, Math.max(800, units.length * 100))
    const T0 = 4
    const Tdec = Math.pow(0.005 / T0, 1 / iters)
    let T = T0
    for (let it = 0; it < iters && movable.length > 0; it++) {
      T *= Tdec
      const u = movable[Math.floor(rand() * movable.length)]
      const from = a[u]
      let to: number
      let swapWith = -1
      if (rand() < 0.55) {
        do {
          to = Math.floor(rand() * k)
        } while (to === from)
        a[u] = to
      } else {
        to = (from + 1 + Math.floor(rand() * (k - 1))) % k
        const candidates: number[] = []
        for (let v = 0; v < units.length; v++)
          if (v !== u && a[v] === to && units[v].pinnedTeam === null) candidates.push(v)
        if (candidates.length === 0) continue
        swapWith = candidates[Math.floor(rand() * candidates.length)]
        a[u] = to
        a[swapWith] = from
      }
      const nc = costOf(a)
      const newCost = nc.hard * HARD_WEIGHT + nc.soft
      const d = newCost - curCost
      if (d <= 0 || rand() < Math.exp(-d / Math.max(T, 1e-9))) {
        curCost = newCost
        if (newCost < bestCost) {
          bestCost = newCost
          best = a.slice()
        }
      } else {
        a[u] = from
        if (swapWith >= 0) a[swapWith] = to
      }
    }
    return best
  }

  let bestGlobal: number[] | null = null
  let bestGlobalCost = Infinity
  const restarts = 6
  for (let r = 0; r < restarts; r++) {
    const res = anneal(initial())
    const c = costOf(res)
    const cost = c.hard * HARD_WEIGHT + c.soft
    if (cost < bestGlobalCost) {
      bestGlobalCost = cost
      bestGlobal = res
    }
  }

  const teams: string[][] = Array.from({ length: k }, () => [])
  units.forEach((u, i) => {
    teams[bestGlobal![i]].push(...u.ids)
  })
  teams.forEach((t) => t.sort((x, y) => nameOf.get(x)!.localeCompare(nameOf.get(y)!, 'ru')))

  return {
    seed,
    teamNames: Array.from({ length: k }, (_, i) => config.names[i] || `Команда ${i + 1}`),
    teams,
  }
}
