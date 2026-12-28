import { beforeEach, describe, expect, spyOn, test } from 'bun:test';
import { DATA_FILES } from '@o-scl/assembly';
import { DerivedPolisIds } from '@o-scl/be-stream';
import {
  AddParticipantUcDef,
  EndParticipationUcDef,
  FoundPolisUcDef,
  GetParticipantsUcDef,
  GetPolisUcDef,
  PolisModuleDef,
  SetOutcomeUcDef,
} from '@o-scl/domain/polis/contract';
import {
  CompleteProjectUcDef,
  CreateProjectUcDef,
  ListProjectsUcDef,
  ProjectsModuleDef,
} from '@o-scl/domain/projects/contract';
import { CoreErrors } from 'dmg-core';
import { expectOk, testUuid, useTempDir } from 'dmg-core/testing';
import { type CompaniesSource, company } from 'open-polis/connect';
import { NUR_UUID, ScriptApp } from './_app';
import { PolisPast } from './polis-past';
import {
  ANNA,
  AT,
  BORIS,
  companies,
  FILES,
  LEFT_RECORD,
  LIVE,
  MENTOR,
  on,
  PARENT,
  PAST,
  RUNNING,
  stream,
  student,
  URL,
} from './polis-past.test-kit';
import { memoryIo } from './script-io.test-kit';

// Перенос против настоящего polis в памяти: права, порядок и дни проверяет он
// сам. Какие дни и что мешает — у `PastStream`.

const dir = useTempDir('polis-past-');
let source: CompaniesSource;
let at: number;
/** Один polis на тест: память живёт, пока живо приложение. */
let live: ScriptApp | undefined;

const openLive = async () => {
  live ??= await ScriptApp.create({ dbDir: dir().path, openPolis: source });
  return live;
};

beforeEach(async () => {
  live = undefined;
  at = AT;
  for (const [file, rows] of Object.entries(FILES)) {
    await Bun.write(dir().file(file), JSON.stringify(rows));
  }
  await Bun.write(
    dir().file('left.json'),
    JSON.stringify({ [LEFT_RECORD]: on('2026-06-12') }),
  );
  source = companies();
});

const run = async (args: string[], answers: string[] = []) => {
  const urls: (string | undefined)[] = [];
  const waits: number[] = [];
  const { io, out, err, asked } = memoryIo(answers);
  const code = await PolisPast.run(args, dir().path, {
    io,
    open: (dbDir, url) => {
      urls.push(url);
      return url === undefined ? ScriptApp.create({ dbDir }) : openLive();
    },
    wait: async (ms) => {
      waits.push(ms);
      source.down = false;
    },
    now: () => at,
  });
  return { code, out: out.join('\n'), err: err.join('\n'), asked, urls, waits };
};
const left = () => ['--left', dir().file('left.json')];
const write = (...ids: string[]) =>
  run([...LIVE, ...left(), '--write', ...ids], ['да']);
const numbered = () => run(['numbers', '--write'], ['да']);
const files = () =>
  Promise.all(
    [DATA_FILES.stream, DATA_FILES.student].map((it) =>
      Bun.file(dir().file(it)).text(),
    ),
  );

const COMMANDS: readonly unknown[] = [
  FoundPolisUcDef,
  CreateProjectUcDef,
  AddParticipantUcDef,
  EndParticipationUcDef,
  SetOutcomeUcDef,
  CompleteProjectUcDef,
];
const refusal = (code: string) => ({ ok: false, error: { code } });

/** Встать между скриптом и polis: `answer` решает, что тот услышит. */
const answering = async (
  answer: (uc: unknown, send: () => Promise<unknown>) => Promise<unknown>,
) => {
  const app = await openLive();
  const run = app.run.bind(app) as (...args: unknown[]) => Promise<unknown>;
  const asApp = app.runAsApp.bind(app) as typeof run;
  const from = app.runFrom.bind(app) as typeof run;
  spyOn(app, 'run').mockImplementation(((...args: unknown[]) =>
    answer(args[1], () => run(...args))) as never);
  spyOn(app, 'runAsApp').mockImplementation(((...args: unknown[]) =>
    answer(args[2], () => asApp(...args))) as never);
  spyOn(app, 'runFrom').mockImplementation(((...args: unknown[]) =>
    answer(args[2], () => from(...args))) as never);
};

