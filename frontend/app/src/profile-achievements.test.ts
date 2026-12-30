import { describe, expect, test } from 'bun:test';
import { ListCoursesUcDef } from '@o-scl/domain/course/contract';
import {
  GetUserStudyUcDef,
  ListStreamsUcDef,
} from '@o-scl/domain/stream/contract';
import { streamPolisOf } from '@o-scl/domain/stream/testing';
import { CoreErrors, err, ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import { ProfileAchievements } from './profile-achievements';

// Достижения человека — единственный владелец правил: какие виды по каким
// источникам и в каком порядке (студент, ментор, автор — не порядок нахождения;
// автором делают только курсы: модули не читаются и не считаются), какие чтения и с какими входами идут,
// что при отказе источника (вида нет, а не отказ узла) и что значит `skip`
// (источники пропущенного вида не читаются), сколько участий за каждым видом
// (сводка карточки). Карточка и окна проверяют только, что берут достижения
// отсюда.

const OWNER = '00000000-0000-4000-8000-0000000c0001';

/** Участие номер `n`: запись и поток. */
const studyRow = (n: number) => ({
  studentId: `00000000-0000-4000-8000-0000000d${String(n).padStart(4, '0')}`,
  streamId: `00000000-0000-4000-8000-0000000e${String(n).padStart(4, '0')}`,
});

/** Поток для ответа `listStreams`: пакетный `ReadStub` требует полный выход UC. */
const streamOf = (uuid: string) => ({
  uuid,
  polisId: streamPolisOf(uuid),
  schoolId: '00000000-0000-4000-8000-0000000a0201',
  mentorId: OWNER,
  moduleId: '00000000-0000-4000-8000-0000000b0001',
  title: 'Поток',
  description: 'Описание потока',
  startDate: 0,
  status: 'enrollment' as const,
  contentSnapshot: [],
  requiresEnrollmentKey: false,
  idleTermDays: 30,
  canManage: false,
  canActivate: false,
  canComplete: false,
  canReinstate: false,
  canDecideRequests: false,
  canArchive: false,
  canEditDescription: false,
  canEditEnrollment: false,
  isEnrolling: true,
  acceptsEntry: true,
  createdAt: 0,
  updatedAt: 0,
  version: 1,
});

/** Курс для ответа `listCourses`. */
const courseOf = (uuid: string, title = 'Курс') => ({
  uuid,
  title,
  description: 'Описание курса',
  authorId: OWNER,
  status: 'published' as const,
  moduleIds: [],
  stages: [],
  createdAt: 0,
  updatedAt: 0,
  version: 1,
});

const NONE = { student: false, mentor: false, courses: false };

describe('ProfileAchievements — набор по источникам', () => {
  test.each([
    ['источников нет', {}, []],
    ['только студент', { student: true }, ['student']],
    ['только ментор', { mentor: true }, ['mentor']],
    ['автор по курсам', { courses: true }, ['author']],
    [
      'ментор и студент — порядок набора, а не нахождения',
      { mentor: true, student: true },
      ['student', 'mentor'],
    ],
    [
      'все три',
      { student: true, mentor: true, courses: true },
      ['student', 'mentor', 'author'],
    ],
  ] as const)('%s', (_title, sources, expected) => {
    expect(ProfileAchievements.of({ ...NONE, ...sources })).toEqual([
      ...expected,
    ]);
  });
});

const STUDY = { streams: [studyRow(1)] };

/** Все источники отвечают: студент, ментор и автор. */
const fullStub = () =>
  new ReadStub()
    .answer(GetUserStudyUcDef, ok(STUDY))
    .answer(ListStreamsUcDef, ok([streamOf('stream-1')]))
    .answer(ListCoursesUcDef, ok([courseOf('course-1', 'Курс 1')]));

const refused = err(CoreErrors.SERVER_INTERNAL.make());

const callsOf = (stub: ReadStub, uc: string) =>
  stub.calls.filter((call) => call.uc === uc).map((call) => call.input);

describe('ProfileAchievements.load — чтения', () => {
  test('входы источников по userId; getUserStudy один раз; модули не читаются (ReadStub на них упал бы); всего три чтения', async () => {
    const stub = fullStub();

    await ProfileAchievements.load(stub.read, OWNER);

    expect(callsOf(stub, 'getUserStudy')).toStrictEqual([{ userId: OWNER }]);
    expect(callsOf(stub, 'listStreams')).toStrictEqual([{ mentorId: OWNER }]);
    expect(callsOf(stub, 'listCourses')).toStrictEqual([{ authorId: OWNER }]);
    expect(callsOf(stub, 'listModules')).toEqual([]);
    expect(stub.calls).toHaveLength(3);
  });

  test('все источники есть — виды в порядке набора, сводка с числами, участия отдаются', async () => {
    const loaded = await ProfileAchievements.load(fullStub().read, OWNER);

    expect(loaded).toEqual({
      kinds: ['student', 'mentor', 'author'],
      participation: {
        student: 1,
        mentor: 1,
        author: { courses: 1 },
      },
      study: STUDY,
    });
  });

  test('сводка считает все записи источника: потоков студента, потоков ментора и курсов', async () => {
    const stub = fullStub()
      .answer(GetUserStudyUcDef, ok({ streams: [studyRow(1), studyRow(2)] }))
      .answer(
        ListStreamsUcDef,
        ok([streamOf('s-1'), streamOf('s-2'), streamOf('s-3')]),
      )
      .answer(ListCoursesUcDef, ok([courseOf('c-1'), courseOf('c-2')]));

    const loaded = await ProfileAchievements.load(stub.read, OWNER);

    expect(loaded.participation).toEqual({
      student: 2,
      mentor: 3,
      author: { courses: 2 },
    });
  });
});

describe('ProfileAchievements.load — отказ источника: вида нет, узел не отказывает', () => {
  test.each([
    [
      'учёба (getUserStudy)',
      GetUserStudyUcDef,
      fullStub(),
      {
        kinds: ['mentor', 'author'],
        participation: { mentor: 1, author: { courses: 1 } },
      },
    ],
    [
      'потоки ментора (listStreams)',
      ListStreamsUcDef,
      fullStub(),
      {
        kinds: ['student', 'author'],
        participation: { student: 1, author: { courses: 1 } },
        study: STUDY,
      },
    ],
    [
      'курсы (listCourses) — автора нет',
      ListCoursesUcDef,
      fullStub(),
      {
        kinds: ['student', 'mentor'],
        participation: { student: 1, mentor: 1 },
        study: STUDY,
      },
    ],
  ] as const)('%s', async (_title, failed, stub, expected) => {
    const loaded = await ProfileAchievements.load(
      stub.answer(failed, refused).read,
      OWNER,
    );

    expect(loaded).toEqual(expected as never);
  });

  test('курсов нет — автора нет', async () => {
    const stub = fullStub().answer(ListCoursesUcDef, ok([]));

    const loaded = await ProfileAchievements.load(stub.read, OWNER);

    expect(loaded.kinds).toEqual(['student', 'mentor']);
    expect(loaded.participation).toEqual({ student: 1, mentor: 1 });
  });
});

describe('ProfileAchievements.load — skip', () => {
  test.each([
    ['student', ['getUserStudy'], ['mentor', 'author'], false],
    ['mentor', ['listStreams'], ['student', 'author'], true],
    ['author', ['listCourses'], ['student', 'mentor'], true],
  ] as const)(
    'skip %s: его источники не читаются, вида в ответе нет',
    async (skip, notRead, kinds, hasStudy) => {
      const stub = fullStub();

      const loaded = await ProfileAchievements.load(stub.read, OWNER, skip);

      for (const uc of notRead) expect(callsOf(stub, uc)).toEqual([]);
      expect(stub.calls).toHaveLength(3 - notRead.length);
      expect(loaded.kinds).toEqual([...kinds]);
      expect(loaded.study !== undefined).toBe(hasStudy);
    },
  );
});

describe('ProfileAchievements.load — сервис молчит: неизвестно, а не «нет»', () => {
  const silent = CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' });

  test.each([
    ['учёба', [GetUserStudyUcDef], ['student'], ['mentor', 'author']],
    ['потоки ментора', [ListStreamsUcDef], ['mentor'], ['student', 'author']],
    [
      'оба чтения',
      [GetUserStudyUcDef, ListStreamsUcDef],
      ['student', 'mentor'],
      ['author'],
    ],
  ] as const)(
    '%s: вид назван неполученным, прочие — как есть',
    async (_title, silenced, unknown, kinds) => {
      const stub = fullStub();
      for (const uc of silenced) stub.answer(uc, err(silent));

      const loaded = await ProfileAchievements.load(stub.read, OWNER);

      expect(loaded.kinds).toEqual([...kinds]);
      expect(loaded.silence?.kinds).toEqual([...unknown]);
      expect(loaded.silence?.refusal.code).toBe(silent.code);
    },
  );
});
