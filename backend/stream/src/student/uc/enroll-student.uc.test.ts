import { beforeEach, describe, expect, it } from 'bun:test';
import type { ModulePrerequisite } from '@o-scl/domain/course/contract';
import { StreamModuleDef } from '@o-scl/domain/stream/contract';
import { type Caller, ok } from 'dmg-core';
import { expectErr, expectOk } from 'dmg-core/testing';
import {
  attemptState,
  LOCK_WINDOW,
  lockedAttempt,
  MINUTE,
} from '../../enrollment-attempt/attempts-uc.fixture';
import { EnrollmentAttemptId } from '../../enrollment-attempt/enrollment-attempt-id';
import type { StreamUser } from '../../stream.module';
import { EnrollStudentUc } from './enroll-student.uc';
import {
  done,
  MENTOR_ID,
  MODULE,
  makeEnv,
  mentor,
  OTHER_STREAM,
  owner,
  PREV_MODULE,
  prevStream,
  REQ,
  STEP_1,
  STREAM,
  stranger,
  streamOf,
  studentState,
  T0,
  USER,
} from './student-uc.fixture';

// Перенос `api/student/enroll-student-uc.test.ts`. Порядок отказов: поток
// открыт (набор или идёт; завершённый и архивный — отказ) → ментор → выбывший
// из этого потока → прошедший этот поток → ждущая заявка → живая запись в этом
// потоке → попытки не исчерпаны → допуск → нет шагов; живая запись в другом
// потоке (любого модуля) не мешает; курса нет — допуск
// пропускается. Слово сверяется в `execute` последним: у тех, кому
// записываться нельзя, оно не тратится. Поток в наборе — исход `enrolled`;
// идущий поток — исход `requested` (запись-заявка без шагов, решает ментор). На потоке со словом запись пары
// пишется при любом исходе и раньше студента: параллельные попытки
// сталкиваются на версии записи. Неверное слово — исход `ok` `wrong_key`
// (отказ UC ничего не пишет), блокировка — ошибка `TOO_MANY_ATTEMPTS`
// без записи. Счёт, затухание серии и границы блокировки — в
// `enrollment-attempt.ar.test.ts`, правило — в `student.rules.test.ts`; здесь
// только то, что делает UC: исход, запись в UoW, порядок, передача данных.
// Зачисляется субъект вызова, роль STUDENT stream не выдаёт. Допуск — вердикт
// курса (D-65): `passedModuleIds` собирает `PassedModulesDqs` из `advanced`-
// записей и потоков (Т10); сценарии «пройден» — `passed-modules.dqs.test.ts`
// (TST-08). Повтор запроса с тем же `requestId` отсеивает `ModuleFromDef`
// (D-56, сохранённый `ok` не удваивает счёт) — это свойство слоя модуля, не UC.

const KEY = 'секрет';
const WRONG = 'не-то-слово';

let env: ReturnType<typeof makeEnv>;
const uc = () => new EnrollStudentUc(env.deps, StreamModuleDef);
const enroll = (
  input: { enrollmentKey?: string } = {},
  caller: Caller<StreamUser> = owner,
) => uc().handle({ streamId: STREAM, ...input }, caller, REQ);

/** Успешная запись: исход `enrolled` и id созданного студента. */
async function enrolled(
  input: { enrollmentKey?: string } = {},
  caller: Caller<StreamUser> = owner,
): Promise<string> {
  const res = expectOk(await enroll(input, caller));
  if (res.outcome !== 'enrolled') throw new Error(`исход ${res.outcome}`);
  return res.studentId;
}

/** Заявка в идущий поток: исход `requested` и id созданной записи. */
async function requested(
  input: { enrollmentKey?: string } = {},
  caller: Caller<StreamUser> = owner,
): Promise<string> {
  const res = expectOk(await enroll(input, caller));
  if (res.outcome !== 'requested') throw new Error(`исход ${res.outcome}`);
  return res.studentId;
}

/** Исход `wrong_key`: ответ без блокировки или с ней, как вернул UC. */
async function wrong(
  input: { enrollmentKey?: string } = { enrollmentKey: WRONG },
  caller: Caller<StreamUser> = owner,
) {
  const res = expectOk(await enroll(input, caller));
  if (res.outcome !== 'wrong_key') throw new Error(`исход ${res.outcome}`);
  return res;
}

