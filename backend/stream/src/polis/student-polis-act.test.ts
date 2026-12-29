import { beforeEach, describe, expect, it } from 'bun:test';
import { PolisErrors } from '@o-scl/domain/polis/contract';
import type { StudentState } from '@o-scl/domain/stream';
import { StreamModuleDef } from '@o-scl/domain/stream/contract';
import { CoreErrors, type DomainError, type Result } from 'dmg-core';
import { ServiceUnavailable } from 'dmg-core/app';
import { expectErr, expectOk } from 'dmg-core/testing';
import { EnrollmentAttemptId } from '../enrollment-attempt/enrollment-attempt-id';
import { SCHOOL_POLIS } from '../stream/uc/stream-uc.fixture';
import { ApproveEnrollmentRequestUc } from '../student/uc/approve-enrollment-request.uc';
import { CompleteStudentUc } from '../student/uc/complete-student.uc';
import { DropStudentUc } from '../student/uc/drop-student.uc';
import { EnrollStudentUc } from '../student/uc/enroll-student.uc';
import { ReinstateStudentUc } from '../student/uc/reinstate-student.uc';
import {
  DAY,
  MENTOR_ID,
  makeEnv,
  mentor,
  owner,
  REQ,
  STREAM,
  STUDENT,
  streamOf,
  studentState,
  T0,
  USER,
  withStep,
} from '../student/uc/student-uc.fixture';
import { DerivedPolisIds } from './derived-polis-ids';

// Порядок записи действия студента (D-OS-28): «начато» → polis → школьная
// половина; что остаётся после отказа и молчания. Смотрим через операции:
// уход — один шаг, исход — вход ментора и решающий шаг, зачисление — новая
// запись и попытка слова.

const SILENT = CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' });
/** Отказ, которого установленный polis школы ещё не знает (ядро, D-181). */
const UNKNOWN = CoreErrors.SERVICE_REFUSED.make({
  service: 'polis',
  code: 'POLIS_NEW_RULE',
});
/** «Полиса нет» с полями, которых школа не знает: код polis — внутри. */
const ABSENT = CoreErrors.SERVICE_REFUSED.make({
  service: 'polis',
  code: PolisErrors.NOT_FOUND.code,
});
const WORD = 'сова';

let env: ReturnType<typeof makeEnv>;
const own = { streamId: STREAM, studentId: STUDENT };
const drop = () =>
  new DropStudentUc(env.deps, StreamModuleDef).handle(own, owner, REQ);
const complete = () =>
  new CompleteStudentUc(env.deps, StreamModuleDef).handle(
    { ...own, outcome: 'advanced' },
    mentor,
    REQ,
  );
const enroll = () =>
  new EnrollStudentUc(env.deps, StreamModuleDef).handle(
    { streamId: STREAM, enrollmentKey: WORD },
    owner,
    REQ,
  );
const stored = () => env.students.restoredOrThrow(STUDENT).snapshot();

beforeEach(() => {
  env = makeEnv();
  env.polis.organizers = [MENTOR_ID];
  env.seedStreams(streamOf('active'));
  env.seedStudents(withStep());
});

