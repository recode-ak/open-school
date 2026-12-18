import { describe, expect, it } from 'bun:test';
import { testUuid } from 'dmg-core/testing';
import { StreamAr } from './stream/stream.ar';
import { stored as streamStored } from './stream/stream.fixture';
import { StreamMembersDqs } from './stream-members.dqs';
import { StudentAr } from './student/student.ar';
import { stored } from './student/student.fixture';
import type { StudentState } from './student/student.state';

// `facts` — вход правила `studentsSettled` (бывш. порт `StreamStudents.factsOf`,
// legacy-stream-students.test.ts); `roster` — `categorizeStudents` (stream-ds.test.ts):
// отставание считается по всем студентам, медиана — только по учащимся.

const HOUR = 3_600_000;
const AT = Date.UTC(2026, 7, 1, 12);
const STEP = '33333333-3333-4333-8333-333333333333';

const hoursAgo = (hours: number) => AT - hours * HOUR;
const withActivity = (
  uuid: string,
  status: StudentState['status'],
  lastHoursAgo?: number,
) =>
  StudentAr.restore(
    stored(status, {
      uuid,
      userId: `11111111-1111-4111-8111-11111111111${uuid.at(-1)}`,
      steps:
        lastHoursAgo === undefined
          ? []
          : [
              {
                stepId: STEP,
                status: 'completed',
                issuedAt: hoursAgo(lastHoursAgo + 1),
                completedAt: hoursAgo(lastHoursAgo),
              },
            ],
    }),
  );

const stream = StreamAr.restore(streamStored('active'));

describe('StreamMembersDqs — заявки в потоке', () => {
  const students = () => [
    withActivity(testUuid(1), 'active', 2),
    withActivity(testUuid(2), 'requested'),
    withActivity(testUuid(3), 'declined'),
    withActivity(testUuid(4), 'abandoned'),
  ];

  it('facts — все записи потока: заявка не settled (блокирует завершение), отклонённая settled; поля — вопросы записи', () => {
    const facts = new StreamMembersDqs(stream, students()).facts();
    expect(
      facts.map((f) => [
        f.studentId,
        f.status,
        f.settled,
        f.inProgress,
        f.neverStarted,
      ]),
    ).toEqual([
      [testUuid(1), 'active', false, true, false],
      [testUuid(2), 'requested', false, false, false],
      [testUuid(3), 'declined', true, false, false],
      [testUuid(4), 'abandoned', true, false, true],
    ]);
    expect(facts[0]?.userId).toBe('11111111-1111-4111-8111-111111111111');
  });

  it('memberFacts — только участники: заявки и отклонённой нет, статус и факты прежние', () => {
    const facts = new StreamMembersDqs(stream, students()).memberFacts();
    expect(
      facts.map((f) => [f.studentId, f.status, f.settled, f.inProgress]),
    ).toEqual([
      [testUuid(1), 'active', false, true],
      [testUuid(4), 'abandoned', true, false],
    ]);
  });

  it('roster — только участники: заявка и отклонённая в составе не видны', () => {
    const res = new StreamMembersDqs(stream, students()).roster(AT);
    expect(res.map((r) => r.studentId)).toEqual([testUuid(1), testUuid(4)]);
  });
});

describe('StreamMembersDqs.requests', () => {
  const at = (
    uuid: string,
    status: StudentState['status'],
    enrolledAt: number,
  ) => StudentAr.restore(stored(status, { uuid, enrolledAt }));
  const ids = (...students: StudentAr[]) =>
    new StreamMembersDqs(stream, students)
      .requests()
      .map((request) => request.student.snapshot().uuid);

  it('только ждущие заявки: отклонённые, одобренные и участники не входят', () => {
    expect(
      ids(
        at(testUuid(1), 'requested', 10),
        at(testUuid(2), 'declined', 5),
        at(testUuid(3), 'active', 1),
        at(testUuid(4), 'abandoned', 2),
        at(testUuid(5), 'advanced', 3),
      ),
    ).toEqual([testUuid(1)]);
  });

  it('давние первыми, порядок во входе не важен', () => {
    expect(
      ids(
        at(testUuid(1), 'requested', 30),
        at(testUuid(2), 'requested', 10),
        at(testUuid(3), 'requested', 20),
      ),
    ).toEqual([testUuid(2), testUuid(3), testUuid(1)]);
  });

  it('при равном enrolledAt — по uuid', () => {
    expect(
      ids(
        at(testUuid(3), 'requested', 10),
        at(testUuid(1), 'requested', 10),
        at(testUuid(2), 'requested', 10),
      ),
    ).toEqual([testUuid(1), testUuid(2), testUuid(3)]);
  });
});

