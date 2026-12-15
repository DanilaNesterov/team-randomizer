import type { Column, Employee, Rule, TeamConfig } from './types'

export const DEMO_COLUMNS: Column[] = [
  { id: 'demo-role', title: 'Роль', type: 'text' },
  { id: 'demo-grade', title: 'Грейд', type: 'text' },
  { id: 'demo-exp', title: 'Опыт, лет', type: 'number' },
  { id: 'demo-city', title: 'Город', type: 'text' },
]

interface DemoPerson {
  name: string
  role: string
  grade: string
  exp: number
  city: string
}

const PEOPLE: DemoPerson[] = [
  { name: 'Анна Смирнова', role: 'Backend', grade: 'Middle', exp: 4, city: 'Москва' },
  { name: 'Борис Орлов', role: 'Frontend', grade: 'Senior', exp: 8, city: 'Москва' },
  { name: 'Вера Кузнецова', role: 'QA', grade: 'Junior', exp: 1, city: 'Санкт-Петербург' },
  { name: 'Глеб Морозов', role: 'DevOps', grade: 'Middle', exp: 5, city: 'Москва' },
  { name: 'Дарья Волкова', role: 'Backend', grade: 'Senior', exp: 9, city: 'Санкт-Петербург' },
  { name: 'Егор Павлов', role: 'Frontend', grade: 'Junior', exp: 2, city: 'Москва' },
  { name: 'Жанна Соколова', role: 'Аналитик', grade: 'Middle', exp: 4, city: 'Екатеринбург' },
  { name: 'Захар Лебедев', role: 'QA', grade: 'Middle', exp: 3, city: 'Москва' },
  { name: 'Ирина Новикова', role: 'PM', grade: 'Senior', exp: 10, city: 'Москва' },
  { name: 'Кирилл Фёдоров', role: 'Backend', grade: 'Junior', exp: 1, city: 'Санкт-Петербург' },
  { name: 'Лада Егорова', role: 'Frontend', grade: 'Middle', exp: 6, city: 'Екатеринбург' },
  { name: 'Максим Медведев', role: 'DevOps', grade: 'Senior', exp: 11, city: 'Москва' },
  { name: 'Нина Захарова', role: 'QA', grade: 'Senior', exp: 7, city: 'Санкт-Петербург' },
  { name: 'Олег Виноградов', role: 'Backend', grade: 'Middle', exp: 5, city: 'Москва' },
  { name: 'Полина Романова', role: 'Аналитик', grade: 'Junior', exp: 2, city: 'Москва' },
  { name: 'Руслан Кириллов', role: 'Frontend', grade: 'Middle', exp: 4, city: 'Санкт-Петербург' },
  { name: 'Светлана Николаева', role: 'PM', grade: 'Middle', exp: 6, city: 'Москва' },
  { name: 'Тимур Александров', role: 'Backend', grade: 'Junior', exp: 2, city: 'Екатеринбург' },
  { name: 'Ульяна Дмитриева', role: 'QA', grade: 'Middle', exp: 4, city: 'Москва' },
  { name: 'Филипп Константинов', role: 'Frontend', grade: 'Senior', exp: 9, city: 'Москва' },
  { name: 'Харитина Игнатьева', role: 'DevOps', grade: 'Junior', exp: 1, city: 'Санкт-Петербург' },
  { name: 'Чулпан Ахметова', role: 'Аналитик', grade: 'Senior', exp: 8, city: 'Екатеринбург' },
  { name: 'Шамиль Юсупов', role: 'Backend', grade: 'Middle', exp: 5, city: 'Москва' },
  { name: 'Эльвира Хасанова', role: 'Frontend', grade: 'Junior', exp: 2, city: 'Москва' },
]

export const DEMO_EMPLOYEES: Employee[] = PEOPLE.map((p, i) => ({
  id: `demo-${i + 1}`,
  name: p.name,
  selected: true,
  attrs: {
    'demo-role': p.role,
    'demo-grade': p.grade,
    'demo-exp': p.exp,
    'demo-city': p.city,
  },
}))

export const DEMO_RULES: Rule[] = [
  { id: 'demo-r1', kind: 'balance', columnId: 'demo-role', weight: 1 },
  { id: 'demo-r2', kind: 'balance', columnId: 'demo-grade', weight: 1 },
  { id: 'demo-r3', kind: 'balance', columnId: 'demo-exp', weight: 1 },
  { id: 'demo-r4', kind: 'together', members: ['demo-1', 'demo-6'] },
  { id: 'demo-r5', kind: 'separate', members: ['demo-2', 'demo-3'] },
]

export const DEMO_CONFIG: TeamConfig = {
  count: 4,
  minSize: null,
  maxSize: null,
  names: ['Команда 1', 'Команда 2', 'Команда 3', 'Команда 4'],
}
