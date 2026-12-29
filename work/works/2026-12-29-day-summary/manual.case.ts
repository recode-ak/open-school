import type { ChatCase } from 'dmg-ui/tg-bot/testing';

/**
 * Приёмка итога дня живым прогоном, третий из трёх кейсов (после учёбы и задач,
 * в том же мире; проходит и на свежем `core-education`).
 *
 * Время: кейс считает, что сейчас 09:00 школы. Стенограмма (`case:walk`) так и
 * начинается; в живом боте перед панелью отправь `/clock 09:00`.
 *
 * Кнопка «Стереть» называется днём и учебным проектом. Значения по умолчанию —
 * для свежего мира стенограммы. В живом прогоне после кейса учёбы:
 * `CASE_DAY='<дата из ответа /clock 09:00, вид «30 дек.»>'
 * CASE_PROJECT='Циклы и функции'`.
 */
const DAY = process.env.CASE_DAY ?? '23 сент.';
const PROJECT = process.env.CASE_PROJECT ?? 'Введение';

export const chatCase: ChatCase = {
  title: 'Итог дня: сводки в 22:00, запись о дне и «Стереть»',
  version: 1,
  steps: [
    // 21:50: занятие идёт, когда приходит сводка.
    { clock: '+770m' },
    {
      who: 'andrey',
      path: ['/start', '🎓 Моя учёба', '▶️ Начать занятие'],
      expect: 'Занятие',
      expectBtn: '✅ Выполнено',
    },
    { who: 'andrey', press: '✅ Выполнено', expect: 'Шаг 2/2' },
    { clock: '+15m', to: 'andrey', until: 'твой итог дня' },
    {
      who: 'andrey',
      pressIn: ['Шаг 2/2', '✅ Выполнено'],
      expect: 'пройден',
    },
    {
      who: 'dev',
      pressIn: ['Занимались: 1 из 1', '📋 Сравнение студентов'],
      expect: 'Андрей',
    },
    // За полночь: школа пишет день в polis.
    { clock: '+2h' },
    {
      who: 'andrey',
      path: [
        '/start',
        '🏫 Школа',
        '📚 Потоки',
        'JS Core — Поток 2',
        '📒 Мои записи в polis',
      ],
      expect: ['Эти записи видят все, и гости', PROJECT],
    },
    {
      who: 'andrey',
      press: `🗑 Стереть: ${DAY}, «${PROJECT}»`,
      expect: 'Стереть эту запись из polis?',
    },
    { who: 'andrey', press: 'Да', expect: ['сотрутся', 'ждёт стирания'] },
    { clock: '+10m' },
    {
      who: 'andrey',
      path: [
        '/start',
        '🏫 Школа',
        '📚 Потоки',
        'JS Core — Поток 2',
        '📒 Мои записи в polis',
      ],
      expect: 'слова стёрты',
    },
    {
      who: 'dev',
      path: ['/start', '🛠️ Менторинг', 'JS Core — Поток 2', '📒 Записи в polis'],
      expect: 'Итог дня школы',
    },
  ],
};
