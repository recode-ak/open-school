import { describe, expect, test } from 'bun:test';
import type {
  StreamParticipant,
  StreamPolis,
  StreamRecordState,
  StreamState,
  StudentRecordState,
  StudentState,
} from '@o-scl/domain/stream';
import { LocalZone } from '@o-scl/kernel';
import { JsonFile } from 'dmg-core/app';
import { testUuid, useTempDir } from 'dmg-core/testing';
import { DerivedPolisIds } from '../polis/derived-polis-ids';
import { PolisSwitch } from './polis-switch';
import type { StreamRows } from './polis-switch.types';

// Прежние файлы ↔ половины: что стало чем, какие отличия известны заранее и что
// останавливает. Разговор и файлы — у `scripts/streams-switch.ts`.

const dir = useTempDir('polis-switch-');
const SCHOOL = testUuid('полис школы');
const MENTOR = testUuid('ментор');
const ANNA = testUuid('анна');
const BORIS = testUuid('борис');
const STREAM = testUuid('поток');
const RUNNING = testUuid('поток идёт');
const STEP = testUuid('шаг');
const at = (text: string) => Date.parse(`${text}:00Z`);
const imported = (day: string, approximate = false) => ({
  day,
  imported: true as const,
  ...(approximate && { approximate }),
});

const stream = (extra: Partial<StreamState> = {}): StreamState => ({
  uuid: STREAM,
  schoolId: testUuid('школа'),
  mentorId: MENTOR,
  moduleId: testUuid('модуль'),
  title: 'Алгоритмика - 1',
  description: 'Прошлый',
  startDate: at('2026-06-05T10:00'),
  status: 'completed',
  number: 1,
  contentSnapshot: [],
  createdAt: at('2026-06-01T10:00'),
  updatedAt: at('2026-07-01T10:00'),
  version: 3,
  ...extra,
});
const running = () => stream({ uuid: RUNNING, status: 'active' });

const student = (
  id: string,
  userId: string,
  extra: Partial<StudentState> = {},
): StudentState => ({
  uuid: testUuid(id),
  streamId: STREAM,
  userId,
  enrolledAt: at('2026-06-02T10:00'),
  status: 'active',
  currentStepId: STEP,
  steps: [],
  createdAt: at('2026-06-02T10:00'),
  updatedAt: at('2026-12-06T10:00'),
  version: 2,
  ...extra,
});
const graduate = (extra: Partial<StudentState> = {}) =>
  student('выпускник', ANNA, {
    status: 'advanced',
    completedAt: at('2026-06-30T10:00'),
    ...extra,
  });
const left = (extra: Partial<StudentState> = {}) =>
  student('ушедший', BORIS, {
    status: 'abandoned',
    abandonDetails: { who: 'mentor', cause: 'by_mentor' },
    ...extra,
  });

const polis = (closed?: string): StreamPolis => ({
  leader: { personId: MENTOR, name: 'Ментор' },
  enrollmentOpen: false,
  ...(closed && {
    closed: {
      at: at('2026-12-27T10:00'),
      happened: imported(closed, true),
    } as StreamPolis['closed'],
  }),
});
const idOf = ({ uuid, streamId }: StudentState, from?: number) =>
  new DerivedPolisIds(SCHOOL, streamId).periodId(
    uuid,
    from === undefined ? { from: 0, came: 'unknown' } : { from, came: 'self' },
  );

/** Участник polis с одним периодом. */
const participant = (
  row: StudentState,
  came: object,
  extra: { gone?: object; outcome?: object; how?: 'joined' | 'added' } = {},
  from?: number,
) =>
  ({
    person: { personId: row.userId, name: 'Человек' },
    periods: [
      {
        periodId: idOf(row, from),
        came: { at: 1, how: extra.how ?? 'added', happened: came },
        ...(extra.gone && {
          gone: { at: 2, how: 'ended', happened: extra.gone },
        }),
      },
    ],
    ...(extra.outcome && { outcome: extra.outcome }),
  }) as unknown as StreamParticipant;

const ANNA_IN = (row = graduate()) =>
  participant(row, imported('2026-06-02'), {
    outcome: { at: 3, text: 'Пройден', happened: imported('2026-06-30') },
  });