/** Идущий поток (`active`), со словом `KEY`, если не отключено. */
const running = (extra: Partial<Parameters<typeof streamOf>[1]> = {}) =>
  env.seedStreams(streamOf('active', extra));

/** Поток со словом `KEY` в наборе. */
const keyed = (extra: Partial<Parameters<typeof streamOf>[1]> = {}) =>
  env.seedStreams(streamOf('enrollment', { enrollmentKey: KEY, ...extra }));

/** Агрегаты, записанные последней единицей работы, по порядку записи. */
const writtenAggregates = () =>
  (env.ctx.oplog.records.at(-1)?.writes ?? []).map((w) => w.aggregate);

beforeEach(() => {
  env = makeEnv();
  env.seedStreams(streamOf('enrollment'));
  env.seedStudents();
});

describe('EnrollStudentUc — успех', () => {
  it('создаёт студента enrolled: userId — субъект, шагов нет, currentStepId — первый шаг', async () => {
    const studentId = await enrolled();

    const saved = env.students.restoredOrThrow(studentId).snapshot();
    expect(saved).toMatchObject({
      streamId: STREAM,
      userId: USER,
      status: 'enrolled',
      currentStepId: STEP_1,
      steps: [],
      enrolledAt: env.ctx.app.clock(),
    });
  });

  it('событие enrolled { studentId, userId, streamId, moduleId } — единственное', async () => {
    const studentId = await enrolled();

    expect(env.ctx.published.map((e) => [e.name, e.payload])).toEqual([
      [
        'stream.student.enrolled',
        { studentId, userId: USER, streamId: STREAM, moduleId: MODULE },
      ],
    ]);
  });

  it('допуск спрашивают у курса по модулю потока', async () => {
    expectOk(await enroll());

    expect(env.course.received.map((c) => [c.def.name, c.input])).toEqual([
      ['getModulePrerequisite', { moduleId: MODULE, passedModuleIds: [] }],
    ]);
  });

  it('другой пользователь, чужой userId во входе игнорируется (С3)', async () => {
    const res = expectOk(
      await uc().handle(
        { streamId: STREAM, userId: crypto.randomUUID() } as never,
        owner,
        REQ,
      ),
    );
    if (res.outcome !== 'enrolled') throw new Error(`исход ${res.outcome}`);
    expect(env.students.restoredOrThrow(res.studentId).snapshot().userId).toBe(
      USER,
    );
  });
  it('живая запись в другом потоке того же модуля — исход enrolled', async () => {
    env.seedStreams(streamOf('active', { uuid: OTHER_STREAM }));
    env.seedStudents(studentState('active', { streamId: OTHER_STREAM }));

    const studentId = await enrolled();

    expect(env.students.restoredOrThrow(studentId).snapshot().status).toBe(
      'enrolled',
    );
  });
});

