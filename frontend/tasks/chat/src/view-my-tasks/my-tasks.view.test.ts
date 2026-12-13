import { describe, expect, test } from 'bun:test';
import { ContactLinks } from '@o-scl/fe-profile-chat/public';
import { PlainText, TextBuilder } from 'dmg-ui/chat-ui';
import { MyTasksView } from './my-tasks.view';

// Карточки «Моих задач» (ux § 2 «Сведения — с подписью», § 9): вид дела,
// пояснение и строки «эмодзи подпись: значение», как на экране заявки, —
// абзацами; полные тексты и ряды — снимки примеров `myTasks`. Здесь —
// граничные значения: сегодня, нет ника, нет имени, нет момента, анкета без
// курса, ряд кнопок анкеты и «Назад» канала.

const ALIYA = {
  uuid: '00000000-0000-4000-8000-0000000a0101',
  name: 'Алия Студентова',
  nick: 'aliya_s',
  nameSource: 'given',
} as const;
const SINCE = Date.UTC(2026, 11, 8, 9, 35);

const join = (extra: Record<string, unknown>) => ({
  total: 1,
  page: 0,
  card: {
    kind: 'groupJoinRequest',
    participantId: 'p',
    userId: ALIYA.uuid,
    person: ALIYA,
    requestedAt: SINCE,
    waitingDays: 3,
    directClosed: false,
    ...extra,
  },
});

const outsider = (extra: Record<string, unknown>) => ({
  total: 1,
  page: 0,
  card: {
    kind: 'groupOutsider',
    participantId: 'p',
    userId: ALIYA.uuid,
    person: ALIYA,
    since: SINCE,
    waitingDays: 9,
    directClosed: false,
    ...extra,
  },
});