const BORIS_IN = () =>
  participant(left(), imported('2026-06-02'), {
    gone: imported('2026-06-12'),
  });

const at_ = (rows: StreamRows, known: readonly StreamParticipant[]) => {
  const polises = new Map([
    [STREAM, polis('2026-07-01')],
    [RUNNING, polis()],
  ]);
  const said: unknown[] = [];
  const say = (...args: unknown[]) => void said.push(args);
  const logger = { debug: say, info: say, warn: say, error: say };
  const reader = {
    polises: async (ids: readonly string[]) =>
      new Map([...polises].filter(([id]) => ids.includes(id))),
    participants: async (ids: Iterable<string>) =>
      new Map([...ids].map((id) => [id, id === STREAM ? known : []])),
    participations: async () => new Map(),
  };
  const files = {
    streamFile: dir().file('halves/streams.json'),
    studentFile: dir().file('halves/students.json'),
  };
  const it = new PolisSwitch({
    reader,
    schoolPolisId: SCHOOL,
    zone: LocalZone.of('Asia/Oral'),
    logger,
  });
  const put = async (
    streams: readonly StreamRecordState[],
    students: readonly StudentRecordState[],
  ) => {
    await new JsonFile(files.streamFile).write(streams);
    await new JsonFile(files.studentFile).write(students);
  };
  /** Половины собраны, записаны и сверены. */
  const passed = async () => {
    const halves = await it.halves(rows);
    await put(halves.streams, halves.students);
    return { halves, ...(await it.compare(rows, files)) };
  };
  return { it, polises, files, put, passed };
};
const counted = (differences: readonly { kind: string }[]) =>
  Object.fromEntries(
    Object.entries(Object.groupBy(differences, ({ kind }) => kind)).map(
      ([kind, all]) => [kind, all?.length],
    ),
  );

describe('прежние записи', () => {
  test('поле, которого новая версия не знает, — помеха: половина его потеряла бы', () => {
    const row = { ...graduate(), прежнее: 1 };

    expect(PolisSwitch.prior([stream()], [row])).toMatchObject({
      problems: [`${row.uuid}: новая версия потеряет поля: прежнее`],
    });
  });

  test('негодная запись — помеха с местом, без значений', () => {
    const { problems } = PolisSwitch.prior(
      [{ ...stream(), title: 5 }],
      [graduate()],
    );

    expect(problems).toEqual([`${STREAM}: не читается, поле title`]);
  });

  test('не список — помеха', () => {
    expect(PolisSwitch.prior({}, undefined).problems).toEqual([
      'потоки: не список записей',
      'записи студентов: не список записей',
    ]);
  });

  test('id в записи нет или это не запись — названо место', () => {
    const { uuid: _, ...nameless } = stream();

    expect(PolisSwitch.prior([null, 5, nameless], []).problems).toEqual([
      expect.stringContaining('потоки, индекс 0: не читается'),
      expect.stringContaining('потоки, индекс 1: не читается'),
      'потоки, индекс 2: не читается, поле uuid',
    ]);
  });
});

