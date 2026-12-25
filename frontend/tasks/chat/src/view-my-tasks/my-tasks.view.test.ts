import { describe, expect, test } from 'bun:test';
import { ContactLinks } from '@o-scl/fe-profile-chat/public';
import { PlainText, PlugLines, TextBuilder } from 'dmg-ui/chat-ui';
import { MyTasksView } from './my-tasks.view';

// Карточка «Моих задач» в беседе: тексты показа вклада, «о ком» и «Ждёт»
// сервиса, строки вариантов «подпись — что будет»; полные тексты — снимки
// примеров `myTasks` (условная задача) и снимки карточек каждого вида задачи с
// рядами кнопок (`runners/bot/src/ui/open-school-bot-task-cards.test.ts`).
// Здесь — смысл вида без повтора снимка: раскладка (роль каждой строки и
// разрывы абзацев) по тому, что есть в данных, шапка «k из N», имя «о ком»,
// дни задачи без карточки, порядок рядов кнопок по именам действий; строка
// уведомления вклада в карточку не идёт, «Ждёт» сегодня и без момента, «✉️»
// с ником, без ника и без профиля. Снимки лежат в `runners/bot` и в набор
// тестов канала не входят: правку раскладки без этих тестов ловят только они.

const ALIYA = {
  uuid: '00000000-0000-4000-8000-0000000a0101',
  name: 'Алия Студентова',
  nick: 'aliya_s',
  nameSource: 'given',
} as const;
const SINCE = Date.UTC(2026, 11, 8, 9, 35);
const NOTICE = 'Новая задача: строка уведомления';

