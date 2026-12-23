import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { DATA_FILES } from '@o-scl/assembly';
import { LocalZone } from '@o-scl/kernel';
import {
  AT,
  daysAgo,
  LapseDataDir,
  memoryIo,
  studying,
} from './lapse-data.test-kit';
import { PausePreview } from './pause-preview';
import type { RollbackRow } from './pause-preview.types';

// Строки проверки выпуска «Паузы в учёбе»: список выпуска («Учёба стоит» в
// первую ночь) и список отката (что пришлёт прежний обход тем, у кого пауза
// в простое). Только чтение; данные — свежий мир во временном каталоге ОС.

const ID = (n: number) =>
  `0e0e0e0e-0000-4000-8000-${String(n).padStart(12, '0')}`;
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
/** Прежний обход (v0.28.0, `PriorSweep`) — 19:00 UTC того же дня. */
const SWEEP = AT + 7 * HOUR;
/** Обход нового кода (`stalledSweep`) — 04:00 UTC следующего дня, 09:00 школы. */
const RELEASE_SWEEP = AT + 16 * HOUR;

let release: LapseDataDir;
let rollback: LapseDataDir;
let releaseNames: string[];
let rollbackNames: string[];
const NO_USER = '0e0e0e0e-0000-4000-8000-0000000000ff';

/** Пауза без закрытия: взята `from` дней назад, кончается через `to` дней. */
const pause = (from: number, to: number) => ({
  takenAt: daysAgo(from),
  until: AT + to * DAY,
  extensions: 0,
});
const MARKS = [
  { kind: 'inactivity_warn_student' as const, sentAt: daysAgo(9) },
  { kind: 'inactivity_warn_mentor' as const, sentAt: daysAgo(9) },
];

beforeAll(async () => {
  release = await LapseDataDir.create();
  const running = await release.stream('active');
  const users = await release.users();
  releaseNames = users.slice(0, 5).map((user) => user.name);
  const user = (n: number) => users[n]?.uuid ?? '';
  await release.writeStudents([
    studying(ID(1), running, user(0), daysAgo(6)),
    // 2 дня 9 часов сейчас — к обходу через 16 ч уже 3 дня 1 час
    studying(ID(2), running, user(1), AT - (2 * DAY + 9 * HOUR)),
    studying(ID(3), running, user(2), daysAgo(6), {
      notices: [{ kind: 'inactivity_warn_student', sentAt: daysAgo(1) }],
    }),
    studying(ID(4), running, user(3), daysAgo(2)),
    studying(ID(5), running, user(4), daysAgo(6), {
      pauses: [pause(1, 3)],
    }),
    // профиля нет — имя «Студент»
    studying(ID(6), running, NO_USER, daysAgo(4)),
  ]);

  rollback = await LapseDataDir.create();
  const stream = await rollback.stream('active');
  const recruiting = await rollback.stream('enrollment');
  const people = await rollback.users();
  rollbackNames = people.slice(0, 9).map((person) => person.name);
  const who = (n: number) => people[n]?.uuid ?? '';
  const step = stream.contentSnapshot[0]?.lessons[0]?.stepIds[0] ?? '';
  await rollback.writeStudents([
    // пауза идёт, простой 8 дней, ментору о её конце сообщено
    studying(ID(11), stream, who(0), daysAgo(8), {
      pauses: [{ ...pause(2, 5), mentorToldUntil: AT + 5 * DAY }],
    }),
    // пауза кончилась сроком, простой 35 дней, отметки после конца
    studying(ID(12), stream, who(1), daysAgo(35), {
      notices: MARKS,
      pauses: [
        {
          ...pause(30, -10),
          ended: { at: daysAgo(10), by: 'term' },
        },
      ],
    }),
    // пауза идёт, простой 40 дней, отметок нет
    studying(ID(13), stream, who(2), daysAgo(40), { pauses: [pause(2, 5)] }),
    // пауза кончилась занятием: шаг выдан в её конец
    studying(ID(14), stream, who(3), daysAgo(20), {
      steps: [{ stepId: step, status: 'issued', issuedAt: daysAgo(5) }],
      pauses: [
        {
          ...pause(10, -5),
          ended: { at: daysAgo(5), by: 'study' },
        },
      ],
    }),
    // паузы не было
    studying(ID(15), stream, who(4), daysAgo(8)),
    // предупреждение ментору о записи 2 дня назад — запись на этом обходе
    studying(ID(16), stream, who(5), daysAgo(40), {
      notices: MARKS,
      lapseWarnings: { studentAt: daysAgo(4), mentorAt: daysAgo(2) },
      pauses: [pause(2, 5)],
    }),
    // срок «Напомнить позже» вышел — ментору снова «не занимается»
    studying(ID(17), stream, who(6), daysAgo(20), {
      notices: MARKS,
      mentorKeep: { at: daysAgo(9), until: daysAgo(1) },
      pauses: [pause(2, 5)],
    }),
    // поток не идёт — прежний обход ничего не шлёт
    studying(ID(18), recruiting, who(7), daysAgo(30), {
      pauses: [pause(2, 5)],
    }),
    // зачислен, не учится — прежний обход ничего не шлёт
    studying(ID(19), stream, who(8), daysAgo(25), {
      status: 'enrolled',
      pauses: [pause(2, 5)],
    }),
  ]);
});
afterAll(async () => {
  await release.dispose();
  await rollback.dispose();
});

