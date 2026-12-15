import { describe, expect, test } from 'bun:test';
import { PlainText, type ViewOption } from 'dmg-ui/chat-ui';
import { StudentCardView } from './student-card.view';

// Что не различает снимок примеров `studentCard`: ряды кнопок и ветвление по
// входу (А «по потоку» / Б «по человеку»). Слова карточки, шапки и рамки — снимки
// примеров; данные и доступность кнопок — код экрана (`student-card.scode.test.ts`);
// слова строк разбивки потока — `stream-breakdown-lines.test.ts`.

const ZERO = {
  total: 0,
  studying: 0,
  left: 0,
  passed: 0,
  notMastered: 0,
  unfinished: 0,
  awaitingOutcome: 0,
};

const STUDENT = {
  studentId: '00000000-0000-4000-8000-0000000e0001',
  userId: '00000000-0000-4000-8000-0000000d0001',
  streamId: '00000000-0000-4000-8000-0000000b0001',
  enrolledAt: Date.UTC(2026, 8, 1, 10),
  reviews: 0,
  mark: '🏃',
  state: 'studying',
  signs: [],
  module: { completed: 7, total: 20 },
  projects: { completed: 2, total: 5 },
};

const PLACE = { position: { index: 1, total: 3 } };

const BY_STREAM = {
  entry: 'stream',
  streamTitle: 'Поток 1',
  statusLabel: '🔵 Идёт обучение',
  summary: { ...ZERO, total: 4, studying: 3, passed: 1 },
  canManage: false,
  canReinstate: false,
  student: STUDENT,
  place: PLACE,
};

const BY_PERSON = {
  entry: 'person',
  streamTitle: 'Поток 1',
  frame: { since: Date.UTC(2026, 1, 2, 10) },
  canManage: false,
  canReinstate: false,
  student: STUDENT,
  place: PLACE,
};

const action = (name: string): ViewOption => ({
  kind: 'action',
  name,
  label: name,
});

/** Кнопки экрана: имена как у действий Def; видом они не создаются, а только раскладываются по рядам. */
const OPTIONS: ViewOption[] = [
  action('prev'),
  action('next'),
  action('reviews'),
  action('progress'),
  action('history'),
  action('mentoring'),
  action('authoring'),
];

/** Сообщение вида по данным: набор показа подставной, возможности канала не нужны. */
const messageOf = (data: unknown) =>
  StudentCardView.render(
    { data, actions: [], context: { timeZone: 'Asia/Oral' } } as never,
    {
      message: (text: unknown, options: readonly ViewOption[] = []) => ({
        text,
        options,
      }),
      options: OPTIONS,
    } as never,
  ) as unknown as { text: never; options: readonly ViewOption[] };

const rowOf = (options: readonly ViewOption[], name: string) =>
  options.find((option) => 'name' in option && option.name === name)?.row;

const textOf = (data: unknown): string => PlainText.of(messageOf(data).text);

describe.each([
  ['А «по потоку»', BY_STREAM],
  ['Б «по человеку»', BY_PERSON],
] as const)('карточка студента, вход %s — ряды кнопок', (_entry, data) => {
  test('листание: «◀️ Пред.» и «След. ▶️» — один ряд', () => {
    const { options } = messageOf(data);

    expect(rowOf(options, 'prev')).toBeDefined();
    expect(rowOf(options, 'prev')).toBe(rowOf(options, 'next'));
  });
});

describe('карточка студента, вход Б — окна', () => {
  test('«🧭 Менторство» и «✍️ Авторство» — один ряд, отдельный от листания', () => {
    const { options } = messageOf(BY_PERSON);

    expect(rowOf(options, 'mentoring')).toBeDefined();
    expect(rowOf(options, 'mentoring')).toBe(rowOf(options, 'authoring'));
    expect(rowOf(options, 'mentoring')).not.toBe(rowOf(options, 'prev'));
  });
});

describe('карточка студента — темп фактом', () => {
  test('«⏱ Типичное время на шаг» — только медиана: категория времени не печатается, даже если пришла в данных', () => {
    const lines = textOf({
      ...BY_STREAM,
      student: {
        ...STUDENT,
        medianMinutes: 43,
        category: { emoji: '🏃', name: 'Бегун' },
      },
    }).split('\n');

    expect(lines).toContain('⏱ Типичное время на шаг: 43 мин.');
    expect(lines.join('\n')).not.toContain('Бегун');
  });
});
