import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { DATA_FILES } from '@o-scl/assembly';
import { LocalZone } from '@o-scl/kernel';
import {
  AT,
  allStepsDone,
  daysAgo,
  LapseDataDir,
  memoryIo,
  studying,
} from './lapse-data.test-kit';
import { LapsePreview } from './lapse-preview';

// С-2: список молчащих перед выкаткой — только чтение, правило — то же, что у
// обхода (`StudentIdleFacts`, `StudentAr.lapseOutlook`). Данные — свежий мир
// во временном каталоге ОС, записи студентов — под случай.

const ID = (n: number) =>
  `0e0e0e0e-0000-4000-8000-${String(n).padStart(12, '0')}`;
const HOUR = 60 * 60 * 1000;
const NO_USER = '0e0e0e0e-0000-4000-8000-0000000000ff';
const DAY = 24 * HOUR;

let data: LapseDataDir;
let names: string[];
beforeAll(async () => {
  data = await LapseDataDir.create();
  const running = await data.stream('active');
  const recruiting = await data.stream('enrollment');
  const users = await data.users();
  names = users.slice(0, 6).map((user) => user.name);
  const user = (n: number) => users[n]?.uuid ?? '';
  await data.writeStudents([
    // 40 дней молчания при сроке 30 — предупреждение на первом обходе
    studying(ID(1), running, user(0), daysAgo(40)),
    // 27 дней — не меньше срока − 4: в списке, предупреждение позже
    studying(ID(2), running, user(1), daysAgo(27)),
    // 20 дней — меньше срока − 4: не в списке
    studying(ID(3), running, user(2), daysAgo(20)),
    // ждёт итога: программа пройдена — простоя нет
    studying(ID(4), running, user(3), daysAgo(40), {
      steps: allStepsDone(running, daysAgo(40)),
    }),
    // зачислен, ещё не учится
    studying(ID(5), running, user(4), daysAgo(40), { status: 'enrolled' }),
    // учится в потоке в наборе: поток не идёт
    studying(ID(6), recruiting, user(5), daysAgo(40)),
    // ровно срок − 4 (26 дней), профиля нет — в списке, имя «Студент»
    studying(ID(7), running, NO_USER, daysAgo(26)),
    // 29 дней: предупреждение — на обходе через сутки после ближайшего (04:00 UTC завтра)
    studying(ID(8), running, user(0), daysAgo(29)),
  ]);
});
afterAll(() => data.dispose());

describe('LapsePreview.rows', () => {
  it('в списке — учащиеся идущего потока с простоем ≥ срок − 4, по дате записи', async () => {
    const rows = await LapsePreview.of(data.dbDir, undefined).rows(AT);

    expect(rows.map(({ name, days, term }) => ({ name, days, term }))).toEqual([
      { name: names[0] ?? '', days: 40, term: 30 },
      { name: names[0] ?? '', days: 29, term: 30 },
      { name: names[1] ?? '', days: 27, term: 30 },
      { name: 'Студент', days: 26, term: 30 },
    ]);
  });

  it('даты — моменты обхода 04:00 UTC; первый обход — признаком', async () => {
    const [silent, soon] = await LapsePreview.of(data.dbDir, undefined).rows(
      AT,
    );
    // AT — 15.01 12:00 UTC; ближайший обход — 16.01 04:00 UTC (+16 ч)
    const sweep = AT + 16 * HOUR;

    expect(silent).toMatchObject({
      warnAt: sweep,
      warned: false,
      firstSweep: true,
      recordAt: sweep + 4 * DAY,
    });
    expect(soon).toMatchObject({
      warnAt: sweep + DAY,
      firstSweep: false,
    });
  });

  it('первый обход — только ближайший: «сейчас» ровно в 04:00, предупреждение через сутки — не первый', async () => {
    const sweep = AT + 16 * HOUR;
    const rows = await LapsePreview.of(data.dbDir, undefined).rows(sweep);

    expect(rows.map(({ days, firstSweep }) => ({ days, firstSweep }))).toEqual([
      { days: 40, firstSweep: true },
      { days: 29, firstSweep: false },
      { days: 27, firstSweep: false },
      { days: 26, firstSweep: false },
    ]);
  });
});

describe('LapsePreview.render', () => {
  const zone = LocalZone.of('UTC');
  const row = {
    streamTitle: 'Поток',
    name: 'Андрей',
    days: 31,
    term: 30,
    warnAt: AT + 7 * HOUR,
    recordAt: AT + 7 * HOUR + 4 * DAY,
  };

  it('шапка, строка на человека с датами по зоне, итог', () => {
    expect(
      LapsePreview.render(
        [
          { ...row, warned: false, firstSweep: true },
          { ...row, name: 'Тимур', warned: true, firstSweep: false },
          { ...row, name: 'Марина', warned: false, firstSweep: false },
        ],
        AT,
        zone,
      ),
    ).toEqual([
      'Молчащие на 15.01.2027 12:00 (UTC) (простой ≥ срок − 4 дн.); личные данные — только координатору.',
      '«Поток» · Андрей · 31 дн. при сроке 30 · предупреждение — на первом обходе 15.01.2027 19:00 (UTC) · запись 19.01.2027 19:00 (UTC)',
      '«Поток» · Тимур · 31 дн. при сроке 30 · предупреждение было 15.01.2027 19:00 (UTC) · запись 19.01.2027 19:00 (UTC)',
      '«Поток» · Марина · 31 дн. при сроке 30 · предупреждение 15.01.2027 19:00 (UTC) · запись 19.01.2027 19:00 (UTC)',
      'Всего: 3',
    ]);
  });
});

describe('LapsePreview.run', () => {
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

      const code = await LapsePreview.run([], broken.dbDir, undefined, io);

      expect(code).toBe(1);
      expect(err.join('\n')).toContain(says);
      expect(out).toEqual([]);
    } finally {
      await broken.dispose();
    }
  });

  it('--at: таблица в вывод, код 0, файлы данных — те же байты', async () => {
    const before = await data.fingerprint();
    const { io, out, err } = memoryIo();

    const code = await LapsePreview.run(
      ['--at', new Date(AT).toISOString()],
      data.dbDir,
      undefined,
      io,
    );

    expect(err).toEqual([]);
    expect(code).toBe(0);
    expect(out.join('\n')).toContain(names[0] ?? '?');
    expect(out.join('\n')).not.toContain(names[2] ?? '?');
    expect(await data.fingerprint()).toEqual(before);
  });

  it('неверный --at — сообщение и код 1', async () => {
    const { io, err } = memoryIo();

    expect(
      await LapsePreview.run(['--at', 'вчера'], data.dbDir, undefined, io),
    ).toBe(1);
    expect(err).toHaveLength(1);
  });
});