describe('PausePreview.releaseRows', () => {
  it('в списке — «6 дн. без отметки», «4 дн.» без профиля и «2 дн. 9 ч» (3 дня к обходу), по убыванию дней; отметка, 2 дня и пауза — вне', async () => {
    const rows = await PausePreview.of(release.dbDir, undefined).releaseRows(
      AT,
    );

    expect(rows.map(({ name, days }) => ({ name, days }))).toEqual([
      { name: releaseNames[0] ?? '', days: 6 },
      { name: 'Студент', days: 4 },
      { name: releaseNames[1] ?? '', days: 3 },
    ]);
    expect(rows.map(({ sweepAt }) => sweepAt)).toEqual([
      RELEASE_SWEEP,
      RELEASE_SWEEP,
      RELEASE_SWEEP,
    ]);
  });
});

describe('PausePreview.rollbackRows', () => {
  const byName = async () => {
    const rows = await PausePreview.of(rollback.dbDir, undefined).rollbackRows(
      AT,
    );
    const result = new Map<string, RollbackRow>();
    for (const row of rows) result.set(row.name, row);
    return { rows, result };
  };

  it('в списке — пауза идёт и кончившаяся сроком в простое, и «ничего»; кончившаяся занятием и без паузы — вне', async () => {
    const { rows } = await byName();
    const out = [rollbackNames[3] ?? '', rollbackNames[4] ?? ''];

    expect(rows).toHaveLength(7);
    expect(rows.filter(({ name }) => out.includes(name))).toEqual([]);
  });

  it('цепочка с диска: предупреждение ментору и решение «Напомнить позже» читаются сырым файлом', async () => {
    const { result } = await byName();

    expect(result.get(rollbackNames[5] ?? '')).toMatchObject({
      sends: ['record'],
      recordAt: SWEEP,
    });
    expect(result.get(rollbackNames[6] ?? '')).toMatchObject({
      sends: ['idle'],
      days: 20,
    });
  });

  it('поток не идёт или запись не учится — прежний обход ничего не шлёт, записи нет', async () => {
    const { result } = await byName();

    for (const n of [7, 8]) {
      const row = result.get(rollbackNames[n] ?? '');
      expect(row?.sends).toEqual([]);
      expect(row?.recordAt).toBeUndefined();
    }
  });

  it('пауза идёт, простой 8 дн. — current, «Учёба стоит» и «не занимается»', async () => {
    const { result } = await byName();

    expect(result.get(rollbackNames[0] ?? '')).toMatchObject({
      pause: 'current',
      days: 8,
      sends: ['stalled', 'idle'],
    });
  });

  it('кончилась сроком, простой 35 дн. — term, «скоро запишем», запись через 4 дня после обхода', async () => {
    const { result } = await byName();

    expect(result.get(rollbackNames[1] ?? '')).toMatchObject({
      pause: 'term',
      lastDay: '2027-01-05',
      days: 35,
      sends: ['lapseWarning'],
      recordAt: SWEEP + 4 * DAY,
    });
  });

  it('пауза идёт, простой 40 дн. — все три, запись через 4 дня после обхода', async () => {
    const { result } = await byName();

    expect(result.get(rollbackNames[2] ?? '')).toMatchObject({
      pause: 'current',
      lastDay: '2027-01-20',
      days: 40,
      sends: ['stalled', 'idle', 'lapseWarning'],
      recordAt: SWEEP + 4 * DAY,
    });
  });

  it('ментору сообщено (mentorToldUntil паузы) — mentorTold: true; не сообщено — false', async () => {
    const { rows, result } = await byName();

    expect(result.get(rollbackNames[0] ?? '')?.mentorTold).toBe(true);
    expect(result.get(rollbackNames[2] ?? '')?.mentorTold).toBe(false);
    expect(rows.filter(({ mentorTold }) => mentorTold)).toHaveLength(1);
  });

  it('порядок — по дате записи, при равной — по убыванию дней; без записи — в конце', async () => {
    const { rows } = await byName();

    expect(rows.map(({ days }) => days)).toEqual([40, 40, 35, 20, 8, 30, 25]);
  });
});

