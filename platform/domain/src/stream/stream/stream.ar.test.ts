import { describe, expect, it } from 'bun:test';
import { expectErr, expectOk } from 'dmg-core/testing';
import { STUDENT_GROUP_KEY } from '../student-group.const';
import { type CreateStream, StreamAr, StreamView } from './stream.ar';
import { StreamEvents } from './stream.events';
import {
  MENTOR,
  MODULE,
  SCHOOL,
  START,
  STEP_1,
  STEP_2,
  STREAM,
  snapshot,
  stored,
  T0,
  T1,
} from './stream.fixture';
import type { StreamState } from './stream.state';

const NEW_STEP = '99999999-9999-4999-8999-999999999990';
/** Срок удаления темы: готовый момент, его считает UC. */
const REMOVE_AT = Date.UTC(2026, 5, 8, 19);
const T2 = Date.UTC(2026, 5, 9, 19);
const HANDLE = '-1001234567890:42';

const restore = (
  status: StreamState['status'],
  extra: Partial<StreamState> = {},
) => StreamAr.restore(stored(status, extra));

const input = {
  uuid: STREAM,
  schoolId: SCHOOL,
  number: 1,
  title: 'Поток JS-1',
  description: 'Основной поток курса JavaScript',
  mentorId: MENTOR,
  moduleId: MODULE,
  startDate: START,
  contentSnapshot: snapshot,
};

describe('StreamAr.create', () => {
  it('новый поток в статусе enrollment: поля input, в том числе необязательные, createdAt = updatedAt = at, version 0', () => {
    const optional = {
      goal: 'Цель обучения',
      result: 'Результат обучения',
      rules: 'Правила прохождения',
      additional: 'Дополнительные материалы',
      targetAudience: 'Целевая аудитория',
      enrollmentKey: 'секретное-слово',
    };
    const ar = expectOk(StreamAr.create({ ...input, ...optional }, T0));
    expect(ar.snapshot()).toEqual({
      ...input,
      ...optional,
      status: 'enrollment',
      createdAt: T0,
      updatedAt: T0,
      version: 0,
    });
  });
});

describe('StreamView — память для polis наружу не отдаётся', () => {
  it('номера и тех, кто запустил и завершил, нет ни в виде, ни в его схеме', () => {
    const view = restore('completed', {
      number: 7,
      launchedBy: MENTOR,
      completedBy: MENTOR,
    }).view();
    for (const key of ['number', 'launchedBy', 'completedBy']) {
      expect(view).not.toHaveProperty(key);
      expect(Object.keys(StreamView.entries)).not.toContain(key);
    }
  });
});

// Тема, завершение и их следы ставят только переходы Ar: вход создания их не
// принимает (тип `CreateStream`). Проверка — компилятором: лишнее
// поле — ошибка, а `@ts-expect-error` без ошибки сам краснеет в `tsc`.
describe('StreamAr.create — поля темы не принимает', () => {
  it('completedAt, topic и topicRemovedAt во входе — ошибка типа', () => {
    // @ts-expect-error — момент завершения ставит переход complete
    const completed: CreateStream = { ...input, completedAt: T0 };
    // @ts-expect-error — тему привязывает только attachTopic
    const topic: CreateStream = { ...input, topic: { handle: 'h' } };
    // @ts-expect-error — удаление темы фиксирует только markTopicRemoved
    const removed: CreateStream = { ...input, topicRemovedAt: T0 };

    expect([completed, topic, removed]).toHaveLength(3);
  });
});

describe('StreamAr.isLaunchedAt', () => {
  it('поток запущен до поля launchedAt или ещё не запущен — ни один момент не момент запуска', () => {
    expect(restore('active').isLaunchedAt(T1)).toBe(false);
    expect(restore('enrollment').isLaunchedAt(undefined)).toBe(false);
  });
});

describe('StreamAr.activate', () => {
  it('enrollment → active, момент запуска launchedAt, updatedAt и version обновлены, событие launched — только streamId', () => {
    const ar = restore('enrollment');
    expectOk(ar.activate(MENTOR, T1));
    expect(ar.snapshot()).toEqual({
      ...stored('active'),
      launchedAt: T1,
      launchedBy: MENTOR,
      updatedAt: T1,
      version: 1,
    });
    expect(ar.isLaunchedAt(T1)).toBe(true);
    expect(ar.isLaunchedAt(T1 + 1)).toBe(false);
    expect(ar.view()).not.toHaveProperty('launchedAt');
    expect(ar.view()).not.toHaveProperty('launchedBy');
    expect(ar.pullEvents()).toEqual([
      StreamEvents.launched.make({ streamId: STREAM }),
    ]);
  });

  it('из active — STREAM_NOT_ENROLLING, state не меняется, события нет', () => {
    const ar = restore('active');
    expectErr(ar.activate(MENTOR, T1), 'STREAM_NOT_ENROLLING');
    expect(ar.snapshot()).toEqual(stored('active'));
    expect(ar.pullEvents()).toEqual([]);
  });

  it('повторный запуск того же потока — отказ без второго события', () => {
    const ar = restore('enrollment');
    expectOk(ar.activate(MENTOR, T1));
    expectErr(ar.activate(MENTOR, T1), 'STREAM_NOT_ENROLLING');
    expect(ar.pullEvents()).toEqual([
      StreamEvents.launched.make({ streamId: STREAM }),
    ]);
  });
});

