import { useState } from 'react'
import { Moon, ShieldCheck, Shuffle, Sun } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Toaster } from '@/components/ui/sonner'
import { EmployeesTab } from '@/components/EmployeesTab'
import { RulesTab } from '@/components/RulesTab'
import { ResultsTab } from '@/components/ResultsTab'
import { useStore } from '@/store/useStore'

export default function App() {
  const [tab, setTab] = useState('employees')
  const employees = useStore((s) => s.employees)
  const rules = useStore((s) => s.rules)
  const theme = useStore((s) => s.theme)

  // тема применяется классом на <html> и сохраняется в стор
  document.documentElement.classList.toggle('dark', theme === 'dark')

  const participants = employees.filter((e) => e.selected).length

  return (
    <div className="flex min-h-svh flex-col">
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          <div className="flex size-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[var(--chart-1)] to-primary text-white shadow-lg shadow-primary/25">
            <Shuffle className="size-5" />
          </div>
          <div>
            <h1 className="text-lg leading-tight font-semibold tracking-tight">Командный рандомайзер</h1>
            <p className="text-sm text-muted-foreground">
              Сбалансированное распределение сотрудников по командам
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="ml-auto size-9 rounded-xl"
            title={theme === 'dark' ? 'Светлая тема' : 'Тёмная тема'}
            onClick={() => useStore.getState().setTheme(theme === 'dark' ? 'light' : 'dark')}
          >
            {theme === 'dark' ? <Sun className="size-4.5" /> : <Moon className="size-4.5" />}
          </Button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        <Tabs value={tab} onValueChange={(v) => setTab(String(v))} className="gap-5">
          <TabsList variant="line" className="h-auto w-full justify-between gap-1 rounded-xl bg-card px-2 ring-1 ring-border/80">
            <TabsTrigger value="employees" className="h-auto flex-1 justify-center gap-2 py-3">
              1. Сотрудники
              <Badge variant="secondary" className="px-1.5 tabular-nums">
                {employees.length}
              </Badge>
            </TabsTrigger>
            <TabsTrigger value="rules" className="h-auto flex-1 justify-center gap-2 py-3">
              2. Команды и правила
              <Badge variant="secondary" className="px-1.5 tabular-nums">
                {rules.length}
              </Badge>
            </TabsTrigger>
            <TabsTrigger value="result" className="h-auto flex-1 justify-center gap-2 py-3">
              3. Результат
              <Badge variant="secondary" className="px-1.5 tabular-nums">
                {participants}
              </Badge>
            </TabsTrigger>
          </TabsList>
          <TabsContent value="employees">
            <EmployeesTab onNext={() => setTab('rules')} />
          </TabsContent>
          <TabsContent value="rules">
            <RulesTab onNext={() => setTab('result')} />
          </TabsContent>
          <TabsContent value="result">
            <ResultsTab onGoRules={() => setTab('rules')} />
          </TabsContent>
        </Tabs>
      </main>

      <footer className="mt-auto border-t bg-background">
        <div className="mx-auto flex max-w-6xl items-center gap-1.5 px-4 py-1.5 text-[11px] text-muted-foreground/80">
          <ShieldCheck className="size-3" />
          Всё считается локально в браузере; данные сохраняются только на вашем устройстве.
        </div>
      </footer>

      <Toaster richColors position="top-center" />
    </div>
  )
}