const inPolis = async () => {
  const app = await openLive();
  const projects = expectOk(
    await app.run(ProjectsModuleDef, ListProjectsUcDef, { polisId: PARENT }),
  );
  return Promise.all(
    projects.map(async ({ name, state, ownPolisId }) => {
      const polisId = ownPolisId ?? '';
      const polis = expectOk(
        await app.run(PolisModuleDef, GetPolisUcDef, { polisId }),
      );
      const { participants } = expectOk(
        await app.run(PolisModuleDef, GetParticipantsUcDef, { polisId }),
      );
      return {
        name,
        state,
        founded: polis.happened,
        closed: polis.closed?.happened,
        people: participants.map(({ person, periods, outcome }) => [
          person.personId,
          periods.map(({ came, gone }) => [came.happened, gone?.happened]),
          outcome?.text,
          outcome?.happened,
        ]),
      };
    }),
  );
};
const day = (it: string) => ({ day: it, imported: true as const });
const polisOf = (streamId: string) =>
  new DerivedPolisIds(PARENT, streamId).polisId;

describe('polis-past: отчёт', () => {
  test('без адреса — потоки по номерам, адрес polis никто не берёт, файлы те же', async () => {
    const before = await files();
    const res = await run(left());

    expect(res).toMatchObject({
      code: 0,
      err: '',
      asked: [],
      urls: [undefined],
    });
    expect(res.out.indexOf('ядро - 1 ')).toBeLessThan(
      res.out.indexOf('ядро - 2 '),
    );
    expect(res.out).toContain('Всего: потоков 2, людей 3, шагов 10');
    expect(res.out).toContain(`${BORIS}: пришёл 2026-06-02, ушёл ~2026-06-12`);
    expect(res.out).toContain(`получат: ${MENTOR}, ${NUR_UUID}`);
    expect(await files()).toEqual(before);
  });

  test('по живому polis: у кого голос есть, того не называет; ничего не пишет', async () => {
    const res = await run([...LIVE, ...left()]);

    expect(res.code).toBe(0);
    expect(res.out).toContain(`получат: ${MENTOR}`);
    expect(res.out).not.toContain(`${MENTOR}, ${NUR_UUID}`);
    expect(await inPolis()).toEqual([]);
  });

  test('уход затёрт, прежней копии нет — помеха', async () => {
    const res = await run([]);
    expect(res.code).toBe(1);
    expect(res.out).toContain('ПОМЕХА');
  });
});

