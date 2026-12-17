import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'

const html = readFileSync(new URL('./public/Team-Randomizer-Demo.html', import.meta.url), 'utf8')
const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1]
assert.ok(script, 'В HTML должен быть встроенный скрипт демо')

// Run the shipped script, including init(), with only the DOM used at startup.
function openDemo() {
  const elements = new Map()
  const document = {
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, { addEventListener() {} })
      return elements.get(id)
    },
  }
  return runInNewContext(
    script + '\n;({ state: S, solve, splitCSV, csv, excel, readXlsx, job, jobFields, audit, person })',
    {
      document, localStorage: { getItem: () => null, setItem() {} },
      Blob, TextEncoder, TextDecoder, DecompressionStream, structuredClone,
    },
  )
}

test('список должностей объединяет стандартные и импортированные значения без дублей', () => {
  const { state, jobFields } = openDemo()
  state.people = [{ job: 'инженер‑программист' }, { job: 'UX & UI' }, { job: 'ux & ui' }, { job: '' }]
  const fields = jobFields('')
  assert.match(fields, /<select id="jb"/)
  assert.deepEqual(Array.from(fields.matchAll(/<option\b[^>]*>([^<]*)<\/option>/g), match => match[1]), [
    'Не указана', 'Программист', 'Инженер-программист', 'Старший инженер-программист',
    'Ведущий инженер-программист', 'UX &amp; UI', 'Указать другую…',
  ])
  assert.match(jobFields('ux & ui'), /<option value="ux &amp; ui" selected>/)
})

test('24 участника распределяются без потерь и повторов, seed воспроизводит результат', () => {
  const { state, solve, audit, person } = openDemo()
  const teams = solve(state, 42)
  assert.deepEqual(teams, solve(state, 42))
  assert.deepEqual(Array.from(teams, team => team.length), [6, 6, 6, 6])
  assert.deepEqual([...teams.flat()].sort(), Array.from(state.people, p => p.id).sort())
  assert.equal(audit(teams.map(team => team.map(person))).errors, 0)
})

test('закрепление, совместное и раздельное размещение, строгий запрет для коллег', () => {
  const { state, solve, person } = openDemo()
  state.cfg.origin = 'strict'
  state.rules = [
    { kind: 'together', ids: [1, 2] },
    { kind: 'pin', ids: [1], team: 2 },
    { kind: 'separate', ids: [1, 3, 7] },
  ]
  const teams = solve(state, 12)
  assert.ok(teams[2].includes(1) && teams[2].includes(2))
  const teamOf = id => teams.findIndex(team => team.includes(id))
  assert.equal(new Set([1, 3, 7].map(teamOf)).size, 3)
  for (const team of teams) {
    assert.equal(new Set(team.map(id => person(id).origin)).size, team.length)
  }
  state.rules.push({ kind: 'separate', ids: [1, 2] })
  assert.throws(() => solve(state, 12), /конфликт/i)
})

test('невозможный размер команд отклоняется до распределения', () => {
  const { state, solve } = openDemo()
  state.cfg.lo = 7
  assert.throws(() => solve(state, 42), /размер/i)
})

test('CSV и XLSX сохраняют кириллицу, кавычки и разделители', async () => {
  const { csv, splitCSV, excel, readXlsx, job } = openDemo()
  const rows = [
    ['Ключ', 'Тема', 'Должность', 'Epic Link'],
    ['DEV-101', 'Анна; "Аня"', 'Инженер-программист', 'Поиск & карты'],
  ]
  assert.equal(job(rows[1][2]), 1)
  assert.deepEqual(structuredClone(splitCSV(csv(rows))), rows)
  const workbook = await excel(rows).arrayBuffer()
  assert.deepEqual(structuredClone(await readXlsx(workbook)), rows)
})