/** Показ условного вклада: «что случилось», две строки описания, факт, уведомление и два варианта. */
const SHOW = {
  plug: 'sampleTask',
  key: 'sample.case',
  texts: {
    title: 'Задача модуля',
    lines: ['Строка сведений', 'Вторая строка'],
    facts: ['📊 Факт: 1 из 2'],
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

/** Текст по данным, строками — с пустыми строками разрывов; набор вариантов подставной. */
const textOf = (data: Record<string, unknown>) => {
  const output = MyTasksView.render(
    { data, context: { timeZone: 'Asia/Oral' } } as never,
    { message: (text: unknown) => text, options: [] } as never,
  );
  return PlainText.of(output as never).split('\n');
};

/** Непустые строки текста по данным. */
const linesOf = (data: Record<string, unknown>) =>
  textOf(data).filter((line) => line.trim() !== '');

/**
 * Раскладка: роль каждой строки — шапка, тексты показа, строки сервиса по
 * значку, вариант по номеру; `¶` — пустая строка разрыва абзаца.
 */
const layoutOf = (data: Record<string, unknown>) => {
  const variants = PlugLines.variants(SHOW as never);
  return textOf(data).map((line) => {
    if (line === '') return '¶';
    if (line === SHOW.texts.title) return 'title';
    if (SHOW.texts.lines.includes(line)) return 'line';
    if (SHOW.texts.facts.includes(line)) return 'fact';
    if (variants.includes(line)) return `variant ${variants.indexOf(line)}`;
    const role = ROLES.find(([mark]) => line.startsWith(mark));
    return role === undefined ? line : role[1];
  });
};

/** Значки строк сервиса и их роли в раскладке. */
const ROLES = [
  ['📋', 'head'],
  ['👤', 'who'],
  ['💬', 'nick'],
  ['⏳', 'waits'],
  ['✉️', 'closed'],
] as const;

/** Строка «👤» карточки. */
const whoOf = (data: Record<string, unknown>) =>
  linesOf(data).find((line) => line.startsWith('👤'));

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

describe('«Мои задачи» — карточка задачи', () => {
  test('строка уведомления вклада в карточку не идёт', () => {
    expect(linesOf(caseOf()).join('\n')).not.toContain(NOTICE);
  });

  test('варианты вклада — первым рядом в порядке показа, хотя пакет даёт их после действий экрана; затем «Профиль», листание рядом, меню', () => {
    const output = MyTasksView.render(
      { data: caseOf(), context: { timeZone: 'Asia/Oral' } } as never,
      {
        message: (text: unknown, options: unknown) => ({ text, options }),
        options: [
          { kind: 'action', name: 'profile', label: 'p' },
          { kind: 'action', name: 'prev', label: 'b' },
          { kind: 'action', name: 'next', label: 'n' },
          { kind: 'action', name: 'mainMenu', label: 'm' },
          { kind: 'action', name: 'sampleTask.accept', label: 'a' },
          { kind: 'action', name: 'sampleTask.reject', label: 'r' },
        ],
      } as never,
    ) as unknown as { options: { name: string; row?: string }[] };

    expect(output.options.map(({ name, row }) => [name, row])).toEqual([
      ['sampleTask.accept', 'decide'],
      ['sampleTask.reject', 'decide'],
      ['profile', undefined],
      ['prev', 'pages'],
      ['next', 'pages'],
      ['mainMenu', undefined],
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

  test('задача без карточки сегодня — «меньше суток»', () => {
    expect(
      waitOf({ total: 1, page: 0, card: { kind: 'other', waitingDays: 0 } }),
    ).toContain('меньше суток');
  });

  test('шапка — номер задачи с единицы и счёт задач, затем разрыв абзаца', () => {
    const [head, gap] = textOf({ ...caseOf(), total: 5, page: 1 });

    expect(head?.startsWith('📋')).toBe(true);
    expect(head?.endsWith(' · 2 из 5')).toBe(true);
    expect(gap).toBe('');
  });

  test.each([
    {
      when: 'о ком и «Ждёт»',
      extra: {},
      service: ['who', 'nick', 'waits'],
    },
    {
      when: 'только о ком',
      extra: { waiting: undefined },
      service: ['who', 'nick'],
    },
    {
      when: 'только «Ждёт»',
      extra: { about: undefined },
      service: ['waits'],
    },
  ])(
    'раскладка: $when — свой абзац строк сервиса между текстами и вариантами',
    ({ extra, service }) => {
      expect(layoutOf(caseOf(extra))).toEqual([
        'head',
        '¶',
        'title',
        '¶',
        'line',
        'line',
        '¶',
        'fact',
        '¶',
        ...service,
        '¶',
        'variant 0',
        'variant 1',
      ]);
    },
  );

  test('раскладка: ни о ком, ни «Ждёт», ни вариантов — текст кончается фактами', () => {
    expect(
      layoutOf(
        caseOf({
          case: { ...SHOW, variants: [] },
          about: undefined,
          waiting: undefined,
        }),
      ),
    ).toEqual(['head', '¶', 'title', '¶', 'line', 'line', '¶', 'fact']);
  });

  test.each([
    {
      when: 'фактов нет — описание кончает тексты показа',
      texts: { title: SHOW.texts.title, lines: SHOW.texts.lines, facts: [] },
      layout: ['title', '¶', 'line', 'line'],
    },
    {
      when: 'описания нет — факты сразу абзацем под «что случилось»',
      texts: { title: SHOW.texts.title, facts: SHOW.texts.facts },
      layout: ['title', '¶', 'fact'],
    },
    {
      when: 'только «что случилось»',
      texts: { title: SHOW.texts.title },
      layout: ['title'],
    },
  ])('раскладка текстов показа: $when', ({ texts, layout }) => {
    expect(
      layoutOf(
        caseOf({
          case: { ...SHOW, texts, variants: [] },
          about: undefined,
          waiting: undefined,
        }),
      ),
    ).toEqual(['head', '¶', ...layout]);
  });

  test('«👤 Кто:» — имя человека задачи; профиля нет — «Без имени» и без строки ника', () => {
    const noProfile = caseOf({
      about: { userId: ALIYA.uuid, directClosed: false },
      waiting: undefined,
    });

    expect(whoOf(caseOf())?.endsWith(` ${ALIYA.name}`)).toBe(true);
    expect(whoOf(noProfile)?.endsWith(' Без имени')).toBe(true);
    expect(layoutOf(noProfile)).toContain('who');
    expect(layoutOf(noProfile)).not.toContain('nick');
  });

  test('задача без карточки — «Ждёт» в днях', () => {
    expect(
      waitOf({ total: 1, page: 0, card: { kind: 'other', waitingDays: 4 } }),
    ).toEndWith(' 4 дн.');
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