describe('polis-past: запись', () => {
  test('без номера и без «да» не пишет', async () => {
    const early = await write(PAST);
    expect([early.code, early.asked]).toEqual([1, []]);
    expect(early.err).toContain('Номера нет');

    await numbered();
    const refused = await run([...LIVE, ...left(), '--write', PAST], ['нет']);
    expect(refused.code).toBe(1);
    expect(refused.asked[0]).toContain(URL);
    expect(refused.asked[0]).toContain('«U7 School»');
    expect(await inPolis()).toEqual([]);
  });

  test('помеха — не пишет и не спрашивает', async () => {
    await numbered();
    const res = await run([...LIVE, '--write', PAST], ['да']);
    expect([res.code, res.asked]).toEqual([1, []]);
    expect(await inPolis()).toEqual([]);
  });

  test('пишет только названный поток; второй прогон — 0 шагов', async () => {
    await numbered();
    const before = await files();
    const res = await write(PAST);
    expect(res).toMatchObject({ code: 0, err: '' });
    expect(res.out).toContain('перенесён');

    expect(await inPolis()).toEqual([
      {
        name: 'u7-school/Алгоритмика: ядро - 1',
        state: 'completed',
        founded: day('2026-06-01'),
        closed: { ...day('2026-07-01'), approximate: true },
        people: [
          [
            ANNA,
            [[day('2026-06-02'), undefined]],
            'Пройден',
            day('2026-06-30'),
          ],
          [
            BORIS,
            [[day('2026-06-02'), { ...day('2026-06-12'), approximate: true }]],
            undefined,
            undefined,
          ],
        ],
      },
    ]);
    const again = await write(PAST);
    expect([again.code, again.asked]).toEqual([0, []]);
    expect(again.out).toContain('шагов 0');
    expect(await files()).toEqual(before);
  });

  test('идущий поток остаётся открытым', async () => {
    await numbered();
    const res = await write(RUNNING);
    expect(res.code).toBe(0);
    const [running] = await inPolis();
    expect(running?.state).toBe('open');
    expect(running?.people).toEqual([
      [BORIS, [[day('2026-06-02'), undefined]], undefined, undefined],
    ]);
  });

  test('polis замолчал на каждом обращении по очереди: повтор доносит всё, второго нет', async () => {
    await numbered();
    let alive = 0;
    let calls = 0;
    // Обращений: чтения и шаги; молчит одно, `wait` или новый запуск — дальше.
    Object.defineProperty(source, 'down', {
      get: () => ++calls === alive,
      set: () => {},
    });
    let code = 1;
    for (alive = 1; alive < 25; alive++) {
      calls = 0;
      code = (await write(PAST)).code;
    }
    expect(code).toBe(0);
    alive = 0;
    const [passed, ...others] = await inPolis();
    expect(others).toEqual([]);
    expect(passed?.state).toBe('completed');
    expect(passed?.people.map(([, periods]) => periods)).toEqual([
      [[day('2026-06-02'), undefined]],
      [[day('2026-06-02'), { ...day('2026-06-12'), approximate: true }]],
    ]);
  });

  test('молчание посреди записи: ждёт 10 секунд и повторяет', async () => {
    await numbered();
    let writes = 0;
    Object.defineProperty(source, 'down', {
      get: () => ++writes === 5,
      set: () => {},
    });
    const res = await write(PAST);
    expect([res.code, res.waits]).toEqual([0, [10_000]]);
  });

  test('ответ на каждую команду потерян — повтор узнаёт сделанное', async () => {
    await numbered();
    const lost = new Set<unknown>();
    await answering(async (uc, send) => {
      const res = await send();
      if (!COMMANDS.includes(uc) || lost.has(uc)) return res;
      lost.add(uc);
      return refusal(CoreErrors.SERVICE_UNAVAILABLE.code);
    });
    expect(await write(PAST)).toMatchObject({
      code: 0,
      err: '',
      waits: COMMANDS.map(() => 10_000),
    });
    expect(lost.size).toBe(COMMANDS.length);
    const [passed] = await inPolis();
    expect(passed?.people.map(([, periods]) => periods)).toEqual([
      [[day('2026-06-02'), undefined]],
      [[day('2026-06-02'), { ...day('2026-06-12'), approximate: true }]],
    ]);
  });

  test('polis отказал посреди потока — дальше не идёт и следующий не начинает', async () => {
    await numbered();
    const sent: unknown[] = [];
    await answering(async (uc, send) => {
      if (COMMANDS.includes(uc)) sent.push(uc);
      if (uc !== AddParticipantUcDef) return send();
      return refusal(CoreErrors.ACCESS_DENIED.code);
    });
    const res = await write(PAST, RUNNING);
    expect(res.code).toBe(1);
    expect(res.err).toContain('addParticipant — ACCESS_DENIED');
    expect(sent).toEqual([
      FoundPolisUcDef,
      CreateProjectUcDef,
      AddParticipantUcDef,
    ]);
  });

  test('после записи в polis не то — не «перенесён»', async () => {
    await numbered();
    await answering(async (uc, send) =>
      uc === CompleteProjectUcDef ? { ok: true, value: {} } : send(),
    );
    const res = await write(PAST);
    expect(res.code).toBe(1);
    expect(res.err).toContain('осталось: шагов 1');
  });

  test('polis молчит при чтении — не «потока там нет»', async () => {
    source.down = true;
    const res = await run([...LIVE, ...left()]);
    expect([res.code, res.out]).toEqual([1, '']);
    expect(res.err).toContain('SERVICE_UNAVAILABLE');
  });

  test('чужой id потока — отказ до вопроса', async () => {
    await numbered();
    const res = await write(testUuid('нет такого'));
    expect([res.code, res.asked]).toEqual([1, []]);
  });
});

