import type { ChatCase } from 'dmg-ui/tg-bot/testing';

const STREAM = 'JS Core — Поток 2';
const CARD = ['/start', 'Школа', 'Потоки', STREAM] as const;
const MENTORING = ['/start', 'Менторинг', STREAM] as const;
const KEY = 'week1';

/** Просится в идущий поток, ментор принимает. */
const joins = (who: string, name: string): ChatCase['steps'] => [
  { who, path: [...CARD, 'Записаться'], expect: 'Введи кодовое слово' },
  { who, say: KEY, to: 'dev', expect: `${name} просится в поток` },
  {
    who: 'dev',
    pressIn: [`${name} просится в поток`, 'К задаче'],
    expectBtn: 'Принять',
  },
  { who: 'dev', press: 'Принять', expect: 'Принять заявку?' },
  { who: 'dev', press: 'Да', to: who, expect: 'Ментор принял тебя' },
];

/**
 * Строка сводки у ментора: сверяется кнопкой под сообщением с ней. Меню между
 * строками — чтобы тот же экран открылся заново, а не «не изменился».
 */
const mentorSees = (line: string): ChatCase['steps'] => [
  { who: 'dev', say: '/start', expectBtn: 'Менторинг' },
  {
    who: 'dev',
    pressIn: [line, '📋 Сравнение студентов'],
    expect: 'Порядок: по состоянию',
  },
];

/**
 * Приёмка итога недели: Кандидат учится, Андрей сделал один шаг, Гость ушёл на
 * паузу, Дмитрий не начинал. Мир — свежий `core-education`.
 *
 * Время: кейс считает, что сейчас 09:00 школы; в живом боте перед панелью
 * отправь `/clock 09:00`. День недели — любой: учатся все в день запуска, а
 * дальше кейс семь раз идёт на сутки вперёд, и один из этих дней — понедельник,
 * который говорит о неделе запуска. Сводку ищет по её строкам, а не по дню.
 */
export const chatCase: ChatCase = {
  title: 'Итог недели: сводки студенту и ментору в понедельник',
  version: 1,
  steps: [
    {
      who: 'dev',
      path: [...MENTORING, 'Изменить', 'Кодовое слово'],
      expect: 'Введи: Кодовое слово',
    },
    { who: 'dev', say: KEY, expect: KEY },
    ...joins('candidate', 'Кандидат'),
    ...joins('guest', 'Гость'),
    ...joins('dmitry', 'Дмитрий'),

    // Кандидат заканчивает учебный проект.
    {
      who: 'candidate',
      path: ['/start', '🎓 Моя учёба', '▶️ Начать занятие'],
      expect: 'Шаг 1/2',
    },
    { who: 'candidate', press: '✅ Выполнено', expect: 'Шаг 2/2' },
    { who: 'candidate', press: '✅ Выполнено', expect: 'пройден' },
    {
      who: 'candidate',
      press: '▶️ Следующий урок',
      expect: 'Условные операторы',
    },
    {
      who: 'candidate',
      press: '✅ Выполнено',
      expect: 'Проект «Введение» пройден',
    },
    // Андрей в потоке давно и за неделю делает один шаг.
    {
      who: 'andrey',
      path: ['/start', '🎓 Моя учёба', '▶️ Начать занятие'],
      expect: 'Шаг 1/2',
    },
    { who: 'andrey', press: '✅ Выполнено', expect: 'Шаг 2/2' },
    // Гость берёт паузу дольше недели.
    {
      who: 'guest',
      path: ['/start', '🎓 Моя учёба', '⏸ Пауза', 'Две недели'],
      expect: 'На паузе по',
    },

    // Семь дней: среди них — понедельник.
    { clock: '+24h' },
    { clock: '+24h' },
    { clock: '+24h' },
    { clock: '+24h' },
    { clock: '+24h' },
    { clock: '+24h' },
    { clock: '+24h' },

    ...mentorSees('Учились: 2 из 3'),
    ...mentorSees('Дмитрий — шагов ещё не было'),
    ...mentorSees('Андрей — 1 шаг за 1 день'),
    ...mentorSees('Кандидат — 3 шага за 1 день'),
    ...mentorSees('На паузе: Гость'),
    {
      who: 'candidate',
      pressIn: ['закончен проект 1/2 «Введение»', '🎓 Моя учёба'],
      expect: STREAM,
    },
    {
      who: 'andrey',
      pressIn: ['за эту неделю: 1', '🎓 Моя учёба'],
      expect: STREAM,
    },
  ],
};
