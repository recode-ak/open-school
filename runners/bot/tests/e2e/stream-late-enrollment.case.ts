import type { ChatCase } from 'dmg-ui/tg-bot/testing';

const STREAM = 'JS Core — Поток 2';
const CARD = ['/start', 'Школа', 'Потоки', STREAM] as const;
const MENTORING = ['/start', 'Менторинг', STREAM] as const;

/**
 * Образец кейса живого прогона: запись в поток, который уже идёт, — заявка,
 * «Принять», «Отклонить», возврат выбывшего. Мир — `core-education`. Идёт в
 * мире (`bun run case:walk`) и на панели (`bun run case:live`) — порядок в
 * `docs/guides/testing/live-run.md`.
 */
export const chatCase: ChatCase = {
  title: 'Запись в идущий поток',
  version: 1,
  steps: [
    // Кодовое слово потока ставит ментор.
    { who: 'dev', path: [...MENTORING, 'Изменить', 'Кодовое слово'] },
    { who: 'dev', say: 'late1', expect: 'late1' },

    // Гость просится — ментору «Новое дело», оттуда «Принять».
    { who: 'guest', path: [...CARD, 'Записаться'] },
    {
      who: 'guest',
      say: 'late1',
      to: 'dev',
      expect: `Гость просится в поток «${STREAM}»`,
    },
    { who: 'guest', path: [...CARD, 'Записаться'], expect: 'Заявка подана' },
    {
      who: 'dev',
      pressIn: ['Гость просится в поток', 'К задаче'],
      expectBtn: 'Принять',
    },
    { who: 'dev', press: 'Принять', expect: 'Принять заявку?' },
    {
      who: 'dev',
      press: 'Да',
      to: 'guest',
      expect: 'Ментор принял тебя в поток',
    },

    // Кандидату ментор отказывает с причиной. Строка списка заявок несёт дату —
    // кейс её не нажимает: на живом боте дата другая.
    { who: 'candidate', path: [...CARD, 'Записаться'] },
    {
      who: 'candidate',
      say: 'late1',
      to: 'dev',
      expect: 'Кандидат просится в поток',
    },
    {
      who: 'dev',
      pressIn: ['Кандидат просится в поток', 'К задаче'],
      expectBtn: 'Отклонить',
    },
    { who: 'dev', press: 'Отклонить' },
    {
      who: 'dev',
      say: 'Нет мест в группе',
      to: 'candidate',
      expect: ['Ментор отклонил', 'Нет мест в группе'],
    },

    // Заявки на карточке потока видит ментор, администратор — нет.
    { who: 'dmitry', path: [...CARD, 'Записаться'] },
    { who: 'dmitry', say: 'late1', expect: 'Заявка отправлена' },
    {
      who: 'admin',
      path: CARD,
      expectBtn: 'Студенты',
      absentBtn: 'Заявки (1)',
    },
    { who: 'dev', path: MENTORING, expectBtn: 'Заявки (1)' },

    // Андрей уходит; вернуть его может ментор, администратор — нет.
    { who: 'andrey', path: [...CARD, 'Покинуть учёбу'] },
    { who: 'andrey', press: 'Да', to: 'dev', expect: 'покинул учёбу' },
    // «След.» есть и на прежнем экране: путь ждёт новый, иначе панель нажмёт старую.
    {
      who: 'admin',
      path: [...CARD, 'Студенты', 'Показать выбывших'],
      expectBtn: 'Скрыть выбывших',
    },
    {
      who: 'admin',
      press: 'След.',
      expect: 'Андрей',
      absentBtn: 'Вернуть в поток',
    },
    {
      who: 'dev',
      path: [...MENTORING, 'Студенты', 'Показать выбывших'],
      expectBtn: 'Скрыть выбывших',
    },
    {
      who: 'dev',
      press: 'След.',
      expect: 'Андрей',
      expectBtn: 'Вернуть в поток',
    },
    { who: 'dev', press: 'Вернуть в поток' },
    {
      who: 'dev',
      press: 'Да',
      to: 'andrey',
      expect: 'ментор вернул тебя',
    },

    // Рядом: набор открыт — запись сразу; прошедшему поток — отказ.
    {
      who: 'candidate',
      path: ['/start', 'Школа', 'Потоки', 'JS Core — Поток 5', 'Записаться'],
    },
    { who: 'candidate', say: 'secret123', expect: 'Запись на поток прошла' },
    { who: 'marina', path: [...CARD, 'Записаться'] },
    { who: 'marina', press: 'Ввести слово', toast: 'уже прошёл этот поток' },
  ],
};