describe('действие студента и polis', () => {
  it('к вызову polis «начато» уже записано, после — снято', async () => {
    let begun: unknown;
    env.polis.on('leaveParticipation', () => {
      begun = { ...stored().begun, status: stored().status };
    });

    expectOk(await drop());

    expect(begun).toMatchObject({ action: 'drop', at: T0, status: 'active' });
    expect(stored()).toMatchObject({ status: 'abandoned' });
    expect(stored().begun).toBeUndefined();
  });

  it('время вызова — прямо перед шагами: сколько отвечал сам полис, не в счёт', async () => {
    env.polis.on('getPolis', () => env.ctx.setNow(T0 + 5_000));
    env.polis.refuse('leaveParticipation', SILENT);

    expectErr(await drop(), 'STUDENT_POLIS_SILENT');
    expect(stored().begun).toMatchObject({ at: T0, calledAt: T0 + 5_000 });
  });

  it('polis лежит до нажатия — «недоступно», ничего не начато', async () => {
    env.polis.refuse('getPolis', SILENT);

    expectErr(await drop(), 'SERVICE_UNAVAILABLE');
    expect(env.students.saved).toEqual([]);
    expect(env.polis.written()).toEqual([]);
  });

  it.each([
    ['отказ знаком', PolisErrors.NOT_FOUND.make({ polisId: STREAM })],
    ['у отказа другие поля', ABSENT],
  ])(
    'потока в polis ещё нет (%s) — «недоступно», ничего не начато',
    async (_, error) => {
      env.polis.refuse('getPolis', error);

      expectErr(await drop(), 'SERVICE_UNAVAILABLE');
      expect(env.students.saved).toEqual([]);
      expect(env.ctx.logs).toMatchObject([
        { message: 'Полиса нет в polis: действие отложено' },
      ]);
    },
  );

  it.each([
    ['замолчал', SILENT],
    ['отказал незнакомо: решит разбор', UNKNOWN],
  ])(
    'polis %s — «начато» ждёт разбора, запись видна прежней, события нет',
    async (_, error) => {
      env.polis.refuse('leaveParticipation', error);

      expectErr(await drop(), 'STUDENT_POLIS_SILENT');
      expect(stored()).toMatchObject({
        status: 'active',
        begun: { action: 'drop', at: T0, calledAt: T0 },
      });
      expect(env.ctx.published).toEqual([]);
    },
  );

  it('незнакомый отказ до нажатия — «недоступно», в журнале код polis', async () => {
    env.polis.refuse('getPolis', UNKNOWN);

    expectErr(await drop(), 'SERVICE_UNAVAILABLE');
    expect(env.students.saved).toEqual([]);
    expect(env.ctx.logs).toMatchObject([
      { level: 'warn', message: 'polis не отдал полис: POLIS_NEW_RULE' },
    ]);
  });

  it.each(['enterPolis', 'setOutcome'])(
    'отказ на шаге %s — причина человеку, «начато» снято',
    async (step) => {
      env.polis.organizers = [];
      env.polis.refuse(step, PolisErrors.CLOSED.make());

      expectErr(await complete(), 'POLIS_CLOSED');
      expect(stored()).toMatchObject({ status: 'active' });
      expect(stored().begun).toBeUndefined();
      expect(env.ctx.published).toEqual([]);
    },
  );

  it.each([
    [PolisErrors.CLOSED, 'Поток уже закрыт'],
    [
      PolisErrors.ALREADY_MEMBER,
      'Студентом не записать: этот человек ведёт поток',
    ],
  ])(
    'отказ словами polis человек читает словами школы — %#',
    async (error, label) => {
      env.polis.refuse('leaveParticipation', error.make());

      expect(await drop()).toMatchObject({
        ok: false,
        error: { code: error.code, label },
      });
    },
  );

  it('отказ в праве: причина polis — в журнале, человеку и агенту — слова школы', async () => {
    const error = CoreErrors.ACCESS_DENIED.make({
      rule: 'canLeave',
      denyMessage: 'Это может только организатор этого полиса.',
    });
    env.polis.refuse('leaveParticipation', error);

    const told = expectErr(await drop(), 'ACCESS_DENIED');

    expect(JSON.stringify(told)).not.toMatch(/полис/i);
    expect(told.payload).toMatchObject({
      denyMessage: 'Недостаточно прав для этого действия в потоке',
    });
    expect(env.ctx.logs).toContainEqual(
      expect.objectContaining({
        level: 'warn',
        message: 'polis отказал действию: leaveParticipation — ACCESS_DENIED',
        meta: expect.objectContaining({ error }),
      }),
    );
  });

  it('отказ, которого школа не ждёт, — сбой: в журнал, «начато» снято', async () => {
    const error = { code: 'POLIS_OWNER_APP_OTHER', kind: 'conflict' };
    env.polis.refuse('leaveParticipation', error as DomainError);

    expectErr(await drop(), 'SERVER_INTERNAL');
    expect(stored().begun).toBeUndefined();
    expect(env.ctx.logs).toContainEqual(
      expect.objectContaining({ meta: expect.objectContaining({ error }) }),
    );
  });

  describe('пока polis отвечал, запись сохранил разбор', () => {
    const CLOSED = PolisErrors.CLOSED.make();
    const left = (at: number): Partial<StudentState> => ({
      status: 'abandoned',
      abandonDetails: { who: 'self', cause: 'voluntary' },
      stays: [{ from: T0, came: 'self', gone: { at, by: 'self' } }],
    });
    /** Что лежит в базе к ответу polis. */
    const meanwhile = (state: () => Partial<StudentState>) =>
      env.polis.on('leaveParticipation', () => {
        env.seedStudents(
          withStep({ version: stored().version + 1, ...state() }),
        );
      });

    it.each([
      ['принял', undefined],
      ['отказал', CLOSED],
      ['замолчал', SILENT],
    ])(
      'довёл то же действие, а нажавшему polis %s — успех, второй записи и события нет',
      async (_, error) => {
        if (error) env.polis.refuse('leaveParticipation', error);
        meanwhile(() => left(T0));

        expectOk(await drop());
        // «Начато» — вторая версия, разбор — третья, операция ничего не пишет
        expect(stored()).toMatchObject({ ...left(T0), version: 3 });
        expect(env.ctx.published).toEqual([]);
      },
    );

    it.each([
      ['ещё пробует', undefined],
      ['ещё пробует, а polis отказал', CLOSED],
    ])('%s — «ответ задерживается», «начато» цело', async (_, error) => {
      if (error) env.polis.refuse('leaveParticipation', error);
      const begun = { action: 'drop', at: T0, calledAt: T0 } as const;
      meanwhile(() => ({ begun }));
      const read = env.students.findById;
      env.students.findById = async (uuid) => {
        // Читать запись — снова ждать polis, а ответ уже ясен
        if (stored().version > 2) throw new Error('polis спрошен');
        return read(uuid);
      };

      expectErr(await drop(), 'STUDENT_POLIS_SILENT');
      expect(stored().begun).toEqual(begun);
    });

    it('polis действие уже записал, а «начато» ещё стоит — не успех', async () => {
      const begun = { action: 'drop', at: T0, calledAt: T0 } as const;
      meanwhile(() => ({ ...left(T0), begun }));

      expectErr(await drop(), 'STUDENT_POLIS_SILENT');
      expect(stored().begun).toEqual(begun);
    });

    it.each([
      ['снял его', {}],
      ['снял, и человек ушёл уже другим нажатием', left(T0 + 1)],
    ])('%s — не успех', async (_, state) => {
      meanwhile(() => state);

      expectErr(await drop(), 'STUDENT_POLIS_SILENT');
    });

    it('чем кончилось, не прочитать: polis молчит — «ответ задерживается»', async () => {
      env.polis.on('leaveParticipation', () => {
        env.seedStudents(withStep({ version: stored().version + 1 }));
        env.students.findById = async () => {
          throw new ServiceUnavailable('polis');
        };
      });

      expectErr(await drop(), 'STUDENT_POLIS_SILENT');
    });

    it.each([
      ['принял', undefined],
      ['отказал', CLOSED],
    ])(
      'успел перед самой фиксацией, а polis %s — «ответ задерживается»',
      async (_, error) => {
        if (error) env.polis.refuse('leaveParticipation', error);
        const marks = env.students.marks;
        env.polis.on('leaveParticipation', () => {
          env.students.marks = async () => {
            const seen = await marks();
            const { version, ...row } = stored();
            env.seedStudents({ ...row, version: version + 1 });
            return seen;
          };
        });

        expectErr(await drop(), 'STUDENT_POLIS_SILENT');
        expect(stored().begun).toBeDefined();
      },
    );
  });

  it('тот же исход уже стоит — polis не пишем', async () => {
    env.seedStudents(withStep({ status: 'advanced', completedAt: T0 }));

    expectOk(await complete());
    expect(env.polis.written()).toEqual([]);
  });
});

