import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import {
  CheckCircle2,
  ClipboardCopy,
  Dices,
  FileDown,
  FileSpreadsheet,
  FileText,
  MinusCircle,
  MoveRight,
  Undo2,
  XCircle,
} from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import {
  buildMatrix,
  copyToClipboard,
  downloadCsv,
  downloadText,
  downloadXlsx,
  toCsv,
  toMarkdown,
} from '@/lib/export'
import { statusLabel } from '@/lib/report'
import { effectiveMaxSize, effectiveMinSize } from '@/lib/solver'
import { useStore } from '@/store/useStore'
import { cn } from '@/lib/utils'

function fileStamp(): string {
  const d = new Date()
  const p = (x: number) => String(x).padStart(2, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`
}

export function ResultsTab({ onGoRules }: { onGoRules: () => void }) {
  const columns = useStore((s) => s.columns)
  const employees = useStore((s) => s.employees)
  const result = useStore((s) => s.result)
  const report = useStore((s) => s.report)
  const errors = useStore((s) => s.errors)
  const manual = useStore((s) => s.manual)
  const config = useStore((s) => s.config)
  const [seedInput, setSeedInput] = useState('')

  const participants = employees.filter((e) => e.selected)
  const byId = new Map(employees.map((e) => [e.id, e] as const))
  const rules = useStore((s) => s.rules)
  const balanceColumns = useMemo(
    () =>
      rules
        .filter((r) => r.kind === 'balance')
        .map((r) => (r.kind === 'balance' ? r.columnId : ''))
        .filter((cid) => columns.some((c) => c.id === cid)),
    [rules, columns],
  )

  const run = (seed?: number) => {
    const ok = useStore.getState().runDistribution(seed)
    if (ok) toast.success('Распределение готово')
    else toast.error('Проверьте настройки — есть блокирующие ошибки')
  }

  const matrix = result ? buildMatrix(result, columns, byId) : null

  const exportXlsx = () => {
    if (!matrix) return
    downloadXlsx(matrix, `teams-${fileStamp()}.xlsx`)
    toast.success('XLSX скачан')
  }
  const exportCsv = () => {
    if (!matrix) return
    downloadCsv(toCsv(matrix), `teams-${fileStamp()}.csv`)
    toast.success('CSV скачан')
  }
  const exportMd = () => {
    if (!result) return
    downloadText(toMarkdown(result, columns, byId), `teams-${fileStamp()}.md`, 'text/markdown;charset=utf-8')
    toast.success('Markdown скачан')
  }
  const copyMd = async () => {
    if (!result) return
    await copyToClipboard(toMarkdown(result, columns, byId))
    toast.success('Состав скопирован в буфер обмена')
  }

  const violated = report?.rules.filter((r) => r.status === 'violated') ?? []
  const okRules = report?.rules.filter((r) => r.status === 'ok') ?? []
  const skipped = report?.rules.filter((r) => r.status === 'skipped') ?? []

  return (
    <div className="flex flex-col gap-4">
      {/* Панель управления */}
      <Card>
        <CardContent className="flex flex-wrap items-center gap-2 pt-0">
          <Button size="lg" onClick={() => run()} disabled={participants.length < 2}>
            <Dices />
            {result ? 'Перераспределить' : 'Распределить'}
          </Button>
          <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
            seed
            <Input
              value={seedInput}
              placeholder={result ? String(result.seed) : 'случайный'}
              onChange={(e) => setSeedInput(e.target.value.replace(/\D/g, ''))}
              onBlur={() => {
                if (seedInput !== '') {
                  run(Number(seedInput))
                  setSeedInput('')
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur()
              }}
              className="h-8 w-28"
            />
          </span>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {report && (
              <Badge variant={report.quality >= 80 ? 'default' : report.quality >= 50 ? 'secondary' : 'destructive'}>
                Индекс баланса: {report.quality}
              </Badge>
            )}
            {report && report.violations === 0 && <Badge variant="outline">Нарушений нет</Badge>}
            {report && report.violations > 0 && (
              <Badge variant="destructive">Нарушений: {report.violations}</Badge>
            )}
            <Button variant="outline" size="sm" onClick={exportXlsx} disabled={!result}>
              <FileSpreadsheet /> XLSX
            </Button>
            <Button variant="outline" size="sm" onClick={exportCsv} disabled={!result}>
              <FileDown /> CSV
            </Button>
            <Button variant="outline" size="sm" onClick={exportMd} disabled={!result}>
              <FileText /> Markdown
            </Button>
            <Button variant="outline" size="sm" onClick={() => void copyMd()} disabled={!result}>
              <ClipboardCopy /> Копировать
            </Button>
          </div>
        </CardContent>
      </Card>

      {result && (
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <MoveRight className="size-4" />
          Нажмите на человека в команде, чтобы перенести его в другую команду
          {manual && (
            <>
              <Badge variant="secondary">Состав изменён вручную</Badge>
              <Button variant="outline" size="sm" className="ml-auto" onClick={() => useStore.getState().resetManual()}>
                <Undo2 /> Отменить правки
              </Button>
            </>
          )}
        </div>
      )}

      {errors.length > 0 && (
        <div className="flex flex-col gap-2">
          {errors.map((err, i) => (
            <Alert key={i} variant="destructive">
              <XCircle />
              <AlertTitle>Распределение не выполнено</AlertTitle>
              <AlertDescription>{err}</AlertDescription>
            </Alert>
          ))}
          <Button variant="outline" className="self-start" onClick={onGoRules}>
            Перейти к настройкам
          </Button>
        </div>
      )}

      {!result && errors.length === 0 && (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center gap-3 py-14 text-center">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
              <Dices className="size-7" />
            </div>
            <p className="max-w-md text-sm text-muted-foreground">
              Нажмите «Распределить», чтобы сформировать {useStore.getState().config.count} команд
              из {participants.length} участников
            </p>
          </CardContent>
        </Card>
      )}

      {/* Команды */}
      {result && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {result.teams.map((ids, t) => {
            const stats = report?.teams[t]
            return (
              <Card key={t} className="anim-rise gap-3" style={{ animationDelay: `${t * 60}ms` }}>
                <CardHeader className="gap-1.5">
                  <CardTitle className="flex items-center gap-2.5 text-base">
                    <span
                      className="flex size-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold text-white tabular-nums"
                      style={{ background: `var(--chart-${(t % 5) + 1})` }}
                    >
                      {t + 1}
                    </span>
                    <span className="truncate">{result.teamNames[t]}</span>
                    {(() => {
                      const n = Math.max(participants.length, result.teams.length)
                      const out = ids.length < effectiveMinSize(n, result.teams.length, config) || ids.length > effectiveMaxSize(n, result.teams.length, config)
                      return out ? <Badge variant="destructive" className="shrink-0">вне лимита</Badge> : null
                    })()}
                    <Badge variant="secondary" className="ml-auto shrink-0 tabular-nums">{ids.length} чел.</Badge>
                  </CardTitle>
                  {stats && balanceColumns.length > 0 && (
                    <CardDescription className="whitespace-pre-line">
                      {balanceColumns.map((cid) => {
                        const col = columns.find((c) => c.id === cid)!
                        if (col.type === 'number') {
                          return `Σ ${col.title}: ${stats.sums[cid] ?? 0}`
                        }
                        const counts = stats.categoryCounts[cid] ?? {}
                        const s = Object.entries(counts)
                          .map(([v, c]) => `${v} ${c}`)
                          .join(', ')
                        return `${col.title}: ${s || '—'}`
                      }).join('\n')}
                    </CardDescription>
                  )}
                </CardHeader>
                <CardContent className="flex flex-wrap gap-1.5">
                  {ids.map((id) => {
                    const e = byId.get(id)
                    if (!e) return null
                    const attrs = columns
                      .map((c) => e.attrs[c.id])
                      .filter(Boolean)
                      .join(' · ')
                    return (
                      <DropdownMenu key={id}>
                        <DropdownMenuTrigger
                          render={
                            <button
                              type="button"
                              title={attrs}
                              className="inline-flex cursor-pointer flex-col rounded-lg border bg-background px-2.5 py-1 text-left text-sm transition-colors hover:border-ring hover:bg-accent focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                            />
                          }
                        >
                          {e.name || 'Без имени'}
                          {attrs && <span className="text-[11px] leading-tight text-muted-foreground">{attrs}</span>}
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start" className="min-w-52">
                          <DropdownMenuLabel>Переместить в</DropdownMenuLabel>
                          <DropdownMenuSeparator />
                          {result.teamNames.map((name, to) =>
                            to === t ? null : (
                              <DropdownMenuItem key={to} onClick={() => useStore.getState().movePerson(id, to)}>
                                <span
                                  className="size-2 shrink-0 rounded-full"
                                  style={{ background: `var(--chart-${(to % 5) + 1})` }}
                                />
                                {name}
                              </DropdownMenuItem>
                            ),
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )
                  })}
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {/* Отчёт по правилам */}
      {report && report.rules.length > 0 && (
        <Card>
          <CardHeader className="gap-1.5">
            <CardTitle className="text-base">Отчёт по правилам</CardTitle>
            <CardDescription>
              Выполнено: {okRules.length} · Нарушено: {violated.length} · Пропущено: {skipped.length}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-1.5">
            {violated.map((r) => (
              <div key={r.ruleId} className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-2.5 text-sm">
                <XCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
                <div>
                  <span className="font-medium">{r.title}</span>{' '}
                  <Badge variant="destructive" className="ml-1 h-5 px-1.5 text-[11px]">
                    {statusLabel[r.status]}
                  </Badge>
                  <div className="text-muted-foreground">{r.details}</div>
                </div>
              </div>
            ))}
            {okRules.map((r) => (
              <div key={r.ruleId} className="flex items-start gap-2 rounded-lg border p-2.5 text-sm">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                <div>
                  <span className="font-medium">{r.title}</span>
                  <div className="text-muted-foreground">{r.details}</div>
                </div>
              </div>
            ))}
            {skipped.map((r) => (
              <div key={r.ruleId} className={cn('flex items-start gap-2 rounded-lg border p-2.5 text-sm opacity-60')}>
                <MinusCircle className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <div>
                  <span className="font-medium">{r.title}</span>
                  <div className="text-muted-foreground">{r.details}</div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
