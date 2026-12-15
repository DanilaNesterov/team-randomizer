import { useMemo } from 'react'
import { Link2, Pin, Scale, Split, Trash2, TriangleAlert } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { effectiveMaxSize, effectiveMinSize, validate } from '@/lib/solver'
import type { Rule } from '@/lib/types'
import { useStore } from '@/store/useStore'
import { PeoplePicker, PersonSelect } from '@/components/people-picker'

export function RulesTab({ onNext }: { onNext: () => void }) {
  const columns = useStore((s) => s.columns)
  const employees = useStore((s) => s.employees)
  const config = useStore((s) => s.config)
  const rules = useStore((s) => s.rules)

  const participants = employees.filter((e) => e.selected)
  const people = participants.map((e) => ({
    id: e.id,
    name: e.name || 'Без имени',
    hint: columns
      .slice(0, 2)
      .map((c) => e.attrs[c.id])
      .filter(Boolean)
      .join(' · '),
  }))

  const errors = useMemo(
    () =>
      validate({
        employees: participants,
        config,
        rules,
        seed: 0,
      }),
    [participants, config, rules],
  )

  const n = Math.max(participants.length, config.count)
  const minEff = effectiveMinSize(n, config.count, config)
  const maxEff = effectiveMaxSize(n, config.count, config)

  const numField = (value: number | null, setter: (v: number | null) => void, ph: string) => (
    <Input
      type="number"
      min={1}
      value={value ?? ''}
      placeholder={ph}
      onChange={(e) => {
        const raw = e.target.value
        setter(raw === '' ? null : Math.max(1, Math.floor(Number(raw) || 1)))
      }}
      className="h-8"
    />
  )

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader className="gap-1.5">
          <CardTitle className="text-base">Команды</CardTitle>
          <CardDescription>
            Участников: {participants.length}. Размер по умолчанию: {minEff}–{maxEff} чел.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <Label>Количество команд</Label>
              <Input
                type="number"
                min={2}
                max={50}
                value={config.count}
                onChange={(e) => useStore.getState().setCount(Math.max(2, Math.min(50, Math.floor(Number(e.target.value) || 2))))}
                className="h-8 w-28"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Мин. размер</Label>
              {numField(config.minSize, (v) => useStore.getState().setConfig({ minSize: v }), `авто (${minEff})`)}
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Макс. размер</Label>
              {numField(config.maxSize, (v) => useStore.getState().setConfig({ maxSize: v }), `авто (${maxEff})`)}
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Названия команд</Label>
            <div className="flex flex-wrap gap-2">
              {config.names.map((name, i) => (
                <Input
                  key={i}
                  value={name}
                  onChange={(e) => useStore.getState().setTeamName(i, e.target.value)}
                  className="h-8 w-44"
                  placeholder={`Команда ${i + 1}`}
                />
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center gap-2">
          <div className="mr-auto">
            <CardTitle className="text-base">Правила</CardTitle>
            <CardDescription>Ограничения размещения и параметры баланса</CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={() => useStore.getState().addRule('together')}>
            <Link2 /> Вместе
          </Button>
          <Button variant="outline" size="sm" onClick={() => useStore.getState().addRule('separate')}>
            <Split /> Раздельно
          </Button>
          <Button variant="outline" size="sm" onClick={() => useStore.getState().addRule('balance')}>
            <Scale /> Баланс
          </Button>
          <Button variant="outline" size="sm" onClick={() => useStore.getState().addRule('pin')}>
            <Pin /> Закрепить
          </Button>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {rules.length === 0 && (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Правил пока нет. «Вместе» — держит людей в одной команде, «Раздельно» — в разных,
              «Баланс» — выравнивает параметр по командам, «Закрепить» — фиксирует человека в команде.
            </p>
          )}
          {rules.map((rule) => (
            <RuleRow key={rule.id} rule={rule} people={people} />
          ))}
        </CardContent>
      </Card>

      {errors.length > 0 && (
        <div className="flex flex-col gap-2">
          {errors.map((err, i) => (
            <Alert key={i} variant="destructive">
              <TriangleAlert />
              <AlertTitle>Распределение невозможно</AlertTitle>
              <AlertDescription>{err}</AlertDescription>
            </Alert>
          ))}
        </div>
      )}

      <div className="flex justify-end">
        <Button onClick={onNext} disabled={participants.length < 2}>
          Далее: результат
        </Button>
      </div>
    </div>
  )
}

function RuleRow({ rule, people }: { rule: Rule; people: { id: string; name: string; hint?: string }[] }) {
  const columns = useStore((s) => s.columns)
  const config = useStore((s) => s.config)
  const update = (patch: Record<string, unknown>) => useStore.getState().updateRule(rule.id, patch)
  const remove = () => useStore.getState().removeRule(rule.id)

  const icon =
    rule.kind === 'together' ? <Link2 className="size-4" /> :
    rule.kind === 'separate' ? <Split className="size-4" /> :
    rule.kind === 'balance' ? <Scale className="size-4" /> :
    <Pin className="size-4" />
  const label =
    rule.kind === 'together' ? 'Вместе' :
    rule.kind === 'separate' ? 'Раздельно' :
    rule.kind === 'balance' ? 'Баланс' : 'Закрепить'

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border p-2.5">
      <span className="flex w-24 shrink-0 items-center gap-1.5 text-sm font-medium">
        {icon} {label}
      </span>

      {rule.kind === 'together' && (
        <>
          <PeoplePicker
            people={people}
            selected={rule.members}
            onChange={(members) => update({ members })}
            placeholder="Кого держать вместе (2+)"
          />
          <span className="text-xs text-muted-foreground">одна команда</span>
        </>
      )}

      {rule.kind === 'separate' && (
        <>
          <PeoplePicker
            people={people}
            selected={rule.members}
            onChange={(members) => update({ members })}
            placeholder="Кого разнести (2+)"
          />
          <span className="text-xs text-muted-foreground">разные команды</span>
        </>
      )}

      {rule.kind === 'balance' && (
        <>
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" size="sm" className="max-w-52" />}>
              <Scale className="size-3.5" />
              <span className="truncate">
                {columns.find((c) => c.id === rule.columnId)?.title ?? 'Выберите параметр'}
              </span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              {columns.length === 0 && (
                <div className="px-2 py-1.5 text-xs text-muted-foreground">Сначала добавьте колонки</div>
              )}
              {columns.map((c) => (
                <DropdownMenuItem key={c.id} onClick={() => update({ columnId: c.id })}>
                  {c.title}
                  <span className="ml-1 text-xs text-muted-foreground">
                    {c.type === 'number' ? '(суммы)' : '(состав)'}
                  </span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            вес
            <Input
              type="number"
              min={0}
              max={5}
              step={0.1}
              value={rule.weight}
              onChange={(e) => update({ weight: Math.max(0, Math.min(5, Number(e.target.value) || 0)) })}
              className="h-7 w-16"
            />
          </span>
        </>
      )}

      {rule.kind === 'pin' && (
        <>
          <PersonSelect people={people} value={rule.personId} onChange={(personId) => update({ personId })} />
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" size="sm" />}>
              {config.names[rule.teamIndex] ?? 'Команда?'}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              {config.names.map((name, i) => (
                <DropdownMenuItem key={i} onClick={() => update({ teamIndex: i })}>
                  {name}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </>
      )}

      <Button
        variant="ghost"
        size="icon"
        className="ml-auto size-7 text-muted-foreground hover:text-destructive"
        onClick={remove}
        title="Удалить правило"
      >
        <Trash2 />
      </Button>
    </div>
  )
}