/** Непустые строки текста по данным; набор показа подставной. */
const linesOf = (data: Record<string, unknown>, options: unknown[] = []) => {
  const output = MyTasksView.render(
    { data, context: { timeZone: 'Asia/Oral' } } as never,
    { message: (text: unknown) => text, options } as never,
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

describe('«Мои задачи» — текст карточки', () => {
  test('заявка без ника — строки ника нет', () => {
    const lines = linesOf(join({ person: { ...ALIYA, nick: undefined } }));
    expect(
      lines.some((line) => line.startsWith('👤') && line.includes(ALIYA.name)),
    ).toBe(true);
    expect(lines.some((line) => line.includes('Ник'))).toBe(false);
  });

  test('закрытый личный чат подавшего — строка «✉️» с ником; без ника — «как найдёшь в профиле»', () => {
    const withNick = linesOf(join({ directClosed: true })).filter((line) =>
      line.startsWith('✉️'),
    );
    const noNick = linesOf(
      join({ directClosed: true, person: { ...ALIYA, nick: undefined } }),
    ).filter((line) => line.startsWith('✉️'));

    expect(withNick).toEqual([closedLineOf(ContactLinks.of(ALIYA))]);
    expect(noNick).toEqual([
      closedLineOf(ContactLinks.of({ ...ALIYA, nick: undefined })),
    ]);
    expect(withNick).not.toEqual(noNick);
  });

  test('личный чат открыт — строки «✉️» нет', () => {
    const lines = linesOf(join({ directClosed: false }));
    expect(lines.some((line) => line.startsWith('✉️'))).toBe(false);
  });

  test('закрытый личный чат участника без основания — одна строка «✉️», с ником и без; открыт — нет; профиля нет — «как найдёшь»', () => {
    const withNick = linesOf(outsider({ directClosed: true })).filter((line) =>
      line.startsWith('✉️'),
    );
    const noNick = linesOf(
      outsider({ directClosed: true, person: { ...ALIYA, nick: undefined } }),
    ).filter((line) => line.startsWith('✉️'));
    const noProfile = linesOf(
      outsider({ directClosed: true, person: undefined }),
    ).filter((line) => line.startsWith('✉️'));
    const open = linesOf(outsider({ directClosed: false }));

    expect(withNick).toEqual([closedLineOf(ContactLinks.of(ALIYA))]);
    expect(noNick).toEqual([
      closedLineOf(ContactLinks.of({ ...ALIYA, nick: undefined })),
    ]);
    expect(noProfile).toEqual([closedLineOf(ContactLinks.anonymous())]);
    expect(withNick).not.toEqual(noNick);
    expect(open.some((line) => line.startsWith('✉️'))).toBe(false);
  });

  test('заявка без профиля — «👤 Кто: Без имени», ника нет', () => {
    const lines = linesOf(join({ person: undefined }));
    const who = lines.find((line) => line.startsWith('👤'));
    expect(who).toBeDefined();
    expect(who).not.toContain(ALIYA.name);
    expect(lines.some((line) => line.includes('Ник'))).toBe(false);
  });

  test('заявка, поданная сегодня: «⏳ Ждёт: подана сегодня», без «с сегодня»', () => {
    const lines = linesOf(join({ waitingDays: 0 }));
    expect(waitOf(join({ waitingDays: 0 }))).toBeDefined();
    expect(waitOf(join({ waitingDays: 0 }))).not.toBe(
      waitOf(join({ waitingDays: 3 })),
    );
    expect(waitOf(join({ waitingDays: 0 }))).not.toContain('0');
    expect(lines.join('\n')).not.toContain('с сегодня');
  });

  test('заявка без момента подачи — только дни', () => {
    expect(waitOf(join({ requestedAt: undefined }))?.endsWith('3 дн.')).toBe(
      true,
    );
    expect(waitOf(join({ requestedAt: undefined, waitingDays: 0 }))).toContain(
      'меньше суток',
    );
  });

  test('участник, вошедший сегодня: «⏳ Ждёт: вошёл сегодня»', () => {
    const today = waitOf(outsider({ waitingDays: 0 }));
    expect(today).toBeDefined();
    expect(today).not.toBe(waitOf(outsider({ waitingDays: 2 })));
    expect(today).not.toContain('0');
  });

  test('участник без момента входа — «⏳ Ждёт: N дн.»', () => {
    expect(
      waitOf(outsider({ since: undefined, waitingDays: 2 }))?.endsWith('2 дн.'),
    ).toBe(true);
  });

  test('дело без карточки: подсказка и «⏳ Ждёт: N дн.»', () => {
    const lines = linesOf({
      total: 1,
      page: 0,
      card: { kind: 'other', waitingDays: 5 },
    });

    expect(lines).toHaveLength(3);
    expect(lines[0]?.startsWith('📋')).toBe(true);
    expect(lines[0]?.endsWith('1 из 1')).toBe(true);
    expect(lines[1]).not.toBe('');
    expect(lines[2]?.startsWith('⏳')).toBe(true);
    expect(lines[2]?.endsWith('5 дн.')).toBe(true);
  });
});

describe('«Мои задачи» — карточка начатой анкеты', () => {
  const COURSE = 'JavaScript с нуля';
  const questionnaire = (extra: Record<string, unknown>) => ({
    total: 1,
    page: 0,
    card: {
      kind: 'questionnaireComplete',
      questionnaireId: 'q',
      course: COURSE,
      remaining: 3,
      total: 10,
      ...extra,
    },
  });

  test('без курса — пояснение без курса, строки «📚 Курс:» нет', () => {
    const lines = linesOf(questionnaire({ course: undefined }));
    const withCourse = linesOf(questionnaire({}));
    expect(lines).toHaveLength(withCourse.length - 1);
    expect(lines.join('\n')).not.toContain(COURSE);
    expect(withCourse.join('\n')).toContain(COURSE);
    expect(lines.some((line) => line.startsWith('📚'))).toBe(false);
  });

  test('кнопки анкеты — одним рядом', () => {
    const output = MyTasksView.render(
      { data: questionnaire({}), context: { timeZone: 'Asia/Oral' } } as never,
      {
        message: (_: unknown, options: unknown) => options,
        options: [
          { kind: 'action', name: 'continueQuestionnaire', label: 'c' },
          { kind: 'action', name: 'abandonQuestionnaire', label: 'a' },
          { kind: 'action', name: 'mainMenu', label: 'm' },
        ],
      } as never,
    ) as unknown as { name: string; row?: string }[];
    expect(output.map(({ name, row }) => [name, row])).toEqual([
      ['continueQuestionnaire', 'decide'],
      ['abandonQuestionnaire', 'decide'],
      ['mainMenu', undefined],
    ]);
  });
});

describe('«Мои задачи» — строка «уже не ждёт»', () => {
  test('участник вышел или учится: коротко, без слова «основание»', () => {
    const decided = (outcome: string) => ({
      ...join({}),
      decided: {
        kind: 'groupOutsider',
        outcome,
        already: false,
        person: ALIYA,
      },
    });
    const gone = linesOf(decided('gone'))[0] as string;

    expect(gone.startsWith('ℹ️')).toBe(true);
    expect(gone).not.toContain(ALIYA.name);
    expect(linesOf(decided('kept'))[0]).toContain(ALIYA.name);
  });
});

describe('«Мои задачи» — «Назад» канала', () => {
  test('вариант back не выводится: рядом «Главное меню», ведёт туда же', () => {
    const output = MyTasksView.render(
      { data: join({}), context: { timeZone: 'Asia/Oral' } } as never,
      {
        message: (_: unknown, options: unknown) => options,
        options: [
          { kind: 'action', name: 'approve', label: 'a' },
          { kind: 'action', name: 'mainMenu', label: 'm' },
          { kind: 'back', label: 'Назад' },
        ],
      } as never,
    ) as unknown as { kind: string }[];
    expect(JSON.stringify(output)).not.toContain('"back"');
    expect(JSON.stringify(output)).toContain('mainMenu');
  });
});