describe('EnrollStudentUc — отказы', () => {
  it('потока нет — STREAM_NOT_FOUND { streamId }', async () => {
    const other = '99999999-9999-4999-8999-999999999999';
    const res = await uc().handle({ streamId: other }, owner, REQ);
    const error = expectErr(res, 'STREAM_NOT_FOUND');
    expect(error.payload).toEqual({ streamId: other });
  });

  it('порядок: закрыт → ментор → выбывший → прошедший этот поток → ждущая заявка → живая запись этого потока → блокировка → допуск → нет шагов → слово; пока записываться нельзя, неверное слово не тратится', async () => {
    const LEFT = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
    const PENDING = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
    const FINISHED = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
    const LIVE = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
    const STUDYING = 'abababab-abab-4bab-8bab-abababababab';
    env.seedStreams(
      streamOf('completed', { enrollmentKey: KEY, contentSnapshot: [] }),
      streamOf('enrollment', { uuid: OTHER_STREAM }),
    );
    env.seedStudents(
      studentState('abandoned', { uuid: LEFT }),
      studentState('requested', { uuid: PENDING }),
      studentState('advanced', { uuid: FINISHED }),
      studentState('active', { uuid: LIVE, streamId: OTHER_STREAM }),
    );
    env.attempts.seed(lockedAttempt(T0));
    env.prerequisite = ok({ admitted: false, reason: 'closed' });
    const word = { enrollmentKey: WRONG };

    expectErr(await enroll(word, mentor), 'STUDENT_ENROLLMENT_CLOSED');

    running({ enrollmentKey: KEY, contentSnapshot: [] });
    expectErr(await enroll(word, mentor), 'STUDENT_MENTOR_CANNOT_ENROLL');

    expectErr(await enroll(word), 'STUDENT_LEFT_THIS_STREAM');

    env.seedStudents(studentState('declined', { uuid: LEFT }));
    expectErr(await enroll(word), 'STUDENT_FINISHED_THIS_STREAM');

    env.seedStudents(studentState('declined', { uuid: FINISHED }));
    expectErr(await enroll(word), 'STUDENT_REQUEST_PENDING');

    env.seedStudents(
      studentState('declined', { uuid: PENDING }),
      studentState('active', { uuid: STUDYING }),
    );
    expectErr(await enroll(word), 'STUDENT_STUDYING_THIS_STREAM');

    env.seedStudents(studentState('declined', { uuid: STUDYING }));
    expectErr(await enroll(word), 'STUDENT_TOO_MANY_ATTEMPTS');

    // живая запись LIVE в OTHER_STREAM всё это время не мешала
    env.attempts.seed(attemptState());
    expectErr(await enroll(word), 'STUDENT_PREREQUISITE_NOT_PASSED');

    env.prerequisite = ok({ admitted: true });
    expectErr(await enroll(word), 'STUDENT_NO_STEPS');

    expect(env.attempts.saved).toEqual([]);
    expect(env.students.saved).toEqual([]);
  });
});

// Ушедший до старта (SC-9, К-11): в наборе записывается снова той же
// записью — `reenroll`, а не новая запись; переход и его поля — в
// `student.ar.reenroll.test.ts`, правило — в `student.rules.test.ts`.
describe('EnrollStudentUc — набор: ушедший записывается снова той же записью', () => {
  const left = () =>
    studentState('abandoned', {
      abandonDetails: { who: 'self', cause: 'voluntary' },
    });

  it('исход enrolled с прежним studentId; запись снова «зачислен», enrolledAt — момент записи; новой записи нет', async () => {
    env.seedStudents(left());
    env.ctx.setNow(T0 + MINUTE);

    const studentId = await enrolled();

    expect(studentId).toBe(left().uuid);
    expect(env.students.restoredOrThrow(studentId).snapshot()).toMatchObject({
      status: 'enrolled',
      enrolledAt: T0 + MINUTE,
    });
    expect(env.rows().map((row) => row.uuid)).toEqual([left().uuid]);
  });

  it('событие enrolled прежней записи — единственное', async () => {
    env.seedStudents(left());

    await enrolled();

    expect(env.ctx.published.map((e) => [e.name, e.payload])).toEqual([
      [
        'stream.student.enrolled',
        {
          studentId: left().uuid,
          userId: USER,
          streamId: STREAM,
          moduleId: MODULE,
        },
      ],
    ]);
  });

  it('поток со словом, слово неверное — wrong_key, попытка учтена; запись «ушёл» не тронута, событий нет', async () => {
    keyed();
    env.seedStudents(left());

    const res = await wrong();

    expect(res).toEqual({ outcome: 'wrong_key', attemptsLeft: 2 });
    expect(env.attempts.saved).toHaveLength(1);
    expect(env.students.saved).toEqual([]);
    expect(env.ctx.published).toEqual([]);
  });

  it('поток со словом, слово верное — запись снова «зачислен»', async () => {
    keyed();
    env.seedStudents(left());

    const studentId = await enrolled({ enrollmentKey: KEY });

    expect(studentId).toBe(left().uuid);
    expect(env.students.restoredOrThrow(studentId).snapshot().status).toBe(
      'enrolled',
    );
  });
});

describe('EnrollStudentUc — идущий поток: заявка', () => {
  it('поток со словом, слово верное — исход requested со studentId; студент requested без шагов, enrolledAt — момент подачи', async () => {
    running({ enrollmentKey: KEY });

    const studentId = await requested({ enrollmentKey: KEY });

    expect(env.students.restoredOrThrow(studentId).snapshot()).toMatchObject({
      streamId: STREAM,
      userId: USER,
      status: 'requested',
      currentStepId: STEP_1,
      steps: [],
      enrolledAt: env.ctx.app.clock(),
    });
  });

  it('событие — только requested { studentId, userId, streamId }; enrolled не публикуется', async () => {
    running({ enrollmentKey: KEY });

    const studentId = await requested({ enrollmentKey: KEY });

    expect(env.ctx.published.map((e) => [e.name, e.payload])).toEqual([
      [
        'stream.student.requested',
        { studentId, userId: USER, streamId: STREAM },
      ],
    ]);
  });
});