describe('polis-past: накопленное после переноса', () => {
  const VERA = testUuid('person:вера');
  const NEW = testUuid('поток 10');
  const DAY = 24 * 60 * 60 * 1000;
  const utc = (at: number) => ({
    day: new Date(at).toISOString().slice(0, 10),
  });
  const imported = (at: number) => ({ ...utc(at), imported: true as const });
  const save = (file: string, rows: unknown) =>
    Bun.write(dir().file(file), JSON.stringify(rows));
  const boris = student(testUuid('запись бориса 2'), RUNNING, BORIS, 'active');
  const vera = student(testUuid('запись веры'), RUNNING, VERA, 'active');
  const running = { ...stream(RUNNING, 2, 'active'), number: 2 };

  beforeEach(async () => {
    at = Date.now();
    const { companies } = source;
    source = {
      ...source,
      companies: [
        ...companies,
        company({
          polisId: testUuid('polis:ещё люди'),
          name: 'Ещё люди',
          leader: { personId: VERA, name: 'Вера' },
        }),
      ],
    };
    await save(DATA_FILES.stream, [running]);
    await save(DATA_FILES.student, [boris, vera]);
    const first = await run([...LIVE, '--write', RUNNING], ['да']);
    expect([first.code, first.err]).toEqual([0, '']);
  });

  test('приход, уход и исход: отчёт с днями, запись, дальше 0 шагов — и без файла уходов', async () => {
    const now = Date.now();
    await save(DATA_FILES.student, [
      {
        ...boris,
        status: 'abandoned',
        abandonDetails: { who: 'platform', cause: 'inactivity' },
        stays: [
          {
            from: on('2026-06-02'),
            came: 'unknown',
            gone: { at: now, by: 'platform', idleDays: 14 },
          },
        ],
      },
      {
        ...vera,
        status: 'advanced',
        completedAt: now - DAY,
        outcomeBy: MENTOR,
      },
      student(testUuid('запись анны 2'), RUNNING, ANNA, 'active', {
        stays: [{ from: now - 2 * DAY, came: 'accepted' }],
      }),
    ]);

    const report = await run(LIVE);
    expect([report.code, report.err]).toEqual([0, '']);
    expect(report.out).toContain('шагов 3');
    expect(report.out).toContain(
      `НАКОПЛЕНО addParticipant · ${ANNA} · ${utc(now - 2 * DAY).day} · от ${MENTOR}`,
    );
    expect(report.out).toContain(
      `НАКОПЛЕНО endParticipation · ${BORIS} · ${utc(now).day} · от приложения`,
    );
    expect(report.out).toContain(
      `НАКОПЛЕНО setOutcome · ${VERA} · ${utc(now - DAY).day} · от ${MENTOR}`,
    );

    const args = [...LIVE, '--write', RUNNING];
    expect(await run(args, ['да'])).toMatchObject({ code: 0, err: '' });
    const [it] = await inPolis();
    expect(it?.people).toEqual([
      [BORIS, [[day('2026-06-02'), utc(now)]], undefined, undefined],
      [VERA, [[day('2026-06-02'), undefined]], 'Пройден', imported(now - DAY)],
      [ANNA, [[utc(now - 2 * DAY), undefined]], undefined, undefined],
    ]);
    const again = await run(args, ['да']);
    expect([again.code, again.asked]).toEqual([0, []]);
    expect(again.out).toContain('шагов 0');
  });

  test('ответ потерян на каждом шаге потока, прожитого без polis, — повтор узнаёт сделанное', async () => {
    const begun = Date.now() - 5 * DAY;
    await save(DATA_FILES.stream, [
      running,
      {
        ...stream(NEW, 10, 'completed'),
        // Поток заводит организатор U7 School; в тесте он один.
        mentorId: NUR_UUID,
        number: 10,
        createdAt: begun,
        launchedAt: begun + DAY,
        launchedBy: NUR_UUID,
        completedAt: begun + 3 * DAY,
        completedBy: NUR_UUID,
      },
    ]);
    await save(DATA_FILES.student, [
      boris,
      vera,
      student(testUuid('запись анны 3'), NEW, ANNA, 'advanced', {
        stays: [{ from: begun, came: 'self' }],
        completedAt: begun + 2 * DAY,
        outcomeBy: NUR_UUID,
      }),
      student(testUuid('запись бориса 3'), NEW, BORIS, 'abandoned', {
        stays: [
          { from: begun, came: 'self', gone: { at: begun + DAY, by: 'self' } },
        ],
      }),
    ]);
    const lost = new Set<string>();
    await answering(async (uc, send) => {
      const res = await send();
      const { name } = uc as { name: string };
      if (/^(get|list)/.test(name) || lost.has(name)) return res;
      lost.add(name);
      return refusal(CoreErrors.SERVICE_UNAVAILABLE.code);
    });

    const res = await run([...LIVE, '--write', NEW], ['да']);
    expect(res).toMatchObject({ code: 0, err: '' });
    expect(lost).toEqual(
      new Set([
        'foundPolis',
        'createProject',
        'openEnrollment',
        'joinPolis',
        'leaveParticipation',
        'closeEnrollment',
        'setOutcome',
        'completeProject',
      ]),
    );
    const it = (await inPolis()).find(({ name }) => name.endsWith(' 10'));
    expect(it).toEqual({
      name: 'u7-school/Алгоритмика: ядро - 10',
      state: 'completed',
      founded: imported(begun),
      closed: imported(begun + 3 * DAY),
      people: [
        [ANNA, [[utc(begun), undefined]], 'Пройден', imported(begun + 2 * DAY)],
        [BORIS, [[utc(begun), utc(begun + DAY)]], undefined, undefined],
      ],
    });
  });

  test('polis ушёл дальше школы — помеха с именем расхождения', async () => {
    const app = await openLive();
    await app.runAsApp('тест', PolisModuleDef, EndParticipationUcDef, {
      polisId: polisOf(RUNNING),
      personId: BORIS,
      basis: 'Закончили в самом polis',
    });
    const res = await run(LIVE);
    expect(res.code).toBe(1);
    expect(res.out).toContain(`ПОМЕХА ${BORIS}: gone_in_polis`);
  });
});