describe('StreamAr.complete', () => {
  it('active → completed: completedAt = at, version растёт, событие completed — только streamId', () => {
    const ar = restore('active');
    expectOk(ar.complete(MENTOR, T1, REMOVE_AT));
    expect(ar.snapshot()).toEqual({
      ...stored('completed', { completedAt: T1, completedBy: MENTOR }),
      updatedAt: T1,
      version: 1,
    });
    expect(ar.pullEvents()).toEqual([
      StreamEvents.completed.make({ streamId: STREAM }),
    ]);
  });

  it('тема жива: срок удаления записывается в topic.removeAt, handle прежний', () => {
    const ar = restore('active', { topic: { handle: HANDLE } });

    expectOk(ar.complete(MENTOR, T1, REMOVE_AT));

    expect(ar.snapshot()).toEqual({
      ...stored('completed', {
        completedAt: T1,
        completedBy: MENTOR,
        topic: { handle: HANDLE, removeAt: REMOVE_AT },
      }),
      updatedAt: T1,
      version: 1,
    });
    expect(ar.pullEvents()).toEqual([
      StreamEvents.completed.make({ streamId: STREAM }),
    ]);
  });

  it('из enrollment — STREAM_NOT_ACTIVE, state и события не меняются', () => {
    const ar = restore('enrollment');
    expectErr(ar.complete(MENTOR, T1, REMOVE_AT), 'STREAM_NOT_ACTIVE');
    expect(ar.snapshot()).toEqual(stored('enrollment'));
    expect(ar.pullEvents()).toEqual([]);
  });
});

describe('StreamAr.archive', () => {
  it('completed → archived', () => {
    const ar = restore('completed');
    expectOk(ar.archive(T1));
    expect(ar.snapshot().status).toBe('archived');
  });

  it('из active — STREAM_NOT_COMPLETED', () => {
    expectErr(restore('active').archive(T1), 'STREAM_NOT_COMPLETED');
  });
});

describe('StreamAr — вопросы', () => {
  it('firstStepId: пустые уроки пропускаются, берётся первый шаг первого урока со шагами', () => {
    const [project] = snapshot;
    const ar = restore('active', {
      contentSnapshot: [
        {
          ...project!,
          lessons: [
            {
              lessonId: '55555555-5555-4555-8555-555555555555',
              lessonTitle: 'Пустой',
              stepIds: [],
            },
            ...project!.lessons,
          ],
        },
      ],
    });
    expect(ar.firstStepId()).toBe(STEP_1);
  });

  it('firstStepId: уроки без шагов — undefined', () => {
    const [project] = snapshot;
    const noSteps = restore('active', {
      contentSnapshot: [
        {
          ...project!,
          lessons: [
            {
              lessonId: '55555555-5555-4555-8555-555555555555',
              lessonTitle: 'Пустой',
              stepIds: [],
            },
          ],
        },
      ],
    });
    expect(noSteps.firstStepId()).toBeUndefined();
  });
});

// Вопросы потока, нужные студенту (решение 4): замена legacy `LegacyStreamAr`
// (`getFirstStepId`/`findNextStep`/`findStepContext`/проверка ключа).

const P1 = '11111111-1111-4111-8111-111111111111';
const P2 = '12121212-1212-4212-8212-121212121212';
const L1 = '21111111-1111-4111-8111-111111111111';
const L2 = '22222222-2222-4222-8222-222222222222';
const L3 = '23333333-3333-4333-8333-333333333333';
const S1 = '31111111-1111-4111-8111-111111111111';
const S2 = '32222222-2222-4222-8222-222222222222';
const S3 = '33333333-3333-4333-8333-333333333333';
const S4 = '34444444-4444-4444-8444-444444444444';
const S5 = '35555555-5555-4555-8555-555555555555';

// П1: У1 [S1, S2], У2 [S3]; П2: У3 [S4, S5]
const tree = [
  {
    projectId: P1,
    projectTitle: 'П1',
    lessons: [
      { lessonId: L1, lessonTitle: 'У1', stepIds: [S1, S2] },
      { lessonId: L2, lessonTitle: 'У2', stepIds: [S3] },
    ],
  },
  {
    projectId: P2,
    projectTitle: 'П2',
    lessons: [{ lessonId: L3, lessonTitle: 'У3', stepIds: [S4, S5] }],
  },
];