describe('переход', () => {
  test('прошлый поток: отличия — дни polis, день завершения и кто как пришёл', async () => {
    const rows = {
      streams: [stream(), running()],
      students: [graduate(), left()],
    };
    const { halves, differences, problems } = await at_(rows, [
      ANNA_IN(),
      BORIS_IN(),
    ]).passed();

    expect(problems).toEqual([]);
    expect(counted(differences)).toEqual({
      completed_at: 1,
      gone_day: 1,
      came: 2,
    });
    expect(differences).toContainEqual({
      kind: 'gone_day',
      id: left().uuid,
      days: { school: '2026-12-06', polis: '2026-06-12' },
    });
    expect(halves.streams[0]).toMatchObject({
      uuid: STREAM,
      version: 3,
      completedAt: at('2026-07-01T00:00'),
    });
    // Что хранит polis, в половине не остаётся.
    for (const half of halves.streams) {
      expect(half).not.toHaveProperty('mentorId');
      expect(half).not.toHaveProperty('status');
    }
    // Момент ухода — школьный: по нему решает задание окон.
    expect(halves.students[1]?.stays).toEqual([
      {
        periodId: idOf(left()),
        from: at('2026-06-02T10:00'),
        goneAt: at('2026-12-06T10:00'),
      },
    ]);
  });

  test('polis дня закрытия не знает — завершён в последнюю перемену потока', async () => {
    const world = at_({ streams: [stream()], students: [] }, []);
    world.polises.set(STREAM, {
      ...polis(),
      closed: { at: at('2026-12-27T10:00') } as StreamPolis['closed'],
    });

    const { halves } = await world.passed();
    expect(halves.streams[0]?.completedAt).toBe(at('2026-07-01T10:00'));
  });

  test('школа помнит завершение и авторов — момент её, авторов хранит polis', async () => {
    const completedAt = at('2026-07-01T09:00');
    const own = stream({ completedAt, launchedBy: MENTOR });
    const { halves, differences, problems } = await at_(
      { streams: [own], students: [] },
      [],
    ).passed();

    expect(problems).toEqual([]);
    expect(counted(differences)).toEqual({ authors: 1 });
    expect(halves.streams[0]?.completedAt).toBe(completedAt);
  });

  test('день прихода примерный — допустим, точный другой — нет', async () => {
    const rows = { streams: [stream()], students: [graduate()] };
    const person = (day: object) => [
      participant(graduate(), day, {
        outcome: { at: 3, text: 'Пройден', happened: imported('2026-06-30') },
      }),
    ];

    const about = await at_(
      rows,
      person(imported('2026-06-05', true)),
    ).passed();
    expect(about.problems).toEqual([]);
    expect(about.differences).toContainEqual({
      kind: 'came_day',
      id: graduate().uuid,
      days: { school: '2026-06-02', polis: '2026-06-05' },
    });

    const exact = await at_(rows, person(imported('2026-06-05'))).passed();
    expect(exact.problems).toEqual([
      `${graduate().uuid}: день прихода: в школе 2026-06-02, в polis 2026-06-05`,
    ]);
  });

  test('исход после полуночи школы — тот же день по UTC, другой — помеха', async () => {
    const late = graduate({ completedAt: at('2026-06-30T20:00') });
    const passed = await at_({ streams: [stream()], students: [late] }, [
      ANNA_IN(),
    ]).passed();
    expect(passed.problems).toEqual([]);
    expect(counted(passed.differences)).toMatchObject({ outcome_zone: 1 });

    const other = graduate({ completedAt: at('2026-06-29T10:00') });
    const res = await at_({ streams: [stream()], students: [other] }, [
      ANNA_IN(),
    ]).passed();
    expect(res.problems).toEqual([
      `${other.uuid}: день исхода: в школе 2026-06-29, в polis 2026-06-30`,
    ]);
  });

  test('другой ментор, исход или автор исхода — помеха', async () => {
    const other = graduate({ status: 'not_advanced', outcomeBy: MENTOR });
    const world = at_({ streams: [stream()], students: [other] }, [ANNA_IN()]);
    world.polises.set(STREAM, {
      ...polis('2026-07-01'),
      leader: { personId: BORIS, name: 'Борис' },
    });

    expect((await world.passed()).problems).toEqual([
      `${STREAM}: другое поле mentorId`,
      `${other.uuid}: другое поле status`,
      `${other.uuid}: другое поле outcomeBy`,
    ]);
  });

  test('архивный поток тоже завершён; кто завершил — хранит polis', async () => {
    const row = stream({ status: 'archived', completedBy: MENTOR });
    const { halves, differences, problems } = await at_(
      { streams: [row], students: [] },
      [],
    ).passed();

    expect(problems).toEqual([]);
    expect(counted(differences)).toEqual({ completed_at: 1, authors: 1 });
    expect(halves.streams[0]).toMatchObject({
      archived: true,
      completedAt: at('2026-07-01T00:00'),
    });
  });

  test('половины на диске не те, что собраны, — помеха о каждом поле', async () => {
    const done = stream({ completedAt: at('2026-07-01T09:00') });
    const row = graduate({ firstOutcomeAt: at('2026-06-29T10:00') });
    const rows = { streams: [done, running()], students: [row] };
    const world = at_(rows, [ANNA_IN(row)]);
    const { streams, students } = structuredClone(await world.it.halves(rows));
    for (const it of streams) Object.assign(it, { completedAt: 5 });
    Object.assign(students[0] ?? {}, { firstOutcomeAt: 5 });
    Object.assign(students[0]?.stays[0] ?? {}, { from: 5 });
    await world.put(streams, students);

    expect((await world.it.compare(rows, world.files)).problems).toEqual([
      `${STREAM}: другое поле completedAt`,
      `${RUNNING}: другое поле completedAt`,
      `${row.uuid}: другое поле firstOutcomeAt`,
      `${row.uuid}: другие моменты участия`,
    ]);
  });

  test('периодов в половине другое число — помеха', async () => {
    const rows = { streams: [stream()], students: [graduate()] };
    const world = at_(rows, [ANNA_IN()]);
    const { streams, students } = structuredClone(await world.it.halves(rows));
    const [half] = students;
    const [stay] = half?.stays ?? [];
    if (stay) half?.stays.unshift({ ...stay, goneAt: stay.from });
    await world.put(streams, students);

    expect((await world.it.compare(rows, world.files)).problems).toContain(
      `${graduate().uuid}: периодов участия: в школе 1, с polis 2`,
    );
  });

  test('polis не знает потока или периода — запись не прочитана, помеха', async () => {
    const world = at_(
      { streams: [stream(), running()], students: [left()] },
      [],
    );
    world.polises.delete(RUNNING);

    expect((await world.passed()).problems).toEqual([
      `${RUNNING}: вместе с polis не читается`,
      `${left().uuid}: вместе с polis не читается`,
    ]);
  });

  test('приход и уход, что школа помнит точно, должны совпасть', async () => {
    const from = at('2026-12-28T10:00');
    const row = student('новый', ANNA, {
      streamId: STREAM,
      status: 'abandoned',
      abandonDetails: { who: 'self', cause: 'voluntary' },
      stays: [{ from, came: 'self', gone: { at: from + 1, by: 'self' } }],
    });
    const day = { day: '2026-12-28' };
    const person = participant(row, day, { gone: day }, from);

    expect(
      (await at_({ streams: [stream()], students: [row] }, [person]).passed())
        .problems,
    ).toEqual([
      `${row.uuid}: приход: в школе self, в polis accepted`,
      `${row.uuid}: уход: в школе self, в polis mentor`,
    ]);
  });

  test('день ухода, что школа помнит сама, — тот же; другой — помеха', async () => {
    const from = at('2026-12-28T10:00');
    const row = student('новый', ANNA, {
      status: 'abandoned',
      abandonDetails: { who: 'self', cause: 'voluntary' },
      stays: [{ from, came: 'self', gone: { at: from + 1, by: 'self' } }],
    });
    const known = participant(
      row,
      { day: '2026-12-28' },
      { how: 'joined', gone: { day: '2026-12-27' } },
      from,
    );
    const gone = known.periods[0]?.gone;
    if (gone) Object.assign(gone, { how: 'left' });

    expect(
      (await at_({ streams: [stream()], students: [row] }, [known]).passed())
        .problems,
    ).toEqual([
      `${row.uuid}: день ухода: в школе 2026-12-28, в polis 2026-12-27`,
    ]);
  });

  test('заявка живёт в школе целиком', async () => {
    const row = student('заявка', ANNA, { status: 'requested' });
    const res = await at_(
      { streams: [stream()], students: [row] },
      [],
    ).passed();

    expect(res.problems).toEqual([]);
    expect(res.halves.students[0]).toMatchObject({
      request: 'requested',
      stays: [],
    });
  });
});

