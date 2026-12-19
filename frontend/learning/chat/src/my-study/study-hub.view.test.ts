import { describe, expect, test } from 'bun:test';
import type { ProgramSessionData } from '@o-scl/ui';
import { PlainText } from 'dmg-ui/chat-ui';
import { StudyHubView } from './study-hub.view';

// Текст хаба учёбы в беседе: раскладку записи (поток, «Учёба:» по состояниям,
// «поток завершён», прогресс модуля, «Сейчас:» и «Последнее занятие:»), режимы
// списка и «записей нет» и их порядок закрепляют снимки примеров беседы
// (`open-school-bot.preview.test.ts`, `studyHub`). Здесь — то, чего примеры
// не различают: состояния без примера, нет названия и прогресса, зона места
// для времени и даты занятия, ряды кнопок, ушедший без признака ухода. Какое
// состояние и какая запись — решает код экрана (`study-hub.scode.test.ts`).

/** Непустые строки текста по данным экрана: набор показа подставной, возможности канала не нужны. */
const linesOf = (data: Record<string, unknown>): string[] => {
  const output = StudyHubView.render(
    { data, context: { timeZone: 'Asia/Oral' } } as never,
    { message: (text: unknown) => text, options: [] } as never,
  );
  return PlainText.of(output as never)
    .split('\n')
    .filter((line) => line.trim() !== '');
};

const record = (extra: Record<string, unknown> = {}) => ({
  record: {
    studentId: '00000000-0000-4000-8000-0000000e1001',
    streamId: '00000000-0000-4000-8000-0000000b0001',
    title: 'Fullstack JavaScript — осень',
    state: 'studying',
    streamEnded: false,
    ...extra,
  },
  hasMany: false,
});

describe('хаб учёбы — режим записи: ветки без примера', () => {
  test.each([
    ['requested', 'Учёба: 📨 Заявка отправлена — ментор ещё не решил.'],
    ['declined', 'Учёба: 🚫 Заявка отклонена.'],
  ])('состояние %s — строка «%s»', (state, line) => {
    const lines = linesOf(record({ state }));

    expect(lines).toContain(line);
  });

  test('ушедший без признака (прежняя запись без причины) — «Учёба: 🚪 Учёба в этом потоке закончилась.»', () => {
    expect(linesOf(record({ state: 'left' }))).toContain(
      'Учёба: 🚪 Учёба в этом потоке закончилась.',
    );
  });

  test('программа пройдена, момента нет — строка без даты, с напоминанием ментору', () => {
    expect(linesOf(record({ state: 'programDone' }))).toContain(
      'Учёба: 🏆 Программа модуля пройдена. Итог поставит ментор — если не поставит за 3 дня, бот ему напомнит.',
    );
  });

  test('ушедший без ждущей просьбы — строки «попросился обратно» нет', () => {
    expect(
      linesOf(record({ state: 'left', left: 'self' })).some((line) =>
        line.startsWith('⏳'),
      ),
    ).toBe(false);
  });

  test('названия потока нет: «Поток: без названия»', () => {
    const data = record();
    const { title: _title, ...noTitle } = data.record;

    expect(linesOf({ ...data, record: noTitle })).toContain(
      'Поток: без названия',
    );
  });

  test('module нет — строки прогресса нет', () => {
    expect(
      linesOf(record()).some((line) => line.startsWith('📊 Прогресс')),
    ).toBe(false);
  });
});

/** Момент 2026-12-`day` `hh:mm` UTC. */
const at = (day: number, hours: number, minutes: number): number =>
  Date.UTC(2026, 11, day, hours, minutes);

type SessionLast = NonNullable<ProgramSessionData['last']>;

const SECOND_DAY_LAST: SessionLast = {
  startedAt: at(4, 9, 0),
  endedAt: at(4, 10, 25),
  closedBy: 'self',
  returned: false,
  durationMinutes: 85,
  steps: 4,
  idleMinutes: 60,
};

const TIMED_OUT_LAST: SessionLast = {
  startedAt: at(5, 12, 15),
  endedAt: at(5, 13, 40),
  closedBy: 'timeout',
  returned: false,
  durationMinutes: 85,
  steps: 4,
  idleMinutes: 60,
};

/** Строки хаба с блоком занятия `session` (зона Asia/Oral, UTC+5). */
const withSessionData = (session: ProgramSessionData) =>
  record({ module: { completed: 3, total: 5 }, session });
const withSession = (session: ProgramSessionData) =>
  linesOf(withSessionData(session));