const streamWith = (extra: Partial<StreamState> = {}) =>
  StreamAr.restore(stored('active', { contentSnapshot: tree, ...extra }));

describe('StreamAr.stepPlace', () => {
  it('обычный шаг: следующий в уроке, не последний', () => {
    expect(streamWith().stepPlace(S1)).toEqual({
      nextStepId: S2,
      lessonId: L1,
      projectId: P1,
      lastInLesson: false,
      lastLessonInProject: false,
    });
  });

  it('последний шаг урока (не последнего в проекте): следующий — первый шаг следующего урока', () => {
    expect(streamWith().stepPlace(S2)).toEqual({
      nextStepId: S3,
      lessonId: L1,
      projectId: P1,
      lastInLesson: true,
      lastLessonInProject: false,
    });
  });

  it('последний шаг последнего урока проекта: следующий — в другом проекте', () => {
    expect(streamWith().stepPlace(S3)).toEqual({
      nextStepId: S4,
      lessonId: L2,
      projectId: P1,
      lastInLesson: true,
      lastLessonInProject: true,
    });
  });

  it('последний шаг потока — nextStepId нет', () => {
    const place = streamWith().stepPlace(S5);
    expect(place).toMatchObject({
      lessonId: L3,
      projectId: P2,
      lastInLesson: true,
      lastLessonInProject: true,
    });
    expect(place?.nextStepId).toBeUndefined();
  });

  it('шага нет в снимке — undefined (не исключение)', () => {
    expect(streamWith().stepPlace(P1)).toBeUndefined();
  });
});

describe('StreamAr.stepsAfter', () => {
  it('шаги после данного — в порядке обхода через уроки и проекты', () => {
    expect(streamWith().stepsAfter(S1)).toEqual([S2, S3, S4, S5]);
  });

  it('шага нет в снимке — пусто', () => {
    expect(streamWith().stepsAfter(P1)).toEqual([]);
  });

  it('дубликат stepId: порядок как у stepPlace — после первого вхождения, без повторов', () => {
    const stream = streamWith({
      contentSnapshot: [
        {
          projectId: P1,
          projectTitle: 'П1',
          lessons: [
            { lessonId: L1, lessonTitle: 'У1', stepIds: [S1, S2, S1] },
            { lessonId: L2, lessonTitle: 'У2', stepIds: [S3] },
          ],
        },
      ],
    });
    expect(stream.stepsAfter(S1)).toEqual([S2, S3]);
    expect(stream.stepsAfter(S2)).toEqual([S3]);
  });
});

describe('StreamAr.hasStep', () => {
  it('шаг из снимка — true', () => {
    expect(streamWith().hasStep(S4)).toBe(true);
  });

  it('шага нет в снимке — false', () => {
    expect(streamWith().hasStep(L1)).toBe(false);
  });
});

describe('StreamAr.lessonSteps', () => {
  it('шаги запрошенных уроков снимка — в порядке запроса', () => {
    expect([...streamWith().lessonSteps([L3, L1])]).toEqual([
      [L3, [S4, S5]],
      [L1, [S1, S2]],
    ]);
  });

  it('урока нет в снимке — в ответ не попадает', () => {
    expect([...streamWith().lessonSteps([S1, L2]).keys()]).toEqual([L2]);
  });

  it('урок с пустым stepIds — с пустым списком', () => {
    const stream = streamWith({
      contentSnapshot: [
        {
          projectId: P1,
          projectTitle: 'П1',
          lessons: [{ lessonId: L1, lessonTitle: 'У1', stepIds: [] }],
        },
      ],
    });
    expect([...stream.lessonSteps([L1])]).toEqual([[L1, []]]);
  });
});

describe('StreamAr.isConducted — проведён: стартовал, набор не считается', () => {
  it.each([
    { status: 'enrollment', conducted: false },
    { status: 'active', conducted: true },
    { status: 'completed', conducted: true },
    { status: 'archived', conducted: true },
  ] as const)('$status — $conducted', ({ status, conducted }) => {
    expect(restore(status).isConducted()).toBe(conducted);
  });
});

