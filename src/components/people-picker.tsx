import { useState } from 'react'
import { Check, ChevronDown, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'

export interface PersonOption {
  id: string
  name: string
  hint?: string
}

/** Мультивыбор людей с поиском (для правил «вместе»/«раздельно») */
export function PeoplePicker({
  people,
  selected,
  onChange,
  placeholder = 'Выберите людей…',
  className,
}: {
  people: PersonOption[]
  selected: string[]
  onChange: (ids: string[]) => void
  placeholder?: string
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const byId = new Map(people.map((p) => [p.id, p] as const))
  const label =
    selected.length === 0
      ? placeholder
      : selected.map((id) => byId.get(id)?.name ?? '?').join(', ')

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            role="combobox"
            className={cn('h-8 w-full max-w-96 justify-between font-normal', selected.length === 0 && 'text-muted-foreground', className)}
          >
            <span className="truncate">{label}</span>
            <ChevronDown className="size-4 shrink-0 opacity-50" />
          </Button>
        }
      />
      <PopoverContent className="w-80 p-0" align="start">
        <Command>
          <CommandInput placeholder="Поиск по имени…" />
          <CommandList>
            <CommandEmpty>Ничего не найдено</CommandEmpty>
            <CommandGroup>
              {people.map((p) => (
                <CommandItem
                  key={p.id}
                  value={`${p.name} ${p.hint ?? ''}`}
                  onSelect={() => {
                    onChange(
                      selected.includes(p.id)
                        ? selected.filter((x) => x !== p.id)
                        : [...selected, p.id],
                    )
                  }}
                >
                  <Check className={cn('size-4', selected.includes(p.id) ? 'opacity-100' : 'opacity-0')} />
                  <span className="flex-1 truncate">{p.name}</span>
                  {p.hint && <span className="text-xs text-muted-foreground">{p.hint}</span>}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
        {selected.length > 0 && (
          <div className="border-t p-1">
            <Button variant="ghost" size="sm" className="w-full text-muted-foreground" onClick={() => onChange([])}>
              Очистить ({selected.length})
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}

/** Одиночный выбор человека (для «закрепить») */
export function PersonSelect({
  people,
  value,
  onChange,
  placeholder = 'Выберите человека…',
  className,
}: {
  people: PersonOption[]
  value: string
  onChange: (id: string) => void
  placeholder?: string
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const byId = new Map(people.map((p) => [p.id, p] as const))
  const label = value ? byId.get(value)?.name ?? placeholder : placeholder

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            role="combobox"
            className={cn('h-8 w-full max-w-72 justify-between font-normal', !value && 'text-muted-foreground', className)}
          >
            <Users className="size-4 shrink-0 opacity-50" />
            <span className="flex-1 truncate text-left">{label}</span>
            <ChevronDown className="size-4 shrink-0 opacity-50" />
          </Button>
        }
      />
      <PopoverContent className="w-72 p-0" align="start">
        <Command>
          <CommandInput placeholder="Поиск по имени…" />
          <CommandList>
            <CommandEmpty>Ничего не найдено</CommandEmpty>
            <CommandGroup>
              {people.map((p) => (
                <CommandItem
                  key={p.id}
                  value={`${p.name} ${p.hint ?? ''}`}
                  onSelect={() => {
                    onChange(p.id)
                    setOpen(false)
                  }}
                >
                  <Check className={cn('size-4', value === p.id ? 'opacity-100' : 'opacity-0')} />
                  <span className="flex-1 truncate">{p.name}</span>
                  {p.hint && <span className="text-xs text-muted-foreground">{p.hint}</span>}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