describe('StreamMembersDqs.requests — просьбы ушедших вернуться', () => {
  const left = (
    uuid: string,
    returnRequest: StudentState['returnRequest'],
    enrolledAt = 1,
  ) =>
    StudentAr.restore(
      stored('abandoned', {
        uuid,
        enrolledAt,
        ...(returnRequest === undefined ? {} : { returnRequest }),
      }),
    );

  it('ждущие просьбы — среди заявок, момент — подача просьбы, признак return; давние первыми', () => {
    const requests = new StreamMembersDqs(stream, [
      StudentAr.restore(
        stored('requested', { uuid: testUuid(1), enrolledAt: 20 }),
      ),
      left(testUuid(2), { at: 30, leftAt: 5 }),
      left(testUuid(3), { at: 10, leftAt: 5 }),
    ]).requests();

    expect(
      requests.map(({ student, requestedAt, isReturn }) => [
        student.snapshot().uuid,
        requestedAt,
        isReturn,
      ]),
    ).toEqual([
      [testUuid(3), 10, true],
      [testUuid(1), 20, false],
      [testUuid(2), 30, true],
    ]);
  });

  it('ушедший без просьбы и с отклонённой просьбой — не входят', () => {
    const requests = new StreamMembersDqs(stream, [
      left(testUuid(1), undefined),
      left(testUuid(2), {
        at: 10,
        leftAt: 5,
        declined: { at: 11, reason: 'Нет' },
      }),
    ]).requests();

    expect(requests).toEqual([]);
  });
});

describe('StreamMembersDqs.roster', () => {
  const roster = (...students: StudentAr[]) =>
    new StreamMembersDqs(stream, students).roster(AT);
  const lag = (...students: StudentAr[]) =>
    roster(...students).map((r) => r.lagLevel);

  it('студент без шагов — on_track, 0 часов', () => {
    const res = roster(withActivity(testUuid(1), 'active'));
    expect(res[0]).toMatchObject({
      lagLevel: 'on_track',
      hoursSinceLastActivity: 0,
      hasActivity: false,
    });
    expect(res[0]?.lagReason).toBeUndefined();
  });

  it('lagReason: по часам — idle (без занятий), по медиане — pace, иначе нет', () => {
    const reasons = (...s: StudentAr[]) => roster(...s).map((r) => r.lagReason);
    expect(reasons(withActivity(testUuid(1), 'active', 4 * 24 + 1))).toEqual([
      'idle',
    ]);
    expect(
      reasons(
        withActivity(testUuid(1), 'active', 1),
        withActivity(testUuid(2), 'active', 50),
      ),
    ).toEqual([undefined, 'pace']);
    expect(reasons(withActivity(testUuid(1), 'active', 7 * 24 + 1))).toEqual([
      undefined,
    ]);
  });

  it('больше 7 суток — critical', () => {
    expect(lag(withActivity(testUuid(1), 'active', 7 * 24 + 1))).toEqual([
      'critical',
    ]);
  });

  it('больше 4 суток — lagging; ровно 4 суток — on_track', () => {
    expect(lag(withActivity(testUuid(1), 'active', 4 * 24 + 1))).toEqual([
      'lagging',
    ]);
    expect(lag(withActivity(testUuid(1), 'active', 4 * 24))).toEqual([
      'on_track',
    ]);
  });

  it('часы — без времени паузы: шаг 10 суток назад, пауза 9 суток кончилась сроком сутки назад — 24 ч', () => {
    const student = withActivity(testUuid(1), 'active', 10 * 24);
    const paused = StudentAr.restore({
      ...student.snapshot(),
      pauses: [
        { takenAt: hoursAgo(10 * 24), until: hoursAgo(24), extensions: 0 },
      ],
    });
    expect(roster(paused)[0]).toMatchObject({
      lagLevel: 'on_track',
      hoursSinceLastActivity: 24,
      afterPause: true,
    });
  });

  it('дни без занятий — полные сутки, как у экрана паузы и обхода: 4 сут 14 ч — 4, а не 5', () => {
    const student = withActivity(testUuid(1), 'active', 4 * 24 + 14);
    const [entry] = roster(student);
    expect(entry?.inactiveDays).toBe(4);
    expect(entry?.inactiveDays).toBe(student.inactiveDays(AT));
  });

  it('дни без занятий — без времени паузы, как часы: шаг 10 суток назад, пауза 9 суток — 1 день', () => {
    const student = withActivity(testUuid(1), 'active', 10 * 24);
    const paused = StudentAr.restore({
      ...student.snapshot(),
      pauses: [
        { takenAt: hoursAgo(10 * 24), until: hoursAgo(24), extensions: 0 },
      ],
    });
    expect(roster(paused)[0]?.inactiveDays).toBe(1);
  });

  it('паузы в нынешнем простое не было — пометки afterPause нет', () => {
    const [entry] = roster(withActivity(testUuid(1), 'active', 5 * 24));
    expect(entry).not.toHaveProperty('afterPause');
  });

  it('на паузе — вне медианы учащихся: без неё медленный сосед получает pace', () => {
    // учащиеся 1 ч и 50 ч: медиана 25.5, 50 ч — pace; на паузе (76 ч без её
    // суток) в медиане сдвинул бы её к 50 — и сосед был бы on_track
    const student = withActivity(testUuid(3), 'active', 100);
    const paused = StudentAr.restore({
      ...student.snapshot(),
      pauses: [{ takenAt: hoursAgo(24), until: hoursAgo(-48), extensions: 0 }],
    });
    const res = roster(
      withActivity(testUuid(1), 'active', 1),
      withActivity(testUuid(2), 'active', 50),
      paused,
    );
    expect(res.map((r) => [r.lagLevel, r.lagReason])[1]).toEqual([
      'lagging',
      'pace',
    ]);
  });

  it('ушедший — on_track при любой давности активности', () => {
    expect(lag(withActivity(testUuid(1), 'abandoned', 30 * 24))).toEqual([
      'on_track',
    ]);
  });

  it('медиана считается только по учащимся: ушедшие с давней активностью её не сдвигают', () => {
    // учащиеся 1 ч и 50 ч: медиана 25.5, 50 ч — lagging; с ушедшим (30 суток) в медиане было бы 50
    expect(
      lag(
        withActivity(testUuid(1), 'active', 1),
        withActivity(testUuid(2), 'active', 50),
        withActivity(testUuid(3), 'abandoned', 30 * 24),
      ),
    ).toEqual(['on_track', 'lagging', 'on_track']);
  });
});