describe('StreamAr.view (D-60, С1)', () => {
  it.each([
    { title: 'ключ задан', extra: { enrollmentKey: 'секрет' }, requires: true },
    { title: 'ключа нет', extra: {}, requires: false },
  ])(
    '$title — requiresEnrollmentKey = $requires, в виде ключа нет',
    ({ extra, requires }) => {
      const view = restore('enrollment', extra).view();
      expect('enrollmentKey' in view).toBe(false);
      expect(view.requiresEnrollmentKey).toBe(requires);
    },
  );

  it('внутреннее наружу не отдаётся: момент смены слова, тема и момент её удаления; completedAt — отдаётся', () => {
    const view = restore('completed', {
      enrollmentKey: 'секрет',
      enrollmentKeyChangedAt: T0,
      completedAt: T1,
      completedBy: MENTOR,
      topic: { handle: HANDLE, removeAt: REMOVE_AT, announcedAt: REMOVE_AT },
      topicRemovedAt: T2,
    }).view();

    expect('enrollmentKeyChangedAt' in view).toBe(false);
    expect('topic' in view).toBe(false);
    expect('topicRemovedAt' in view).toBe(false);
    expect(view.completedAt).toBe(T1);
  });
});

describe('StreamAr.replaceContent (F-80)', () => {
  const next = [
    {
      ...snapshot[0],
      lessons: [
        { ...snapshot[0]?.lessons[0], stepIds: [STEP_2, STEP_1, NEW_STEP] },
      ],
    },
  ] as typeof snapshot;

  it.each(['enrollment', 'active'] as const)(
    'из %s: пишет снимок, version растёт, событие contentSynced со счётчиками',
    (status) => {
      const ar = restore(status);
      expect(expectOk(ar.replaceContent(next, T1))).toBe('replaced');
      expect(ar.snapshot()).toEqual({
        ...stored(status, { contentSnapshot: next }),
        updatedAt: T1,
        version: 1,
      });
      expect(ar.pullEvents()).toEqual([
        StreamEvents.contentSynced.make({
          streamId: STREAM,
          moduleId: MODULE,
          stepsBefore: 2,
          stepsAfter: 3,
        }),
      ]);
    },
  );

  it('идентичный снимок (по значению) — unchanged, без события и version', () => {
    const ar = restore('active');
    expect(expectOk(ar.replaceContent(structuredClone(snapshot), T1))).toBe(
      'unchanged',
    );
    expect(ar.snapshot()).toEqual(stored('active'));
    expect(ar.pullEvents()).toEqual([]);
  });

  it('счётчики шагов — уникальные stepId (дубликат — первое вхождение)', () => {
    const doubled = [
      {
        ...snapshot[0],
        lessons: [
          {
            ...snapshot[0]?.lessons[0],
            stepIds: [STEP_1, STEP_2, STEP_1, NEW_STEP],
          },
        ],
      },
    ] as typeof snapshot;
    const ar = restore('active');
    expectOk(ar.replaceContent(doubled, T1));
    expect(ar.pullEvents()).toEqual([
      StreamEvents.contentSynced.make({
        streamId: STREAM,
        moduleId: MODULE,
        stepsBefore: 2,
        stepsAfter: 3,
      }),
    ]);
  });

  it.each(['completed', 'archived'] as const)(
    'из %s — STREAM_CONTENT_NOT_SYNCABLE, state и события не меняются',
    (status) => {
      const ar = restore(status);
      expectErr(ar.replaceContent(next, T1), 'STREAM_CONTENT_NOT_SYNCABLE');
      expect(ar.snapshot()).toEqual(stored(status));
      expect(ar.pullEvents()).toEqual([]);
    },
  );
});