// Операция читает записи человека уже в очереди `tasks`: второе нажатие видит
// запись первого и получает настоящую причину
describe('EnrollStudentUc — два нажатия сразу', () => {
  it.each([
    [
      'идущий поток — одна заявка',
      'active',
      'requested',
      'STUDENT_REQUEST_PENDING',
    ],
    [
      'набор — одно зачисление',
      'enrollment',
      'enrolled',
      'STUDENT_STUDYING_THIS_STREAM',
    ],
  ] as const)(
    '%s, вторая — отказ с причиной',
    async (_, status, outcome, code) => {
      env.seedStreams(streamOf(status));

      const [first, second] = await Promise.all([enroll(), enroll()]);

      expect(expectOk(first).outcome).toBe(outcome);
      expectErr(second, code);
      expect(new Set(env.students.saved.map(({ uuid }) => uuid)).size).toBe(1);
    },
  );

  it('записался другой человек — не мешает', async () => {
    running();

    const [first, second] = await Promise.all([enroll(), enroll({}, stranger)]);

    expect(expectOk(first).outcome).toBe('requested');
    expect(expectOk(second).outcome).toBe('requested');
  });
});

// Правила сверены при чтении; здесь поток сменился после него
describe('EnrollStudentUc — поток сменился, пока операция ждала', () => {
  /** Записано в polis; дело о заявке, открытое до отказа, снимет сверка. */
  const joined = () =>
    env.polis.written().filter((name) => !name.endsWith('AppTask'));

  /** Поток становится таким, пока операция читает начатые записи. */
  const turnInto = (...args: Parameters<typeof streamOf>) => {
    const [status, extra] = args;
    const read = env.students.findBegun;
    env.students.findBegun = async (streamId) => {
      const found = await read(streamId);
      env.seedStreams(streamOf(status, { ...extra, version: 1 }));
      return found;
    };
  };

  it.each([
    ['зачисление', 'enrollment'],
    ['заявка', 'active'],
  ] as const)(
    '%s: завершён — STUDENT_ENROLLMENT_CLOSED, ничего не записано',
    async (_, status) => {
      env.seedStreams(streamOf(status));
      turnInto('completed');

      expectErr(await enroll(), 'STUDENT_ENROLLMENT_CLOSED');
      expect(env.students.saved).toEqual([]);
      expect(joined()).toEqual([]);
    },
  );

  it.each([
    ['зачисление', 'enrollment'],
    ['заявка', 'active'],
  ] as const)(
    '%s: остался без шагов — STUDENT_NO_STEPS, ничего не записано',
    async (_, status) => {
      env.seedStreams(streamOf(status));
      turnInto(status, { contentSnapshot: [] });

      expectErr(await enroll(), 'STUDENT_NO_STEPS');
      expect(env.students.saved).toEqual([]);
      expect(joined()).toEqual([]);
    },
  );
});

