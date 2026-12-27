import { beforeEach, describe, expect, spyOn, test } from 'bun:test';
import { DATA_FILES, U7_SCHOOL_ID } from '@o-scl/assembly';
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
import type { StreamState, StudentState } from '@o-scl/domain/stream/testing';
import { CoreErrors } from 'dmg-core';
import { expectOk, testUuid, useTempDir } from 'dmg-core/testing';
import { type CompaniesSource, company } from 'open-polis/connect';
import { NUR_UUID, ScriptApp } from './_app';
import { memoryIo } from './lapse-data.test-kit';
import { PolisPast } from './polis-past';

// Перенос против настоящего polis в памяти: права, порядок и дни проверяет он
// сам. Какие дни и что мешает — у `PastStream`.

const dir = useTempDir('polis-past-');
const on = (day: string) => Date.parse(`${day}T10:00:00Z`);
const AT = on('2026-12-27');
const PARENT = testUuid('polis:U7 School');
const MENTOR = testUuid('person:ментор');
const ANNA = testUuid('person:анна');
const BORIS = testUuid('person:борис');
const MODULE = testUuid('module');
const STEP = testUuid('step');
const [PAST, RUNNING] = [testUuid('поток 1'), testUuid('поток 2')] as [
  string,
  string,
];
const URL = 'http://polis.test';
const LIVE = ['--polis', URL, '--school', PARENT];
const LEFT_RECORD = testUuid('запись борис');

const stream = (
  uuid: string,
  n: number,
  status: StreamState['status'],
): Partial<StreamState> => ({
  uuid,
  schoolId: U7_SCHOOL_ID,
  title: `Алгоритмика - ${n}`,
  description: 'Прошлый',
  mentorId: MENTOR,
  moduleId: MODULE,
  startDate: on('2026-06-05'),
  status,
  contentSnapshot: [],
  createdAt: on('2026-06-01'),
  updatedAt: on('2026-07-01'),
});
const student = (
  uuid: string,
  streamId: string,
  userId: string,
  status: StudentState['status'],
  extra: Partial<StudentState> = {},
): Partial<StudentState> => ({
  uuid,
  streamId,
  userId,
  enrolledAt: on('2026-06-02'),
  status,
  currentStepId: STEP,
  steps: [{ stepId: STEP, status: 'issued', issuedAt: on('2026-06-05') }],
  createdAt: on('2026-06-02'),
  updatedAt: on('2026-12-06'),
  ...extra,
});
const FILES: Record<string, unknown> = {
  [DATA_FILES.user]: [NUR_UUID, MENTOR, ANNA, BORIS].map((uuid, i) => ({
    uuid,
    name: `Человек ${i}`,
    telegramId: i + 1,
    createdAt: AT,
  })),
  [DATA_FILES.member]: [
    { uuid: NUR_UUID, roles: ['MODERATOR'], createdAt: AT },
  ],
  [DATA_FILES.module]: [
    {
      uuid: MODULE,
      title: 'Алгоритмика: ядро',
      description: 'Основы',
      authorId: MENTOR,
      status: 'published',
      projects: [],
      createdAt: AT,
    },
  ],
  [DATA_FILES.stream]: [
    stream(RUNNING, 2, 'active'),
    stream(PAST, 1, 'completed'),
  ],
  [DATA_FILES.student]: [
    student(testUuid('запись анна'), PAST, ANNA, 'advanced', {
      completedAt: on('2026-06-30'),
    }),
    student(LEFT_RECORD, PAST, BORIS, 'abandoned', {
      abandonDetails: { who: 'mentor', cause: 'by_mentor' },
    }),
    student(testUuid('запись бориса 2'), RUNNING, BORIS, 'active'),
  ],
};

let source: CompaniesSource;
/** Один polis на тест: память живёт, пока живо приложение. */
let live: ScriptApp | undefined;

const openLive = async () => {
  live ??= await ScriptApp.create({ dbDir: dir().path, openPolis: source });
  return live;
};

beforeEach(async () => {
  live = undefined;
  for (const [file, rows] of Object.entries(FILES)) {
    await Bun.write(dir().file(file), JSON.stringify(rows));
  }
  await Bun.write(
    dir().file('left.json'),
    JSON.stringify({ [LEFT_RECORD]: on('2026-06-12') }),
  );
  source = {
    app: 'open-school',
    companies: [
      company({
        polisId: PARENT,
        name: 'U7 School',
        ownerApp: 'open-school',
        leader: { personId: NUR_UUID, name: 'Нур' },
      }),
      // Студенты и ментор в U7 School не состоят, но сервис людей их знает.
      company({
        polisId: testUuid('polis:люди'),
        name: 'Люди',
        leader: { personId: MENTOR, name: 'Ментор' },
        members: [
          { personId: ANNA, name: 'Анна', voice: false },
          { personId: BORIS, name: 'Борис', voice: false },
        ],
      }),
    ],
  };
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
    now: () => AT,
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
  spyOn(app, 'run').mockImplementation(((...args: unknown[]) =>
    answer(args[1], () => run(...args))) as never);
  spyOn(app, 'runAsApp').mockImplementation(((...args: unknown[]) =>
    answer(args[2], () => asApp(...args))) as never);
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