describe('StreamAr.edit — набор: меняется всё', () => {
  const NEW_START = Date.UTC(2099, 0, 1);

  it('название: changed, version и updatedAt растут, остальное нетронуто, событий нет', () => {
    const ar = restore('enrollment');

    expect(expectOk(ar.edit({ title: 'Поток JS-2' }, T1))).toBe('changed');

    expect(ar.snapshot()).toEqual({
      ...stored('enrollment'),
      title: 'Поток JS-2',
      updatedAt: T1,
      version: 1,
    });
    expect(ar.pullEvents()).toEqual([]);
  });

  it('все поля сразу: восемь текстов, день старта и слово', () => {
    const ar = restore('enrollment');
    const change = {
      title: 'Новое название',
      description: 'Новое описание',
      venue: 'ул. Щукина, 5',
      goal: 'Цель',
      result: 'Результат',
      rules: 'Правила',
      targetAudience: 'Аудитория',
      additional: 'Дополнительно',
      startDate: NEW_START,
      enrollmentKey: 'зимний-набор',
    };

    expect(expectOk(ar.edit(change, T1))).toBe('changed');

    expect(ar.snapshot()).toEqual({
      ...stored('enrollment'),
      ...change,
      enrollmentKeyChangedAt: T1,
      updatedAt: T1,
      version: 1,
    });
  });

  it('смена старта — событие startRescheduled, только streamId', () => {
    const ar = restore('enrollment');

    expect(expectOk(ar.edit({ startDate: NEW_START }, T1))).toBe('changed');

    expect(ar.pullEvents()).toEqual([
      StreamEvents.startRescheduled.make({ streamId: STREAM }),
    ]);
  });

  it('текст вместе с прежним стартом (форма шлёт всё) — changed, события нет', () => {
    const ar = restore('enrollment');

    expect(
      expectOk(ar.edit({ title: 'Поток JS-2', startDate: START }, T1)),
    ).toBe('changed');

    expect(ar.pullEvents()).toEqual([]);
  });

  it('те же значения — unchanged: состояние, version и updatedAt прежние', () => {
    const ar = restore('enrollment', { goal: 'Цель', enrollmentKey: 'слово' });

    const res = ar.edit(
      {
        title: 'Поток JS-1',
        description: 'Основной поток курса JavaScript',
        goal: 'Цель',
        startDate: START,
        enrollmentKey: 'слово',
      },
      T1,
    );

    expect(expectOk(res)).toBe('unchanged');
    expect(ar.snapshot()).toEqual(
      stored('enrollment', { goal: 'Цель', enrollmentKey: 'слово' }),
    );
    expect(ar.pullEvents()).toEqual([]);
  });

  it.each([
    'goal',
    'result',
    'rules',
    'targetAudience',
    'additional',
    'venue',
    'enrollmentKey',
  ] as const)(
    'null очищает необязательное поле %s: ключа в состоянии нет, остальное прежнее',
    (field) => {
      const ar = restore('enrollment', { [field]: 'было' });

      expect(expectOk(ar.edit({ [field]: null }, T1))).toBe('changed');

      expect(ar.snapshot()).toStrictEqual({
        ...stored('enrollment'),
        ...(field === 'enrollmentKey' && { enrollmentKeyChangedAt: T1 }),
        updatedAt: T1,
        version: 1,
      });
    },
  );

  it('null у поля, которого нет, — unchanged', () => {
    const ar = restore('enrollment');

    expect(expectOk(ar.edit({ goal: null, enrollmentKey: null }, T1))).toBe(
      'unchanged',
    );
    expect(ar.snapshot().version).toBe(0);
    expect(ar.enrollmentKeyChangedAt()).toBeUndefined();
  });
});

// Момент смены слова — граница для счёта неверных попыток: неудачи
// раньше него не считаются. Ставит правка поля слова — установка, замена и
// снятие; наружу через `view()` не отдаётся (см. `StreamAr.view`).
describe('StreamAr.edit — момент смены слова (enrollmentKeyChangedAt)', () => {
  it('замена слова сдвигает момент', () => {
    const ar = restore('enrollment', {
      enrollmentKey: 'старое',
      enrollmentKeyChangedAt: T0,
    });

    expectOk(ar.edit({ enrollmentKey: 'новое' }, T1));

    expect(ar.enrollmentKeyChangedAt()).toBe(T1);
  });

  it('правка других полей момент не ставит и не сдвигает', () => {
    const fresh = restore('enrollment', { enrollmentKey: 'слово' });
    const dated = restore('enrollment', {
      enrollmentKey: 'слово',
      enrollmentKeyChangedAt: T0,
    });

    expectOk(fresh.edit({ goal: 'Цель', title: 'Другое' }, T1));
    expectOk(dated.edit({ goal: 'Цель', title: 'Другое' }, T1));

    expect(fresh.enrollmentKeyChangedAt()).toBeUndefined();
    expect('enrollmentKeyChangedAt' in fresh.snapshot()).toBe(false);
    expect(dated.enrollmentKeyChangedAt()).toBe(T0);
  });
});

// Кодовое слово сверяется строго, символ в символ: правило `enrollmentKeyAccepted`
// уехало сюда (TST-08) — неверное слово больше не отказ, а исход `wrong_key`
// записи попыток (`enroll-student.uc.test.ts`).
describe('StreamAr.acceptsEnrollmentKey', () => {
  it('у потока нет слова — принято любое, в том числе без слова', () => {
    const ar = restore('enrollment');

    expect(ar.acceptsEnrollmentKey()).toBe(true);
    expect(ar.acceptsEnrollmentKey('любое')).toBe(true);
  });

  it('слово совпало — принято', () => {
    expect(
      restore('enrollment', { enrollmentKey: 'секрет' }).acceptsEnrollmentKey(
        'секрет',
      ),
    ).toBe(true);
  });

  it.each([
    ['слово не введено', undefined],
    ['другой регистр', 'Секрет'],
    ['пробел в конце', 'секрет '],
  ])('слово задано, %s — не принято', (_, entered) => {
    expect(
      restore('enrollment', { enrollmentKey: 'секрет' }).acceptsEnrollmentKey(
        entered,
      ),
    ).toBe(false);
  });
});