describe('EnrollStudentUc — неверное слово: исход ok с записью пары', () => {
  beforeEach(() => keyed());

  it('первое неверное слово — wrong_key, осталось 2; запись пары создана по id пары; студента и событий нет', async () => {
    const res = await wrong();

    expect(res).toEqual({ outcome: 'wrong_key', attemptsLeft: 2 });
    expect('lockedUntil' in res).toBe(false);
    expect(env.attempts.saved).toHaveLength(1);
    expect(env.attempts.saved[0]).toMatchObject({
      uuid: EnrollmentAttemptId.of({ userId: USER, streamId: STREAM }),
      userId: USER,
      streamId: STREAM,
      failures: 1,
      lastFailureAt: T0,
    });
    expect(env.students.saved).toEqual([]);
    expect(env.ctx.published).toEqual([]);
  });

  it('запись пары, заведённая заранее, находится по паре: неудача дописывается в неё, а не в новую', async () => {
    env.attempts.seed(attemptState({ failures: 1, lastFailureAt: T0 }));
    env.ctx.setNow(T0 + MINUTE);

    const res = await wrong();

    expect(res).toEqual({ outcome: 'wrong_key', attemptsLeft: 1 });
    expect(env.attempts.saved).toHaveLength(1);
    expect(env.attempts.saved[0]).toMatchObject({
      uuid: attemptState().uuid,
      failures: 2,
      version: 1,
    });
  });

  it('исход третьего неверного слова несёт lockedUntil — в ответе и в записи', async () => {
    env.attempts.seed(attemptState({ failures: 2, lastFailureAt: T0 }));
    env.ctx.setNow(T0 + MINUTE);

    const res = await wrong();

    expect(res).toEqual({
      outcome: 'wrong_key',
      attemptsLeft: 0,
      lockedUntil: T0 + MINUTE + LOCK_WINDOW,
    });
    expect(env.attempts.saved.at(-1)).toMatchObject({
      failures: 3,
      lockedUntil: T0 + MINUTE + LOCK_WINDOW,
    });
  });

  it('ответ и запись пары не содержат введённого слова и слова потока', async () => {
    const res = await wrong({ enrollmentKey: 'вводимое-слово-77' });

    expect(JSON.stringify(res)).not.toContain('вводимое-слово-77');
    expect(JSON.stringify(env.attempts.saved)).not.toContain(
      'вводимое-слово-77',
    );
    expect(JSON.stringify(env.attempts.saved)).not.toContain(KEY);
  });
});

describe('EnrollStudentUc — блокировка: TOO_MANY_ATTEMPTS', () => {
  beforeEach(() => {
    keyed();
    env.attempts.seed(lockedAttempt(T0));
  });

  it('неверное и верное слово — TOO_MANY_ATTEMPTS (conflict) с lockedUntil; ничего не записано', async () => {
    for (const enrollmentKey of [WRONG, KEY]) {
      const error = expectErr(
        await enroll({ enrollmentKey }),
        'STUDENT_TOO_MANY_ATTEMPTS',
      );

      expect(error.payload).toEqual({ lockedUntil: T0 + LOCK_WINDOW });
    }

    expect(env.attempts.saved).toEqual([]);
    expect(env.students.saved).toEqual([]);
    expect(env.ctx.published).toEqual([]);
  });

  // Один `enrollmentKeyChangedAt` потока уходит и в правило `attemptsAvailable`,
  // и в `record`: блокировка и неудачи до смены слова не считаются.
  it('время смены слова потока передаётся и в правило, и в запись: блокировка прежнего слова снята, неудача — первая серии', async () => {
    keyed({ enrollmentKey: 'новое', enrollmentKeyChangedAt: T0 + MINUTE });
    env.ctx.setNow(T0 + 5 * MINUTE);

    const res = await wrong({ enrollmentKey: KEY });

    expect(res).toEqual({ outcome: 'wrong_key', attemptsLeft: 2 });
    expect(env.attempts.saved.at(-1)).toMatchObject({
      failures: 1,
      lastFailureAt: T0 + 5 * MINUTE,
    });
    expect('lockedUntil' in (env.attempts.saved.at(-1) ?? {})).toBe(false);
  });
});

describe('EnrollStudentUc — верное слово: запись пары обнуляется и пишется раньше студента', () => {
  it('после двух неудач — enrolled; серия обнулена, попытка записана один раз', async () => {
    keyed();
    env.attempts.seed(attemptState({ failures: 2, lastFailureAt: T0 }));
    env.ctx.setNow(T0 + MINUTE);

    await enrolled({ enrollmentKey: KEY });

    expect(env.attempts.saved).toHaveLength(1);
    expect(env.attempts.saved[0]).toMatchObject({
      failures: 0,
      updatedAt: T0 + MINUTE,
      version: 1,
    });
    expect('lastFailureAt' in (env.attempts.saved[0] ?? {})).toBe(false);
    expect('lockedUntil' in (env.attempts.saved[0] ?? {})).toBe(false);
    // «Начато» вместе с попыткой — и готовая запись после polis
    expect(env.students.saved).toHaveLength(2);
  });

  it('у пары без записи — запись создана и сохранена (failures 0)', async () => {
    keyed();

    await enrolled({ enrollmentKey: KEY });

    expect(env.attempts.saved).toHaveLength(1);
    expect(env.attempts.saved[0]).toMatchObject({
      uuid: EnrollmentAttemptId.of({ userId: USER, streamId: STREAM }),
      userId: USER,
      streamId: STREAM,
      failures: 0,
    });
  });

  it('поток без слова: слово во входе не нужно и не считается, записи пары нет', async () => {
    await enrolled({ enrollmentKey: WRONG });

    expect(env.attempts.saved).toEqual([]);
    expect(writtenAggregates()).toEqual(['student']);
  });
});