describe('PausePreview.render', () => {
  const zone = LocalZone.of('UTC');

  it('выпуск: шапка с обходом, строка на человека, итог', () => {
    expect(
      PausePreview.renderRelease(
        [
          { streamTitle: 'Поток', name: 'Андрей', days: 6, sweepAt: SWEEP },
          { streamTitle: 'Поток', name: 'Тимур', days: 3, sweepAt: SWEEP },
        ],
        zone,
      ),
    ).toEqual([
      '«Учёба стоит» в первую ночь — обход 15.01.2027 19:00 (UTC); личные данные — только координатору.',
      '«Поток» · Андрей · 6 дн.',
      '«Поток» · Тимур · 3 дн.',
      'Всего: 2',
    ]);
  });

  it('откат: шапка с моментом и ночью; пауза, дни, что пришлёт, запись', () => {
    const row = { streamTitle: 'Поток', name: 'Андрей', lastDay: '2027-01-05' };
    expect(
      PausePreview.renderRollback(
        [
          {
            ...row,
            pause: 'current',
            mentorTold: true,
            days: 8,
            sends: ['stalled', 'idle'],
          },
          {
            ...row,
            name: 'Тимур',
            pause: 'term',
            mentorTold: false,
            days: 35,
            sends: ['lapseWarning'],
            recordAt: SWEEP + 4 * DAY,
          },
          {
            ...row,
            name: 'Марина',
            pause: 'term',
            mentorTold: false,
            days: 40,
            sends: ['lapseReported', 'record'],
            recordAt: SWEEP,
          },
          {
            ...row,
            name: 'Ольга',
            pause: 'term',
            mentorTold: true,
            days: 1,
            sends: [],
          },
        ],
        AT,
        zone,
      ),
    ).toEqual([
      'Паузы перед откатом на 15.01.2027 12:00 (UTC): что пришлёт прежний обход в первую ночь 15.01.2027 19:00 (UTC); личные данные — только координатору.',
      '«Поток» · Андрей · пауза идёт, последний день 2027-01-05 · ментору сообщено: да · по прежнему правилу 8 дн. · пришлёт: «Учёба стоит», «не занимается»',
      '«Поток» · Тимур · пауза кончилась сроком, последний день 2027-01-05 · ментору сообщено: нет · по прежнему правилу 35 дн. · пришлёт: «скоро запишем» · запись 19.01.2027 19:00 (UTC)',
      '«Поток» · Марина · пауза кончилась сроком, последний день 2027-01-05 · ментору сообщено: нет · по прежнему правилу 40 дн. · пришлёт: ментору о записи, запись «перестал учиться» · запись 15.01.2027 19:00 (UTC)',
      '«Поток» · Ольга · пауза кончилась сроком, последний день 2027-01-05 · ментору сообщено: да · по прежнему правилу 1 дн. · пришлёт: ничего',
      'Всего: 4',
    ]);
  });
});