describe('StreamMembersDqs.roster — «активен с» (возврат выбывшего, одобренная заявка)', () => {
  const withSince = (
    uuid: string,
    lastStepHoursAgo: number | undefined,
    activeSinceHoursAgo: number | undefined,
  ) =>
    StudentAr.restore(
      stored('active', {
        uuid,
        userId: `11111111-1111-4111-8111-11111111111${uuid.at(-1)}`,
        steps:
          lastStepHoursAgo === undefined
            ? []
            : [
                {
                  stepId: STEP,
                  status: 'completed',
                  issuedAt: hoursAgo(lastStepHoursAgo + 1),
                  completedAt: hoursAgo(lastStepHoursAgo),
                },
              ],
        ...(activeSinceHoursAgo === undefined
          ? {}
          : { activeSince: hoursAgo(activeSinceHoursAgo) }),
      }),
    );
  const roster = (...students: StudentAr[]) =>
    new StreamMembersDqs(stream, students).roster(AT);

  it('hasActivity — по шагам, activeSince его не даёт', () => {
    const res = roster(
      withSince(testUuid(1), 30 * 24, 2),
      withSince(testUuid(2), undefined, 2),
    );
    expect(res.map((r) => r.hasActivity)).toEqual([true, false]);
  });

  it('вернувшийся (шаг 30 суток назад): on_track, часы от activeSince, и не тянет медиану вверх — медленный сосед получает pace', () => {
    // 1 ч (от activeSince, не 30 суток от шага) и 50 ч: медиана 25.5, порог 33.15
    const res = roster(
      withSince(testUuid(1), 30 * 24, 1),
      withSince(testUuid(2), 50, undefined),
    );
    expect(res[0]).toMatchObject({
      lagLevel: 'on_track',
      hoursSinceLastActivity: 1,
    });
    expect(res[0]?.lagReason).toBeUndefined();
    expect(res.map((r) => [r.lagLevel, r.lagReason])).toEqual([
      ['on_track', undefined],
      ['lagging', 'pace'],
    ]);
  });
});