describe('StreamAr.edit — инвариант «статус × поле»', () => {
  const NEW_START = Date.UTC(2099, 0, 1);
  const withKey = (status: 'active' | 'completed') =>
    restore(status, { enrollmentKey: 'слово' });

  it('completed: текст — можно', () => {
    const ar = withKey('completed');

    expect(expectOk(ar.edit({ title: 'Другое' }, T1))).toBe('changed');
    expect(ar.snapshot()).toMatchObject({ title: 'Другое', version: 1 });
  });

  describe('статус active — слово правится, дата заперта', () => {
    it('смена слова — changed, слово новое', () => {
      const ar = withKey('active');

      expect(expectOk(ar.edit({ enrollmentKey: 'новое-слово' }, T1))).toBe(
        'changed',
      );
      expect(ar.snapshot()).toMatchObject({
        enrollmentKey: 'новое-слово',
        version: 1,
      });
    });

    it('дата старта — STREAM_ENROLLMENT_FIELDS_LOCKED, состояние не меняется', () => {
      const ar = withKey('active');

      expectErr(
        ar.edit({ startDate: NEW_START }, T1),
        'STREAM_ENROLLMENT_FIELDS_LOCKED',
      );

      expect(ar.snapshot()).toEqual(
        stored('active', { enrollmentKey: 'слово' }),
      );
    });

    it('те же дата и слово (форма шлёт всё) — не изменённое поле, отказа нет', () => {
      const ar = withKey('active');

      const res = ar.edit({ startDate: START, enrollmentKey: 'слово' }, T1);

      expect(expectOk(res)).toBe('unchanged');
    });

    it('текст вместе с прежними датой и словом — changed, дата и слово прежние', () => {
      const ar = withKey('active');

      const res = ar.edit(
        { title: 'Другое', startDate: START, enrollmentKey: 'слово' },
        T1,
      );

      expect(expectOk(res)).toBe('changed');
      expect(ar.snapshot()).toEqual({
        ...stored('active', { enrollmentKey: 'слово' }),
        title: 'Другое',
        updatedAt: T1,
        version: 1,
      });
    });

    it('текст вместе с новой датой — отказ целиком, текст не записан', () => {
      const ar = withKey('active');

      expectErr(
        ar.edit({ title: 'Другое', startDate: NEW_START }, T1),
        'STREAM_ENROLLMENT_FIELDS_LOCKED',
      );

      expect(ar.snapshot()).toEqual(
        stored('active', { enrollmentKey: 'слово' }),
      );
    });
  });

  it('completed: слово — STREAM_ENROLLMENT_KEY_CLOSED, состояние не меняется', () => {
    const ar = withKey('completed');

    expectErr(
      ar.edit({ enrollmentKey: 'новое-слово' }, T1),
      'STREAM_ENROLLMENT_KEY_CLOSED',
    );

    expect(ar.snapshot()).toEqual(
      stored('completed', { enrollmentKey: 'слово' }),
    );
  });

  describe('статус archived — не меняется ничего', () => {
    it('ничего не прислано — unchanged: незачем отказывать пустой правке', () => {
      const ar = restore('archived', { enrollmentKey: 'слово' });

      expect(expectOk(ar.edit({}, T1))).toBe('unchanged');
      expect(ar.snapshot()).toEqual(
        stored('archived', { enrollmentKey: 'слово' }),
      );
    });

    it.each([
      ['название', { title: 'Другое' }],
      ['дата старта', { startDate: NEW_START }],
      ['кодовое слово', { enrollmentKey: 'новое-слово' }],
    ] as const)(
      '%s — STREAM_ARCHIVED_READONLY, состояние не меняется',
      (_, change) => {
        const ar = restore('archived', { enrollmentKey: 'слово' });

        expectErr(ar.edit(change, T1), 'STREAM_ARCHIVED_READONLY');

        expect(ar.snapshot()).toEqual(
          stored('archived', { enrollmentKey: 'слово' }),
        );
      },
    );

    it('прежнее слово — тоже ARCHIVED_READONLY (решение 4)', () => {
      const ar = restore('archived', { enrollmentKey: 'слово' });

      expectErr(
        ar.edit({ enrollmentKey: 'слово' }, T1),
        'STREAM_ARCHIVED_READONLY',
      );
    });
  });
});

describe('StreamAr.enrollmentKeyView (данные выхода query слова)', () => {
  it('слово задано — отдаётся', () => {
    const ar = restore('enrollment', { enrollmentKey: 'зимний-набор' });

    expect(ar.enrollmentKeyView()).toEqual({ enrollmentKey: 'зимний-набор' });
  });

  it('слова нет — пустой ответ без ключа', () => {
    const view = restore('enrollment').enrollmentKeyView();

    expect(view).toEqual({});
    expect('enrollmentKey' in view).toBe(false);
  });
});