describe('зачисление и polis', () => {
  beforeEach(() => {
    env = makeEnv();
    env.seedStreams(streamOf('enrollment', { enrollmentKey: WORD }));
  });

  it('polis замолчал — записи не видно, она ждёт разбора', async () => {
    env.polis.refuse('joinPolis', SILENT);

    expectErr(await enroll(), 'STUDENT_POLIS_SILENT');
    expect(await env.students.findByStream(STREAM)).toEqual([]);
    expect(await env.students.findBegun(STREAM)).toHaveLength(1);
  });

  it('polis отказал — записи нет, попытка слова потрачена', async () => {
    env.polis.refuse('joinPolis', PolisErrors.ENROLLMENT_CLOSED.make());

    expectErr(await enroll(), 'POLIS_ENROLLMENT_CLOSED');
    expect(await env.students.findBegun(STREAM)).toEqual([]);
    expect(env.students.saved.at(-1)?.begun?.refused).toBe(true);
    expect(env.attempts.saved).toHaveLength(1);
  });

  it('polis лежит до нажатия — попытка слова не потрачена', async () => {
    env.polis.refuse('getPolis', SILENT);

    expectErr(await enroll(), 'SERVICE_UNAVAILABLE');
    expect(env.attempts.saved).toEqual([]);
    expect(env.students.saved).toEqual([]);
  });

  it('попытка слова не записалась — «начато» нет: она пишется первой', async () => {
    env.attempts.failOn(
      EnrollmentAttemptId.of({ userId: USER, streamId: STREAM }),
    );

    expectErr(await enroll(), 'SERVER_INTERNAL');
    expect(env.students.saved).toEqual([]);
    expect(env.polis.written()).toEqual([]);
  });
});