// «Кто мешает завершить» (SC-4) и «можно завершить» (SC-5): одно знание «кто
// не settled» с правилом `studentsSettled` — без итога учатся, зачислены и на
// паузе; заявки — числом; итог, уход и отклонённая заявка не мешают.
describe('StreamMembersDqs.blockers и completable — завершение потока', () => {
  const record = (
    n: number,
    status: StudentState['status'],
    extra: Partial<StudentState> = {},
  ) =>
    StudentAr.restore(
      stored(status, {
        uuid: testUuid(n),
        userId: testUuid(100 + n),
        enrolledAt: AT + n,
        ...extra,
      }),
    );
  const paused = (n: number) =>
    record(n, 'active', {
      pauses: [{ takenAt: AT - HOUR, until: AT + 24 * HOUR, extensions: 0 }],
    });
  const of = (students: readonly StudentAr[], status = 'active' as const) =>
    new StreamMembersDqs(StreamAr.restore(streamStored(status)), students);

  it('без итога — учится, зачислен и на паузе (userId, давние первыми); итог и ушедший — нет; заявка — числом; отклонённая — нигде', () => {
    const blockers = of([
      record(3, 'enrolled'),
      record(1, 'active'),
      paused(2),
      record(4, 'advanced'),
      record(5, 'not_advanced'),
      record(6, 'unfinished'),
      record(7, 'abandoned'),
      record(8, 'requested'),
      record(9, 'requested'),
      record(10, 'declined'),
    ]).blockers();

    expect(blockers).toEqual({
      withoutOutcome: [testUuid(101), testUuid(102), testUuid(103)],
      requests: 2,
    });
  });

  it('ушедший с ждущей просьбой вернуться — заявкой (числом), а не «без итога»; после отказа — нигде (К-9)', () => {
    const asking = record(1, 'abandoned', {
      returnRequest: { at: AT, leftAt: AT - HOUR },
    });
    const refused = record(2, 'abandoned', {
      returnRequest: {
        at: AT - 2 * HOUR,
        leftAt: AT - 3 * HOUR,
        declined: { at: AT - HOUR, reason: 'Нет' },
      },
    });

    expect(of([asking, refused, record(3, 'requested')]).blockers()).toEqual({
      withoutOutcome: [],
      requests: 2,
    });
    expect(of([record(4, 'advanced'), asking]).completable()).toBe(false);
    expect(of([record(4, 'advanced'), refused]).completable()).toBe(true);
    expect(
      of([asking, refused])
        .facts()
        .map((fact) => fact.settled),
    ).toEqual([false, true]);
  });

  it('порядок без итога — по зачислению, при равном — по записи: от порядка во входе не зависит', () => {
    const same = (n: number) => record(n, 'active', { enrolledAt: AT });

    expect(of([same(3), same(1), same(2)]).blockers().withoutOutcome).toEqual([
      testUuid(101),
      testUuid(102),
      testUuid(103),
    ]);
  });

  it('все с итогом или ушли — блокеров нет', () => {
    expect(
      of([record(1, 'advanced'), record(2, 'abandoned')]).blockers(),
    ).toEqual({ withoutOutcome: [], requests: 0 });
  });

  it('можно: поток идёт, все с итогом или ушли, есть хоть одна запись студента', () => {
    expect(
      of([
        record(1, 'advanced'),
        record(2, 'abandoned'),
        record(3, 'declined'),
      ]).completable(),
    ).toBe(true);
  });

  it('можно: все ушли (например, до старта)', () => {
    expect(of([record(1, 'abandoned')]).completable()).toBe(true);
  });

  it.each([
    ['кто-то учится', [record(1, 'advanced'), record(2, 'active')]],
    ['кто-то зачислен', [record(1, 'advanced'), record(2, 'enrolled')]],
    ['кто-то на паузе', [record(1, 'advanced'), paused(2)]],
    ['ждёт заявка', [record(1, 'advanced'), record(2, 'requested')]],
    ['записей нет', []],
    ['только отклонённые заявки', [record(1, 'declined')]],
  ])('нельзя: %s', (_, students) => {
    expect(of(students).completable()).toBe(false);
  });

  it.each(['enrollment', 'completed', 'archived'] as const)(
    'нельзя: поток %s — не идёт',
    (status) => {
      expect(
        new StreamMembersDqs(StreamAr.restore(streamStored(status)), [
          record(1, 'advanced'),
        ]).completable(),
      ).toBe(false);
    },
  );
});
