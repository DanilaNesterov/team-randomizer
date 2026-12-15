import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { ChevronsUpDown, FileUp, Plus, Sparkles, Trash2, Upload, X } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { parseDelimitedText, parseFile, type ParsedTable } from '@/lib/import'
import { useStore } from '@/store/useStore'
import { cn } from '@/lib/utils'

const DELIMITERS: { value: string; label: string }[] = [
  { value: '', label: 'Авто' },
  { value: ';', label: '; точка с запятой' },
  { value: ',', label: ', запятая' },
  { value: '\t', label: 'Tab' },
  { value: ' ', label: 'Пробел' },
]

export function EmployeesTab({ onNext }: { onNext: () => void }) {
  const columns = useStore((s) => s.columns)
  const employees = useStore((s) => s.employees)
  const setAllSelected = useStore((s) => s.setAllSelected)

  const [text, setText] = useState('')
  const [delimiter, setDelimiter] = useState('')
  const [header, setHeader] = useState(true)
  const [dragOver, setDragOver] = useState(false)
  const [preview, setPreview] = useState<ParsedTable | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const selectedCount = employees.filter((e) => e.selected).length
  const allSelected = employees.length > 0 && selectedCount === employees.length

  const handleFile = async (file: File | undefined | null) => {
    if (!file) return
    try {
      const parsed = await parseFile(file)
      if (!parsed) {
        toast.error('Не удалось разобрать файл: данных не найдено')
        return
      }
      setPreview(parsed)
    } catch {
      toast.error('Ошибка чтения файла')
    }
  }

  const parseText = () => {
    const parsed = parseDelimitedText(text, { delimiter, header })
    if (!parsed) {
      toast.error('Не удалось разобрать текст: проверьте формат')
      return
    }
    setPreview(parsed)
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Источники данных */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="gap-3">
          <CardHeader className="gap-1.5">
            <CardTitle className="flex items-center gap-2 text-base">
              <FileUp className="size-4 text-muted-foreground" /> Файл
            </CardTitle>
            <CardDescription>CSV, TSV, TXT или Excel (xlsx)</CardDescription>
          </CardHeader>
          <CardContent>
            <div
              className={cn(
                'flex h-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed text-sm text-muted-foreground transition-colors hover:border-ring hover:bg-accent/50',
                dragOver && 'border-ring bg-accent',
              )}
              onClick={() => fileRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault()
                setDragOver(true)
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault()
                setDragOver(false)
                void handleFile(e.dataTransfer.files?.[0])
              }}
            >
              <Upload className="size-5" />
              <span>Перетащите файл или нажмите</span>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.tsv,.txt,.xlsx,.xls,.xlsm"
              className="hidden"
              onChange={(e) => {
                void handleFile(e.target.files?.[0])
                e.target.value = ''
              }}
            />
          </CardContent>
        </Card>

        <Card className="gap-3">
          <CardHeader className="gap-1.5">
            <CardTitle className="flex items-center gap-2 text-base">
              <ChevronsUpDown className="size-4 text-muted-foreground" /> Текст
            </CardTitle>
            <CardDescription>Вставьте строки вида «Имя; Роль; Грейд…»</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <Textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={'Анна; Backend; Middle\nБорис; QA; Senior'}
              className="min-h-16 text-sm"
            />
            <div className="flex items-center gap-2">
              <DropdownMenu>
                <DropdownMenuTrigger render={<Button variant="outline" size="sm" className="gap-1" />}>
                  {DELIMITERS.find((d) => d.value === delimiter)?.label ?? 'Авто'}
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  {DELIMITERS.map((d) => (
                    <DropdownMenuItem key={d.label} onClick={() => setDelimiter(d.value)}>
                      {d.label}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
              <Label className="flex items-center gap-1.5 text-xs font-normal text-muted-foreground">
                <Switch checked={header} onCheckedChange={(v) => setHeader(v)} />
                заголовки в 1-й строке
              </Label>
              <Button size="sm" className="ml-auto" disabled={!text.trim()} onClick={parseText}>
                Разобрать
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="gap-3">
          <CardHeader className="gap-1.5">
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="size-4 text-muted-foreground" /> Быстрый старт
            </CardTitle>
            <CardDescription>Демо-набор из 24 человек с правилами</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                useStore.getState().loadDemo()
                toast.success('Демо-данные загружены')
              }}
            >
              Загрузить демо-данные
            </Button>
            <Button
              variant="ghost"
              className="text-muted-foreground"
              disabled={employees.length === 0}
              onClick={() => useStore.getState().resetAll()}
            >
              Очистить всё
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Таблица сотрудников */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center gap-2">
          <div className="mr-auto">
            <CardTitle className="text-base">Сотрудники</CardTitle>
            <CardDescription>
              Участвуют в распределении: {selectedCount} из {employees.length}
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={() => setAllSelected(!allSelected)} disabled={employees.length === 0}>
            {allSelected ? 'Снять выбор' : 'Выбрать всех'}
          </Button>
          <Button variant="outline" size="sm" onClick={() => useStore.getState().addEmployee()}>
            <Plus /> Сотрудник
          </Button>
          <Button variant="outline" size="sm" onClick={() => useStore.getState().addColumn()}>
            <Plus /> Колонка
          </Button>
        </CardHeader>
        <CardContent>
          {employees.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              Пока никого нет. Загрузите файл, вставьте текст, добавьте вручную или нажмите «Демо-данные».
            </p>
          ) : (
            <div className="overflow-x-auto rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead className="w-10">
                      <Checkbox
                        checked={allSelected}
                        onCheckedChange={(v) => setAllSelected(v === true)}
                        aria-label="Выбрать всех"
                      />
                    </TableHead>
                    <TableHead className="min-w-44">Имя</TableHead>
                    {columns.map((col) => (
                      <TableHead key={col.id} className="min-w-36">
                        <div className="flex items-center gap-1">
                          <Input
                            value={col.title}
                            onChange={(e) => useStore.getState().updateColumn(col.id, { title: e.target.value })}
                            className="h-7 border-transparent bg-transparent px-1 font-medium"
                          />
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-6 px-1.5 text-[11px] text-muted-foreground"
                            onClick={() =>
                              useStore.getState().updateColumn(col.id, { type: col.type === 'number' ? 'text' : 'number' })
                            }
                            title="Переключить тип текст/число"
                          >
                            {col.type === 'number' ? '123' : 'АБВ'}
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-6 text-muted-foreground hover:text-destructive"
                            onClick={() => useStore.getState().removeColumn(col.id)}
                            title="Удалить колонку"
                          >
                            <X />
                          </Button>
                        </div>
                      </TableHead>
                    ))}
                    <TableHead className="w-10" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {employees.map((emp) => (
                    <TableRow key={emp.id}>
                      <TableCell>
                        <Checkbox
                          checked={emp.selected}
                          onCheckedChange={(v) => useStore.getState().updateEmployee(emp.id, { selected: v === true })}
                          aria-label={`Выбрать ${emp.name}`}
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          value={emp.name}
                          onChange={(e) => useStore.getState().updateEmployee(emp.id, { name: e.target.value })}
                          placeholder="Имя"
                          className="h-8 border-transparent bg-transparent px-2 hover:border-input focus-visible:border-input"
                        />
                      </TableCell>
                      {columns.map((col) => (
                        <TableCell key={col.id}>
                          <Input
                            value={String(emp.attrs[col.id] ?? '')}
                            inputMode={col.type === 'number' ? 'decimal' : 'text'}
                            onChange={(e) => useStore.getState().updateAttr(emp.id, col.id, e.target.value)}
                            className="h-8 border-transparent bg-transparent px-2 hover:border-input focus-visible:border-input"
                          />
                        </TableCell>
                      ))}
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-7 text-muted-foreground hover:text-destructive"
                          onClick={() => useStore.getState().removeEmployee(emp.id)}
                          title="Удалить"
                        >
                          <Trash2 />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
          {employees.length > 1 && (
            <div className="mt-4 flex justify-end">
              <Button onClick={onNext}>Далее: команды и правила</Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Предпросмотр импорта */}
      <Dialog open={preview !== null} onOpenChange={(o) => !o && setPreview(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Импорт данных</DialogTitle>
            <DialogDescription>
              {preview && (
                <>
                  Строк: {preview.rows.length}. Первая колонка — имя, остальные — параметры
                  {header ? '' : ' (заголовки сгенерированы)'}.
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          {preview && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap gap-1.5">
                {preview.columns.map((c, i) => (
                  <Badge key={i} variant="secondary" className="gap-1">
                    {c.title}
                    <span className="text-[10px] text-muted-foreground">{c.type === 'number' ? 'число' : 'текст'}</span>
                  </Badge>
                ))}
              </div>
              <div className="max-h-56 overflow-auto rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/50">
                      {preview.columns.map((c, i) => (
                        <TableHead key={i} className="text-xs">
                          {c.title}
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {preview.rows.slice(0, 6).map((row, i) => (
                      <TableRow key={i}>
                        {row.map((v, j) => (
                          <TableCell key={j} className="text-xs">
                            {String(v)}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              {preview.rows.length > 6 && (
                <p className="text-xs text-muted-foreground">…и ещё {preview.rows.length - 6} строк</p>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setPreview(null)}>
              Отмена
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                if (preview) useStore.getState().appendTable(preview)
                setPreview(null)
                toast.success('Добавлено к текущему списку')
              }}
            >
              Добавить к текущим
            </Button>
            <Button
              onClick={() => {
                if (preview) useStore.getState().replaceTable(preview)
                setPreview(null)
                toast.success('Список заменён')
              }}
            >
              Заменить всё
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