describe('откат', () => {
  const back = async (
    rows: StreamRows,
    known: readonly StreamParticipant[],
    change: (halves: {
      streams: StreamRecordState[];
      students: StudentRecordState[];
    }) => void = () => {},
  ) => {
    const world = at_(rows, known);
    const { streams, students } = await world.it.halves(rows);
    const halves = structuredClone({
      streams: [...streams],
      students: [...students],
    });
    change(halves);
    await world.put(halves.streams, halves.students);
    return world.it.back(world.files, rows);
  };

  test('сразу после перехода — те же записи, периоды прежние', async () => {
    const own = stream({ launchedBy: MENTOR });
    const rows = { streams: [own, running()], students: [graduate(), left()] };
    const res = await back(rows, [ANNA_IN(), BORIS_IN()]);

    expect(res.problems).toEqual([]);
    expect(res.rows.streams).toEqual([
      { ...own, completedAt: at('2026-07-01T00:00') },
      running(),
    ]);
    const from = at('2026-06-02T10:00');
    expect(res.rows.students).toEqual([
      { ...graduate(), stays: [{ from, came: 'unknown' }] },
      {
        ...left(),
        stays: [
          {
            from,
            came: 'unknown',
            gone: { at: at('2026-12-06T10:00'), by: 'mentor' },
          },
        ],
      },
    ]);
  });

  test('новый период остаётся точным, момент первого исхода прежняя версия не знает', async () => {
    const from = at('2026-12-28T10:00');
    const row = student('новый', ANNA, {
      status: 'advanced',
      completedAt: at('2026-12-29T10:00'),
      firstOutcomeAt: at('2026-12-28T12:00'),
      stays: [{ from, came: 'self' }],
    });
    const person = participant(
      row,
      { day: '2026-12-28' },
      {
        how: 'joined',
        outcome: {
          at: 3,
          text: 'Пройден',
          happened: { day: '2026-12-29' },
          by: { personId: MENTOR, name: 'Ментор' },
        },
      },
      from,
    );
    const res = await back({ streams: [stream()], students: [row] }, [person]);

    expect(res.problems).toEqual([]);
    const { firstOutcomeAt: _, ...known } = row;
    expect(res.rows.students).toEqual([{ ...known, outcomeBy: MENTOR }]);
  });

  test('точный день в половине и в polis разный — помеха: собранное искажено', async () => {
    const from = at('2026-12-28T10:00');
    const row = student('новый', ANNA, { stays: [{ from, came: 'self' }] });
    const known = (day: string) => [
      participant(row, { day }, { how: 'joined' }, from),
    ];
    const rows = { streams: [stream()], students: [row] };

    expect((await back(rows, known('2026-12-28'))).problems).toEqual([]);
    expect((await back(rows, known('2026-12-27'))).problems).toEqual([
      `${row.uuid}: день прихода: в школе 2026-12-28, в polis 2026-12-27`,
    ]);
  });

  test('начатое действие — помеха: polis мог его уже сделать', async () => {
    const begun = { at: 1, calledAt: 1, by: MENTOR };
    const res = await back(
      { streams: [stream(), running()], students: [graduate()] },
      [ANNA_IN()],
      ({ streams, students }) => {
        Object.assign(streams[1] ?? {}, {
          begun: { ...begun, action: 'complete' },
        });
        Object.assign(students[0] ?? {}, {
          begun: { ...begun, action: 'drop' },
        });
      },
    );

    expect(res.problems).toEqual([
      `${RUNNING}: начато и не закончено: complete`,
      `${graduate().uuid}: начато и не закончено: drop`,
    ]);
  });

  test('polis потерял поток — помеха, а не молча пропавшая запись', async () => {
    const res = await back({ streams: [stream()], students: [graduate()] }, []);

    expect(res.problems).toEqual([
      `${graduate().uuid}: вместе с polis не читается`,
    ]);
  });

  test('id периода не по прежней формуле — помеха: прежняя сверка завела бы второй', async () => {
    const res = await back(
      { streams: [stream()], students: [graduate()] },
      [
        {
          ...ANNA_IN(),
          periods: [
            {
              periodId: testUuid('чужой'),
              came: { at: 1, how: 'added', happened: imported('2026-06-02') },
            },
          ],
        } as unknown as StreamParticipant,
      ],
      ({ students }) => {
        Object.assign(students[0]?.stays[0] ?? {}, {
          periodId: testUuid('чужой'),
        });
      },
    );

    expect(res.problems).toEqual([
      `${graduate().uuid}: id периода не по формуле прежней версии`,
    ]);
  });
});