describe('polis-past: номера', () => {
  test('без --write только показывает', async () => {
    const before = await files();
    const res = await run(['numbers']);
    expect([res.code, res.asked]).toEqual([0, []]);
    expect(res.out).toContain(`${PAST} · «Алгоритмика - 1» → 1`);
    expect(await files()).toEqual(before);
  });

  test('пишет только номер; второй раз писать нечего', async () => {
    expect((await numbered()).code).toBe(0);
    const [streams = ''] = await files();
    const rows = FILES[DATA_FILES.stream] as object[];
    expect(JSON.parse(streams)).toEqual([
      { ...rows[0], number: 2 },
      { ...rows[1], number: 1 },
    ]);
    expect((await run(['numbers', '--write'])).out).toContain('есть у всех');
  });

  test('без «да» номера не пишет', async () => {
    const before = await files();
    const res = await run(['numbers', '--write'], ['нет']);
    expect([res.code, res.asked.length]).toEqual([1, 1]);
    expect(await files()).toEqual(before);
  });

  test('записанный номер занят, последний до системы — ещё можно', async () => {
    const rows = [
      { ...stream(PAST, 1, 'completed'), title: 'Другое', number: 9 },
      stream(RUNNING, 9, 'active'),
    ];
    await Bun.write(dir().file(DATA_FILES.stream), JSON.stringify(rows));
    expect((await run(['numbers'])).err).toContain('номер занят');

    await Bun.write(dir().file(DATA_FILES.stream), JSON.stringify([rows[1]]));
    expect((await run(['numbers'])).out).toContain('→ 9');
  });

  test.each([
    ['ноль', [0, 1], 'номер не от 1 до 9'],
    ['повтор', [1, 1], 'номер занят'],
    ['больше выданных до системы', [1, 10], 'номер не от 1 до 9'],
  ])('%s — не пишет ничего', async (_, [a = 0, b = 0], why) => {
    const rows = [stream(PAST, a, 'completed'), stream(RUNNING, b, 'active')];
    await Bun.write(dir().file(DATA_FILES.stream), JSON.stringify(rows));
    const before = await files();
    const res = await numbered();
    expect([res.code, res.asked]).toEqual([1, []]);
    expect(res.err).toContain(why);
    expect(await files()).toEqual(before);
  });
});

describe('polis-past: вызов', () => {
  test.each([
    [['--write', PAST]],
    [[...LIVE, '--write']],
    [['--polis', URL]],
    [['--school', PARENT]],
    [['--polis', '--school', PARENT]],
    [[...LIVE, '--write', 'не-uuid']],
    [['--live']],
    [['numbers', '--force']],
  ])('%p — отказ', async (args) => {
    const res = await run(args);
    expect([res.code, res.urls]).toEqual([1, []]);
    expect(res.err).toContain('Отчёт:');
  });

  test('без DB_DIR — отказ: живой каталог сам не берётся', async () => {
    const { io, err } = memoryIo();
    const ports = {
      io,
      open: openLive,
      wait: async () => {},
      now: () => AT,
    };
    expect(await PolisPast.run([], undefined, ports)).toBe(1);
    expect(err).toEqual(['DB_DIR обязателен']);
  });

  test('назван чужой поток — отказ с его id', async () => {
    const other = testUuid('чужой поток');
    const res = await run([...LIVE, '--write', other]);
    expect([res.code, res.asked]).toEqual([1, []]);
    expect(res.err).toContain(`Потоков с такими id нет: ${other}`);
  });

  test('файл уходов с чужой записью — отказ', async () => {
    await Bun.write(
      dir().file('left.json'),
      JSON.stringify({ [testUuid('чужая')]: AT }),
    );
    const res = await run(left());
    expect(res.code).toBe(1);
    expect(res.err).toContain('записей нет в школе');
  });
});