// Тема потока в группе студентов: Ar только хранит факт и отвечает на
// вопросы — тему создаёт и удаляет внешний порт, его зовут ER и Job.
// Время — аргумент (DOM-14); срок удаления приходит готовым моментом: день
// школы считает UC (`SchoolDay`), Ar зон не знает.

const live = (removeAt?: number): Partial<StreamState> => ({
  topic:
    removeAt === undefined ? { handle: HANDLE } : { handle: HANDLE, removeAt },
});

describe('StreamAr — вопросы о теме', () => {
  it('isTopicDue: срок наступил — пора (статус не смотрим); не записан — нет', () => {
    expect(restore('archived', live(REMOVE_AT)).isTopicDue(REMOVE_AT)).toBe(
      true,
    );
    expect(restore('archived', live(REMOVE_AT)).isTopicDue(REMOVE_AT - 1)).toBe(
      false,
    );
    expect(restore('active', live()).isTopicDue(Number.MAX_SAFE_INTEGER)).toBe(
      false,
    );
  });

  it('topicPlace: место темы в группе студентов; нет живой темы — undefined', () => {
    expect(restore('active', live()).topicPlace()).toEqual({
      community: STUDENT_GROUP_KEY,
      topic: HANDLE,
    });
    expect(
      restore('completed', { topicRemovedAt: T1 }).topicPlace(),
    ).toBeUndefined();
  });
});

describe('StreamAr.attachTopic', () => {
  it('темы нет: attached, handle записан, version и updatedAt растут, событие topicAttached — повод приветствия', () => {
    const ar = restore('enrollment');

    expect(expectOk(ar.attachTopic(HANDLE, T1))).toBe('attached');

    expect(ar.snapshot()).toEqual({
      ...stored('enrollment', live()),
      updatedAt: T1,
      version: 1,
    });
    expect(ar.pullEvents()).toMatchObject([
      { name: 'stream.stream.topicAttached', payload: { streamId: STREAM } },
    ]);
  });

  it('тема уже привязана тем же handle: unchanged, без записи', () => {
    const ar = restore('enrollment', live());

    expect(expectOk(ar.attachTopic(HANDLE, T1))).toBe('unchanged');

    expect(ar.snapshot()).toEqual(stored('enrollment', live()));
  });
});

describe('StreamAr.releaseTopic — привязка снята без удаления (чужая тема)', () => {
  it('topic стирается, topicRemovedAt не ставится, события нет', () => {
    const ar = restore('completed', live(REMOVE_AT));

    expectOk(ar.releaseTopic(T2));

    const state = ar.snapshot();
    expect('topic' in state).toBe(false);
    expect('topicRemovedAt' in state).toBe(false);
    expect(state).toMatchObject({ updatedAt: T2, version: 1 });
    expect(ar.pullEvents()).toEqual([]);
  });
});

describe('StreamAr.markTopicRemoved — тему удалил бот', () => {
  it('живая тема: removed, topic стирается, topicRemovedAt = at, событие topicRemoved', () => {
    const ar = restore('completed', {
      completedAt: T1,
      completedBy: MENTOR,
      ...live(REMOVE_AT),
    });

    expect(expectOk(ar.markTopicRemoved(T2))).toBe('removed');

    const state = ar.snapshot();
    expect('topic' in state).toBe(false);
    expect(state).toMatchObject({
      topicRemovedAt: T2,
      updatedAt: T2,
      version: 1,
    });
    expect(ar.pullEvents()).toEqual([
      StreamEvents.topicRemoved.make({ streamId: STREAM }),
    ]);
  });

  it('повтор: тема уже удалена — unchanged, topicRemovedAt прежний, события нет', () => {
    const ar = restore('completed', { topicRemovedAt: T1 });

    expect(expectOk(ar.markTopicRemoved(T2))).toBe('unchanged');

    expect(ar.snapshot()).toEqual(stored('completed', { topicRemovedAt: T1 }));
    expect(ar.pullEvents()).toEqual([]);
  });

  it('темы не было вовсе (или привязку сняли): unchanged — «удалённым» поток не становится', () => {
    const ar = restore('completed');

    expect(expectOk(ar.markTopicRemoved(T2))).toBe('unchanged');

    expect('topicRemovedAt' in ar.snapshot()).toBe(false);
    expect(ar.pullEvents()).toEqual([]);
  });
});