describe('PausePreview.run', () => {
  it.each([
    {
      title: 'записи людей прежнего вида',
      spoil: async (path: string) => {
        const [person]: object[] = await Bun.file(path).json();
        await Bun.write(
          path,
          JSON.stringify([{ ...person, roles: ['GUEST'] }]),
        );
      },
      says: 'прежнего вида — 1',
    },
    {
      title: 'файла людей нет',
      spoil: (path: string) => rm(path),
      says: 'нет файла людей',
    },
  ])('$title — код 1 и причина, списка нет', async ({ spoil, says }) => {
    const broken = await LapseDataDir.create();
    try {
      await spoil(join(broken.dbDir, DATA_FILES.user));
      const { io, out, err } = memoryIo();

      const code = await PausePreview.run([], broken.dbDir, undefined, io);

      expect(code).toBe(1);
      expect(err.join('\n')).toContain(says);
      expect(out).toEqual([]);
    } finally {
      await broken.dispose();
    }
  });

  const at = new Date(AT).toISOString();

  it('пустой список выпуска: шапка без обхода, итог 0', () => {
    expect(PausePreview.renderRelease([], LocalZone.of('UTC'))).toEqual([
      '«Учёба стоит» в первую ночь — никому; личные данные — только координатору.',
      'Всего: 0',
    ]);
  });

  it('файл студентов не разбирается — строка в error и код 1, не молча пустые цепочки', async () => {
    const broken = await LapseDataDir.create();
    try {
      await Bun.write(
        join(broken.dbDir, DATA_FILES.student),
        JSON.stringify([{ uuid: 'x', notices: 'не массив' }]),
      );
      const { io, out, err } = memoryIo();

      const code = await PausePreview.run(
        ['--rollback', '--at', at],
        broken.dbDir,
        undefined,
        io,
      );

      expect(code).toBe(1);
      expect(err).toHaveLength(1);
      expect(out).toEqual([]);
    } finally {
      await broken.dispose();
    }
  });

  it.each<[string, string[], string]>([
    ['выпуск', ['--at', at], '«Учёба стоит» в первую ночь'],
    ['откат', ['--rollback', '--at', at], 'Паузы перед откатом'],
  ])(
    '%s: таблица в вывод, код 0, файлы данных — те же байты',
    async (_, args, head) => {
      const before = await rollback.fingerprint();
      const { io, out, err } = memoryIo();

      const code = await PausePreview.run(args, rollback.dbDir, undefined, io);

      expect(err).toEqual([]);
      expect(code).toBe(0);
      expect(out[0]).toContain(head);
      expect(await rollback.fingerprint()).toEqual(before);
    },
  );

  it('откат печатает имена с паузами и не печатает остальных', async () => {
    const { io, out } = memoryIo();

    await PausePreview.run(
      ['--rollback', '--at', at],
      rollback.dbDir,
      undefined,
      io,
    );

    expect(out.join('\n')).toContain(rollbackNames[1] ?? '?');
    expect(out.join('\n')).not.toContain(rollbackNames[4] ?? '?');
  });

  it.each<[string, string[]]>([
    ['неверный --at', ['--at', 'вчера']],
    ['опечатка в ключе', ['--rolback']],
  ])('%s — строка в error и код 1', async (_, args) => {
    const { io, out, err } = memoryIo();

    expect(await PausePreview.run(args, rollback.dbDir, undefined, io)).toBe(1);
    expect(err).toHaveLength(1);
    expect(out).toEqual([]);
  });
});