describe('период нового прихода', () => {
  const at = T0 + DAY;
  const uc = <T>(
    Uc: new (deps: typeof env.deps, def: typeof StreamModuleDef) => T,
  ) => new Uc(env.deps, StreamModuleDef);
  const left = { abandonDetails: { who: 'self', cause: 'voluntary' } } as const;

  it.each([
    ['записался', 'enrollment', [], () => enroll()],
    [
      'записался снова',
      'enrollment',
      [studentState('abandoned', left)],
      () => enroll(),
    ],
    [
      'принят по заявке',
      'active',
      [studentState('requested')],
      () => uc(ApproveEnrollmentRequestUc).handle(own, mentor, REQ),
    ],
    [
      'возвращён',
      'active',
      [studentState('abandoned', left)],
      () => uc(ReinstateStudentUc).handle(own, mentor, REQ),
    ],
  ] as const)(
    '%s — id периода выводится из записи и дня прихода: сверка узнает его и не заведёт второй',
    async (_, status, rows, act) => {
      env = makeEnv(at);
      env.seedStreams(streamOf(status, { enrollmentKey: WORD }));
      env.seedStudents(...rows);

      const done: Result<unknown, DomainError> = await act();
      expectOk(done);

      const [saved] = await env.students.findByStream(STREAM);
      const came = saved?.stays().at(-1);
      if (!saved || !came) throw new Error('прихода нет');
      const ids = new DerivedPolisIds(SCHOOL_POLIS, STREAM);
      expect(came.from).toBe(at);
      expect(came.periodId).toBe(ids.periodId(saved.uuid, came));
    },
  );
});