describe('хаб учёбы — строка занятия', () => {
  test('занятие началось в одни сутки зоны, а последнее действие — в другие: к времени добавляется дата дд.мм.гггг', () => {
    const lines = withSession({
      open: {
        startedAt: at(4, 18, 10),
        lastActionAt: at(4, 19, 30),
        idleMinutes: 60,
      },
    });

    const line = lines.find((item) =>
      item.startsWith('Сейчас: ▶️ Занятие идёт с '),
    );
    expect(line).toContain('04.12.2026');
    expect(line).toContain('23:10 (UTC+5)');
  });

  test.each(['self', 'program_end'] as const)(
    'последнее занятие закрыто (%s): «Последнее занятие: 04.12.2026, 1 ч 25 мин, пройдено шагов: 4», возврата нет',
    (closedBy) => {
      const lines = withSession({ last: { ...SECOND_DAY_LAST, closedBy } });

      const [now, last] = lines.slice(-2) as [string, string];
      expect(now).toContain('⏹');
      expect(last).toContain('04.12.2026');
      expect(last).toContain('1 ч 25 мин');
      expect(last.endsWith('4')).toBe(true);
      expect(lines.join('\n')).not.toContain('закрыто —');
    },
  );

  test('закрыто по таймеру, окна возврата уже нет (его отсёк UC): «Последнее занятие:» без срока возврата', () => {
    const lines = withSession({
      last: {
        ...TIMED_OUT_LAST,
        startedAt: at(4, 9, 0),
        endedAt: at(4, 10, 25),
      },
    });

    const last = lines.at(-1) as string;
    expect(last).toContain('04.12.2026');
    expect(last).toContain('1 ч 25 мин');
    expect(last.endsWith('4')).toBe(true);
  });

  test('идёт новое занятие, а прежнее закрыто таймером (окна уже нет): только строка «идёт»', () => {
    const lines = withSession({
      open: {
        startedAt: at(5, 14, 40),
        lastActionAt: at(5, 15, 10),
        idleMinutes: 60,
      },
      last: TIMED_OUT_LAST,
    });

    const now = lines.at(-1) as string;
    expect(now).toContain('▶️');
    expect(now).toContain('19:40 (UTC+5)');
  });
});

describe('хаб учёбы — «✍️ Написать отзывы» среди кнопок', () => {
  test('дверь — отдельной кнопкой вне рядов: у неё и у «Потока» ключа ряда нет', () => {
    const names = ['toProgram', 'toStream', 'writeReviews', 'toAll'];

    const output = StudyHubView.render(
      { data: record(), context: { timeZone: 'Asia/Oral' } } as never,
      {
        message: (_text: unknown, options: unknown) => options,
        options: names.map((name) => ({ kind: 'action', name, label: name })),
      } as never,
    ) as unknown as { name: string; row?: string }[];

    expect(output.find((o) => o.name === 'writeReviews')?.row).toBeUndefined();
    expect(output.find((o) => o.name === 'toStream')?.row).toBeUndefined();
    expect(output.find((o) => o.name === 'toProgram')?.row).toBe('study');
  });
});

describe('хаб учёбы — кнопка паузы в ряду занятия', () => {
  /** Ключи рядов вариантов по именам действий: подписи не нужны. */
  const rowsOf = (names: readonly string[]) =>
    (
      StudyHubView.render(
        { data: record(), context: { timeZone: 'Asia/Oral' } } as never,
        {
          message: (_text: unknown, options: unknown) => options,
          options: names.map((name) => ({ kind: 'action', name, label: name })),
        } as never,
      ) as unknown as { name: string; row?: string }[]
    ).map((option) => [option.name, option.row]);

  test('«Пауза» — подряд за «Начать занятие», одним рядом; разделы — своим', () => {
    const rows = rowsOf(['startSession', 'toProgram', 'toProgress', 'pause']);

    const session = rows[0]?.[1];
    expect(session).toBeDefined();
    expect(rows).toEqual([
      ['startSession', session],
      ['pause', session],
      ['toProgram', 'study'],
      ['toProgress', 'study'],
    ]);
  });

  test('окно возврата: «Начать», «Вернуть» и «Пауза» — один ряд, пауза последней', () => {
    const rows = rowsOf([
      'startSession',
      'returnSession',
      'toProgram',
      'toProgress',
      'pause',
    ]);

    const session = rows[0]?.[1];
    expect(session).toBeDefined();
    expect(rows.slice(0, 3)).toEqual([
      ['startSession', session],
      ['returnSession', session],
      ['pause', session],
    ]);
  });

  test('на паузе: «Продлить паузу» — тем же рядом с «Начать занятие»', () => {
    const rows = rowsOf([
      'startSession',
      'toProgram',
      'toProgress',
      'extendPause',
    ]);

    const session = rows[0]?.[1];
    expect(session).toBeDefined();
    expect(rows.slice(0, 2)).toEqual([
      ['startSession', session],
      ['extendPause', session],
    ]);
  });
});

// SC-5: «с какого дня ждёшь» — день в зоне человека (D-90), без года; тексты
// с датой — снимки примеров `requested`, `programDone`, `leftAsking`. Здесь —
// граница суток зоны и конец фразы у месяца без точки.
describe('хаб учёбы — дата ожидания в зоне человека', () => {
  /** 9 дек. 20:00 UTC — в Уральске (UTC+5) уже 10 дек. */
  const LATE = Date.UTC(2026, 11, 9, 20);

  test('заявка, поданная 9 дек. 20:00 UTC, — «10 дек.» в зоне UTC+5', () => {
    expect(
      linesOf(record({ state: 'requested', waitingSince: LATE })),
    ).toContain('Учёба: 📨 Заявка отправлена 10 дек. — ментор ещё не решил.');
  });

  test('программа пройдена 27 мая — точка после месяца без точки одна', () => {
    expect(
      linesOf(
        record({
          state: 'programDone',
          waitingSince: Date.UTC(2026, 4, 27, 6),
        }),
      ),
    ).toContain(
      'Учёба: 🏆 Программа модуля пройдена 27 мая. Итог поставит ментор — если не поставит за 3 дня, бот ему напомнит.',
    );
  });
});