// Напоминание «тема скоро удалится»: за 2 суток до `removeAt` выпускникам без
// другого основания (получателей решает query). Окно — [removeAt − 2 сут,
// removeAt); раз на поток — отметка `topic.announcedAt`.
describe('StreamAr — напоминание об удалении темы', () => {
  /** Двое суток литералом: значение константы Ar проверяется границами окна. */
  const OPENS = REMOVE_AT - 2 * 24 * 60 * 60 * 1000;

  it('isTopicAnnounceDue: окно [removeAt − 2 сут, removeAt), статус не смотрим', () => {
    const ar = restore('archived', live(REMOVE_AT));

    expect(ar.isTopicAnnounceDue(OPENS - 1)).toBe(false);
    expect(ar.isTopicAnnounceDue(OPENS)).toBe(true);
    expect(ar.isTopicAnnounceDue(REMOVE_AT - 1)).toBe(true);
    expect(ar.isTopicAnnounceDue(REMOVE_AT)).toBe(false);
  });

  it('isTopicAnnounceDue: срока нет или уже напомнили — нет', () => {
    expect(restore('active', live()).isTopicAnnounceDue(OPENS)).toBe(false);
    expect(
      restore('completed', {
        topic: { handle: HANDLE, removeAt: REMOVE_AT, announcedAt: OPENS },
      }).isTopicAnnounceDue(OPENS + 1),
    ).toBe(false);
  });

  it('announceTopicRemoval в окне: announced, announcedAt = at, событие topicRemovalAnnounced', () => {
    const ar = restore('completed', live(REMOVE_AT));

    expect(expectOk(ar.announceTopicRemoval(OPENS))).toBe('announced');

    expect(ar.snapshot()).toEqual({
      ...stored('completed', {
        topic: { handle: HANDLE, removeAt: REMOVE_AT, announcedAt: OPENS },
      }),
      updatedAt: OPENS,
      version: 1,
    });
    expect(ar.pullEvents()).toEqual([
      StreamEvents.topicRemovalAnnounced.make({ streamId: STREAM }),
    ]);
  });

  it('announceTopicRemoval вне окна — unchanged без записи и события', () => {
    const early = restore('completed', live(REMOVE_AT));

    expect(expectOk(early.announceTopicRemoval(OPENS - 1))).toBe('unchanged');

    expect(early.snapshot()).toEqual(stored('completed', live(REMOVE_AT)));
    expect(early.pullEvents()).toEqual([]);
  });
});

// Д-2 (Ф5): срок без занятий — одно место умолчания (`idleTermDays()`), наружу
// всегда действующее значение; правка — пока поток в работе, «изменён» —
// относительно действующего срока, а не сырого поля.
describe('StreamAr — срок без занятий', () => {
  it('без поля — 30, с полем — своё; вид отдаёт то же', () => {
    const plain = restore('active');
    const own = restore('active', { idleTermDays: 14 });

    expect(plain.idleTermDays()).toBe(30);
    expect(plain.view().idleTermDays).toBe(30);
    expect(own.idleTermDays()).toBe(14);
    expect(own.view().idleTermDays).toBe(14);
  });

  it.each(['enrollment', 'active'] as const)(
    '%s: срок 14 — changed, поле 14, версия растёт',
    (status) => {
      const ar = restore(status);

      expect(expectOk(ar.edit({ idleTermDays: 14 }, T1))).toBe('changed');

      expect(ar.snapshot()).toEqual({
        ...stored(status),
        idleTermDays: 14,
        updatedAt: T1,
        version: 1,
      });
    },
  );

  it.each([
    ['30 у потока без поля', {}, 30],
    ['14 у потока с 14', { idleTermDays: 14 }, 14],
  ] as const)(
    '%s — unchanged, версия и updatedAt не растут',
    (_, extra, days) => {
      const ar = restore('active', extra);

      expect(expectOk(ar.edit({ idleTermDays: days }, T1))).toBe('unchanged');

      expect(ar.snapshot()).toEqual(stored('active', extra));
    },
  );

  it('завершённый — STREAM_IDLE_TERM_CLOSED, состояние не меняется', () => {
    const ar = restore('completed');

    expectErr(ar.edit({ idleTermDays: 14 }, T1), 'STREAM_IDLE_TERM_CLOSED');

    expect(ar.snapshot()).toEqual(stored('completed'));
  });

  it('завершённый, прежний срок — не изменённое поле, отказа нет', () => {
    const ar = restore('completed');

    expect(expectOk(ar.edit({ idleTermDays: 30 }, T1))).toBe('unchanged');
  });

  it('архив — STREAM_ARCHIVED_READONLY', () => {
    const ar = restore('archived');

    expectErr(ar.edit({ idleTermDays: 14 }, T1), 'STREAM_ARCHIVED_READONLY');
  });

  it('срок и описание одной правкой у завершённого — отказ, описание тоже не записано', () => {
    const ar = restore('completed');

    expectErr(
      ar.edit({ idleTermDays: 14, description: 'Другое' }, T1),
      'STREAM_IDLE_TERM_CLOSED',
    );

    expect(ar.snapshot()).toEqual(stored('completed'));
  });
});
