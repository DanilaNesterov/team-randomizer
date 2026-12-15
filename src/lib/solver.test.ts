import { describe, expect, it } from 'vitest'
import { distribute, validate } from './solver'
import type { Employee, Rule, TeamConfig } from './types'

let counter = 0
function emp(attrs: Record<string, string | number> = {}): Employee {
  return { id: `e${counter++}`, name: `Человек ${counter}`, attrs, selected: true }
}

function cfg(count: number, minSize: number | null = null, maxSize: number | null = null): TeamConfig {
  return {
    count,
    minSize,
    maxSize,
    names: Array.from({ length: count }, (_, i) => `Команда ${i + 1}`),
  }
}

const SEED = 42

describe('distribute', () => {
  it('«вместе» попадают в одну команду', () => {
    const people = Array.from({ length: 6 }, () => emp())
    const a = people[0].id
    const b = people[1].id
    const rules: Rule[] = [{ id: 'r1', kind: 'together', members: [a, b] }]
    const res = distribute({ employees: people, config: cfg(2), rules, seed: SEED })
    const teamOf = new Map<string, number>()
    res.teams.forEach((ids, t) => ids.forEach((id) => teamOf.set(id, t)))
    expect(teamOf.get(a)).toBe(teamOf.get(b))
  })

  it('«раздельно» попадают в разные команды', () => {
    const people = Array.from({ length: 4 }, () => emp())
    const rules: Rule[] = [{ id: 'r1', kind: 'separate', members: [people[0].id, people[1].id] }]
    const res = distribute({ employees: people, config: cfg(2), rules, seed: SEED })
    const teamOf = new Map<string, number>()
    res.teams.forEach((ids, t) => ids.forEach((id) => teamOf.set(id, t)))
    expect(teamOf.get(people[0].id)).not.toBe(teamOf.get(people[1].id))
  })

  it('размеры команд укладываются в автоматические лимиты (10 человек, 3 команды)', () => {
    const people = Array.from({ length: 10 }, () => emp())
    const res = distribute({ employees: people, config: cfg(3), rules: [], seed: SEED })
    const sizes = res.teams.map((t) => t.length)
    expect(sizes.reduce((s, x) => s + x, 0)).toBe(10)
    for (const s of sizes) expect(s).toBeGreaterThanOrEqual(3)
    for (const s of sizes) expect(s).toBeLessThanOrEqual(4)
  })

  it('уважает явные min/max размеры', () => {
    const people = Array.from({ length: 10 }, () => emp())
    const res = distribute({ employees: people, config: cfg(4, 2, 3), rules: [], seed: SEED })
    for (const t of res.teams) {
      expect(t.length).toBeGreaterThanOrEqual(2)
      expect(t.length).toBeLessThanOrEqual(3)
    }
  })

  it('детерминирован при одинаковом seed', () => {
    const people = Array.from({ length: 12 }, () => emp({ role: 'x' }))
    const rules: Rule[] = [{ id: 'r1', kind: 'together', members: [people[0].id, people[5].id] }]
    const input = { employees: people, config: cfg(3), rules, seed: 12345 }
    expect(distribute(input)).toEqual(distribute(input))
  })

  it('балансирует числовой атрибут (суммы близки)', () => {
    const people = Array.from({ length: 12 }, (_, i) => emp({ exp: i + 1 }))
    const rules: Rule[] = [{ id: 'r1', kind: 'balance', columnId: 'exp', weight: 1 }]
    const res = distribute({ employees: people, config: cfg(2), rules, seed: SEED })
    const sums = res.teams.map((ids) =>
      ids.reduce((s, id) => s + (Number(people.find((p) => p.id === id)!.attrs.exp) || 0), 0),
    )
    expect(Math.abs(sums[0] - sums[1])).toBeLessThanOrEqual(2)
  })

  it('балансирует категориальный атрибут', () => {
    const people = Array.from({ length: 8 }, (_, i) => emp({ role: i % 2 === 0 ? 'A' : 'B' }))
    const rules: Rule[] = [{ id: 'r1', kind: 'balance', columnId: 'role', weight: 1 }]
    const res = distribute({ employees: people, config: cfg(2), rules, seed: SEED })
    for (const team of res.teams) {
      const a = team.filter((id) => people.find((p) => p.id === id)!.attrs.role === 'A').length
      const b = team.filter((id) => people.find((p) => p.id === id)!.attrs.role === 'B').length
      expect(a).toBe(2)
      expect(b).toBe(2)
    }
  })

  it('закрепление соблюдается', () => {
    const people = Array.from({ length: 6 }, () => emp())
    const rules: Rule[] = [{ id: 'r1', kind: 'pin', personId: people[0].id, teamIndex: 1 }]
    const res = distribute({ employees: people, config: cfg(3), rules, seed: SEED })
    expect(res.teams[1]).toContain(people[0].id)
  })
})

describe('validate', () => {
  it('находит конфликт «раздельно» внутри группы «вместе»', () => {
    const people = Array.from({ length: 4 }, () => emp())
    const rules: Rule[] = [
      { id: 'r1', kind: 'together', members: [people[0].id, people[1].id] },
      { id: 'r2', kind: 'separate', members: [people[0].id, people[1].id] },
    ]
    const errors = validate({ employees: people, config: cfg(2), rules, seed: SEED })
    expect(errors.some((e) => e.includes('конфликтует'))).toBe(true)
  })

  it('находит нехватку мест при явном максимуме', () => {
    const people = Array.from({ length: 6 }, () => emp())
    const errors = validate({ employees: people, config: cfg(2, null, 2), rules: [], seed: SEED })
    expect(errors.some((e) => e.includes('Слишком много людей'))).toBe(true)
  })

  it('находит нехватку людей при явном минимуме', () => {
    const people = Array.from({ length: 5 }, () => emp())
    const errors = validate({ employees: people, config: cfg(2, 3), rules: [], seed: SEED })
    expect(errors.some((e) => e.includes('Не хватает людей'))).toBe(true)
  })

  it('группа «вместе» больше максимума — ошибка', () => {
    const people = Array.from({ length: 6 }, () => emp())
    const rules: Rule[] = [
      { id: 'r1', kind: 'together', members: [people[0].id, people[1].id, people[2].id] },
    ]
    const errors = validate({ employees: people, config: cfg(3, null, 2), rules, seed: SEED })
    expect(errors.some((e) => e.includes('не помещается'))).toBe(true)
  })

  it('конфликт двух закреплений в одной группе «вместе»', () => {
    const people = Array.from({ length: 4 }, () => emp())
    const rules: Rule[] = [
      { id: 'r1', kind: 'together', members: [people[0].id, people[1].id] },
      { id: 'r2', kind: 'pin', personId: people[0].id, teamIndex: 0 },
      { id: 'r3', kind: 'pin', personId: people[1].id, teamIndex: 1 },
    ]
    const errors = validate({ employees: people, config: cfg(2), rules, seed: SEED })
    expect(errors.some((e) => e.includes('Конфликт «закрепить»'))).toBe(true)
  })

  it('корректные данные — без ошибок', () => {
    const people = Array.from({ length: 9 }, () => emp())
    const errors = validate({ employees: people, config: cfg(3), rules: [], seed: SEED })
    expect(errors).toEqual([])
  })
})
