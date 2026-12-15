import { describe, expect, test } from 'bun:test';
import { ContactLinks } from '@o-scl/fe-profile-chat/public';
import { PlainText, TextBuilder } from 'dmg-ui/chat-ui';
import { MyTasksView } from './my-tasks.view';

// Карточка «Моих задач» в беседе: тексты показа вклада, «о ком» и «Ждёт»
// сервиса, строки вариантов «подпись — что будет»; полные тексты и ряды —
// снимки примеров `myTasks`. Здесь — то, чего снимок не различает: строка
// уведомления вклада в карточку не идёт, ряд вариантов, «Ждёт» сегодня и без
// момента, «✉️» с ником, без ника и без профиля.

const ALIYA = {
  uuid: '00000000-0000-4000-8000-0000000a0101',
  name: 'Алия Студентова',
  nick: 'aliya_s',
  nameSource: 'given',
} as const;
const SINCE = Date.UTC(2026, 11, 8, 9, 35);
const NOTICE = 'Новое дело: строка уведомления';

/** Показ условного вклада: «что случилось», строка сведений, уведомление и два варианта. */
const SHOW = {
  plug: 'sampleTask',
  key: 'sample.case',
  texts: {
    title: 'Дело модуля',
    lines: ['Строка сведений'],
    notice: NOTICE,
  },
  variants: [
    { action: 'sampleTask.accept', label: 'Первый', effect: 'первое будет' },
    { action: 'sampleTask.reject', label: 'Второй', effect: 'второе будет' },
  ],
  given: { refs: {} },
  take: { who: ALIYA.uuid, since: SINCE },
  data: {},
};

const caseOf = (extra: Record<string, unknown> = {}) => ({
  total: 1,
  page: 0,
  card: {
    kind: 'case',
    case: SHOW,
    about: { userId: ALIYA.uuid, person: ALIYA, directClosed: false },
    waiting: { days: 3, since: SINCE },
    ...extra,
  },
});

/** Непустые строки текста по данным; набор вариантов подставной. */
const linesOf = (data: Record<string, unknown>) => {
  const output = MyTasksView.render(
    { data, context: { timeZone: 'Asia/Oral' } } as never,
    { message: (text: unknown) => text, options: [] } as never,
  );
  return PlainText.of(output as never)
    .split('\n')
    .filter((line) => line.trim() !== '');
};

/** Строка «✉️» кирпича связи: слова держит он, вид только ставит её в карточку. */
const closedLineOf = (contact: ContactLinks): string => {
  const text = new TextBuilder();
  contact.appendDirectClosed(text);
  return PlainText.of(text.build());
};

/** Строка «⏳» карточки. */
const waitOf = (data: Record<string, unknown>) =>
  linesOf(data).find((line) => line.startsWith('⏳'));

/** Строки «✉️» карточки. */
const closedOf = (about: Record<string, unknown>) =>
  linesOf(caseOf({ about: { userId: ALIYA.uuid, ...about } })).filter((line) =>
    line.startsWith('✉️'),
  );

describe('«Мои задачи» — карточка дела', () => {
  test('строка уведомления вклада в карточку не идёт', () => {
    expect(linesOf(caseOf()).join('\n')).not.toContain(NOTICE);
  });

  test('варианты вклада — одним рядом в порядке показа, листание и меню — своими рядами', () => {
    const output = MyTasksView.render(
      { data: caseOf(), context: { timeZone: 'Asia/Oral' } } as never,
      {
        message: (_: unknown, options: unknown) => options,
        options: [
          { kind: 'action', name: 'next', label: 'n' },
          { kind: 'action', name: 'mainMenu', label: 'm' },
          { kind: 'action', name: 'sampleTask.accept', label: 'a' },
          { kind: 'action', name: 'sampleTask.reject', label: 'r' },
        ],
      } as never,
    ) as unknown as { name: string; row?: string }[];

    expect(output.map(({ name, row }) => [name, row])).toEqual([
      ['next', 'pages'],
      ['mainMenu', undefined],
      ['sampleTask.accept', 'decide'],
      ['sampleTask.reject', 'decide'],
    ]);
  });

  test('«Ждёт» сегодня — «с сегодня» без даты; иначе дни и дата; без момента — строки нет', () => {
    const today = waitOf(caseOf({ waiting: { days: 0, since: SINCE } }));
    const days = waitOf(caseOf());

    expect(today?.endsWith('с сегодня')).toBe(true);
    expect(today).not.toContain('0');
    expect(days).toContain('3 дн., с ');
    expect(waitOf(caseOf({ waiting: undefined }))).toBeUndefined();
  });

  test('дело без карточки сегодня — «меньше суток»', () => {
    expect(
      waitOf({ total: 1, page: 0, card: { kind: 'other', waitingDays: 0 } }),
    ).toContain('меньше суток');
  });

  test('закрытый личный чат — строка «✉️» с ником и без; профиля нет — «как найдёшь»; открыт — строки нет', () => {
    const noNick = { ...ALIYA, nick: undefined };

    expect(closedOf({ person: ALIYA, directClosed: true })).toEqual([
      closedLineOf(ContactLinks.of(ALIYA)),
    ]);
    expect(closedOf({ person: noNick, directClosed: true })).toEqual([
      closedLineOf(ContactLinks.of(noNick)),
    ]);
    expect(closedOf({ directClosed: true })).toEqual([
      closedLineOf(ContactLinks.anonymous()),
    ]);
    expect(closedOf({ person: ALIYA, directClosed: false })).toEqual([]);
  });
});