// Попытки одной пары идут по очереди `tasks`: пачка не проверяет больше слов,
// чем разрешено, и ни одна попытка не теряется; боевой репозиторий — `runners/assembly/tests/open-school-app.student.test.ts`.
describe('EnrollStudentUc — гонка первой пачки на паре без записи', () => {
  it('несколько неверных слов параллельно — посчитаны все, верное после блокировки не проходит', async () => {
    keyed();

    const results = await Promise.all(
      ['a1', 'a2', 'a3', KEY].map((enrollmentKey) => enroll({ enrollmentKey })),
    );

    const wrongKey = { outcome: 'wrong_key' };
    expect(results.slice(0, 3)).toMatchObject([
      { ok: true, value: { ...wrongKey, attemptsLeft: 2 } },
      { ok: true, value: { ...wrongKey, attemptsLeft: 1 } },
      { ok: true, value: { ...wrongKey, attemptsLeft: 0 } },
    ]);
    expect(results[3]?.ok).toBe(false);
    expect(env.attempts.saved).toHaveLength(3);
    expect(env.students.saved).toEqual([]);
  });
});

describe('EnrollStudentUc — разные пары независимы', () => {
  it('блокировка той же пары в другом потоке и другого человека в этом потоке не мешает: пара ищется по обоим полям', async () => {
    keyed();
    env.seedStreams(
      streamOf('enrollment', { uuid: OTHER_STREAM, enrollmentKey: KEY }),
    );
    env.attempts.seed(
      lockedAttempt(T0, { uuid: crypto.randomUUID(), streamId: OTHER_STREAM }),
      lockedAttempt(T0, { uuid: crypto.randomUUID(), userId: MENTOR_ID }),
    );

    const res = await wrong();

    expect(res).toEqual({ outcome: 'wrong_key', attemptsLeft: 2 });
    expect(env.attempts.saved).toHaveLength(1);
    expect(env.attempts.saved[0]).toMatchObject({
      userId: USER,
      streamId: STREAM,
    });
  });
});

describe('EnrollStudentUc — допуск к модулю (вердикт курса)', () => {
  const verdicts: [string, ModulePrerequisite, string][] = [
    ['closed', { admitted: false, reason: 'closed' }, 'предыдущий'],
    [
      'previous-not-passed',
      { admitted: false, reason: 'previous-not-passed', title: 'Основы' },
      'Основы',
    ],
  ];

  it.each(verdicts)(
    '%s — STUDENT_PREREQUISITE_NOT_PASSED { moduleTitle }',
    async (_, verdict, moduleTitle) => {
      env.prerequisite = ok(verdict);

      const error = expectErr(
        await enroll(),
        'STUDENT_PREREQUISITE_NOT_PASSED',
      );

      expect(error.payload).toEqual({ moduleTitle });
    },
  );
});

describe('EnrollStudentUc — passedModuleIds в вызове курса (Т10)', () => {
  const notPassed = {
    admitted: false,
    reason: 'previous-not-passed',
    title: 'Основы',
  } as const;
  const asked = () =>
    env.course.received.map((c) => c.input as { passedModuleIds: string[] });

  it('advanced в потоке предыдущего модуля — модуль в passedModuleIds, допуск есть', async () => {
    env.prerequisite = ok(notPassed);
    env.seedStreams(prevStream());
    env.seedStudents(
      studentState('advanced', {
        uuid: crypto.randomUUID(),
        streamId: OTHER_STREAM,
        steps: [done(STEP_1)],
      }),
    );

    expectOk(await enroll());

    expect(asked().map((i) => i.passedModuleIds)).toEqual([[PREV_MODULE]]);
  });
});
