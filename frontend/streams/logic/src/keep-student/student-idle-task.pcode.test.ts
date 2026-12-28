import { describe, expect, test } from 'bun:test';
import {
  GetStreamUcDef,
  GetStudentIdleUcDef,
  STREAM_TASK_KINDS,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { NO_PAUSE } from '@o-scl/domain/stream/testing';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { ServiceSilent } from '@o-scl/fe-app';
import {
  movedTo,
  TaskCaseHost,
  userOf,
  usersFound,
} from '@o-scl/fe-app/testing';
import {
  LearningUiModuleDef,
  MentoringUiModuleDef,
  MyTasksScreenDef,
  PeerReviewUiModuleDef,
} from '@o-scl/ui';
import { CoreErrors, type DomainError, ok } from 'dmg-core';
import type { DataOf } from 'dmg-ui';
import { ReadStub } from 'dmg-ui/testing';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import { streamsCodes } from '../streams-codes';
import { COMMUNITY_URL } from '../streams-test-set.test-kit';
import {
  MENTOR,
  refuse,
  streamId,
  streamOf,
  subjectContext,
} from '../streams-world.test-kit';
import { StudentIdleTaskPlugCode } from './student-idle-task.pcode';

// Задача ментора «не занимается» в «Моих задачах» (вклад потоков в место «вид
// задачи»): показ — простой записи одним чтением с политикой (`getStudentIdle`
// — сам студент или ментор потока), название потока (`getStream`) и имя
// студента (`getUsersByIds`); «о ком» — студент, «с какого момента» —
// отметка обхода ментору. Задачи нет — простой не ждёт ментора (`idle: false`),
// чтение не этому исполнителю или записи нет, `refs` не по схеме; прочий
// отказ — дефект. Даты строк — только на экране, по зоне человека (мир —
// `Asia/Oral`): отметка студента, решение «Напомнить позже» и прогноз цепочки
// срока (`lapse` — предупреждение студенту и запись «перестал учиться»).
// Совет о паузе — по `pause` чтения: паузу взять можно — подсказать её
// студенту; не осталось — сказать это со сроком потока; иначе строки нет.
// «⏰ Напомнить позже» — переход на экран срока, UC не вызван; дату записи он
// не сдвигает — это говорит «что будет» варианта.
// Хозяин места — подставной (`TaskCaseHost`); тексты карточки и строку
// «Новой задачи» держит снимок карточек бота — здесь показ без текстов:
// данные — даты по зоне человека и признаки веток, строки выбирает Def.

const STREAM = streamId(1);
const RECORD = '00000000-0000-4000-8000-0000000e0701';
const STUDENT = '00000000-0000-4000-8000-0000000a0701';
const NAME = 'Андрей Студентов';
const TITLE = 'Поток 1';
/** Отметки и решения — днём по Уральску (UTC+5). */
const STUDENT_NOTICED = Date.UTC(2026, 11, 10, 5);
const MENTOR_NOTICED = Date.UTC(2026, 11, 12, 5);
const KEPT_AT = Date.UTC(2026, 11, 13, 5);
const KEPT_UNTIL = Date.UTC(2026, 11, 19, 19);
const REMINDED = Date.UTC(2026, 11, 19, 19);
const REFS = { studentId: RECORD, userId: STUDENT, streamId: STREAM } as const;
/** Прогноз цепочки срока: обход 19:00 UTC — полночь по Уральску. */
const WARN_AT = Date.UTC(2027, 0, 4, 19);
const RECORD_AT = Date.UTC(2027, 0, 8, 19);

const trace = requestTrace('r-act');

/** Ответ `getStudentIdle`: 7-й день, ментору сообщено, решения нет. */
const idleOf = (extra: Record<string, unknown> = {}) => ({
  studentId: RECORD,
  userId: STUDENT,
  streamId: STREAM,
  days: 7,
  stalled: true,
  idle: true,
  studentNoticedAt: STUDENT_NOTICED,
  mentorNoticedAt: MENTOR_NOTICED,
  progress: { completed: 3, total: 12 },
  pause: NO_PAUSE,
  ...extra,
});

/** Мир задачи: простой записи, поток идёт, профиль студента есть. */
const kitOf = (refs: Readonly<Record<string, string>> = REFS) => {
  const kit = new RuntimeKit(
    TaskCaseHost.codes(
      { kind: STREAM_TASK_KINDS.studentIdle, refs },
      streamsCodes({
        communityUrl: COMMUNITY_URL,
        schoolTimeZone: 'Asia/Oral',
      }),
      [PeerReviewUiModuleDef, LearningUiModuleDef, MentoringUiModuleDef],
    ),
  );
  kit.ucs.answer(GetStudentIdleUcDef, () => ok(idleOf()));
  kit.ucs.answer(GetStreamUcDef, () =>
    ok(streamOf(1, { status: 'active', title: TITLE })),
  );
  kit.ucs.answer(GetUsersByIdsUcDef, () =>
    usersFound(
      userOf({
        uuid: STUDENT,
        name: NAME,
        createdAt: STUDENT_NOTICED,
      }),
    ),
  );
  return kit;
};

const open = (kit: RuntimeKit) =>
  kit.runtime.open(
    MyTasksScreenDef.at({}),
    RuntimeKit.options(subjectContext(MENTOR)),
  );

type Opened = Awaited<ReturnType<typeof open>>;

/** Заполненные тексты карточки задачи. */
const textsOf = (screen: Opened) => {
  const card = (screen.view().data as DataOf<typeof MyTasksScreenDef>).card;
  return card?.kind === 'case' ? card.case.texts : undefined;
};

const caseOf = (screen: Opened) => TaskCaseHost.caseOf(screen.view());

const faultsOf = (kit: RuntimeKit) =>
  kit.faults.map(({ error }) => (error as Error).message);

const callsOf = (kit: RuntimeKit, uc: string) =>
  kit.ucs.calls.filter((call) => call.uc === uc).map((call) => call.input);

describe('задача «не занимается» в «Моих задачах» — показ', () => {
  test('З-1. ментору сообщено впервые: имя, поток, дни и прогресс, совет о паузе, задача студента «Учёба стоит» с датой отметки по зоне, «Новая задача» — первое, вариант «Напомнить позже»; о ком — студент, с какого момента — отметка ментору', async () => {
    const kit = kitOf();

    const screen = await open(kit);

    expect(caseOf(screen)).toEqual({
      plug: 'studentIdleTask',
      key: STREAM_TASK_KINDS.studentIdle,
      variants: [{ action: 'studentIdleTask.keep' }],
      given: { refs: REFS },
      take: { who: STUDENT, since: MENTOR_NOTICED },
      data: {
        streamId: STREAM,
        studentId: RECORD,
        name: NAME,
        streamTitle: TITLE,
        days: 7,
        completed: 3,
        total: 12,
        pauseAdvice: 'take',
        pausesLine: '',
        studentCase: { kind: 'stalled', since: '10 дек.' },
        noticeKind: 'first',
      },
    });
    expect(callsOf(kit, 'getStudentIdle')).toEqual([
      { streamId: STREAM, studentId: RECORD },
    ]);
    expect(callsOf(kit, 'getStream')).toEqual([{ streamId: STREAM }]);
    expect(callsOf(kit, 'getUsersByIds')).toEqual([{ userIds: [STUDENT] }]);
  });

  test('З-2. срок «Напомнить позже» вышел, обход сообщил снова: день решения «⏰» по зоне, «Новая задача» — напоминание', async () => {
    const kit = kitOf();
    kit.ucs.answer(GetStudentIdleUcDef, () =>
      ok(
        idleOf({
          days: 14,
          mentorNoticedAt: REMINDED,
          keep: { at: KEPT_AT, until: KEPT_UNTIL },
        }),
      ),
    );

    const screen = await open(kit);

    expect(caseOf(screen)).toMatchObject({
      data: {
        days: 14,
        keepOn: '13 дек.',
        noticeKind: 'reminder',
      },
      take: { who: STUDENT, since: REMINDED },
    });
  });

  test.each([
    {
      when: 'предупреждения ещё не было',
      warned: false,
    },
    {
      when: 'предупреждение было',
      warned: true,
    },
  ])(
    'Ф5 З-1. $when — «📅»: признак и даты по зоне человека',
    async ({ warned }) => {
      const kit = kitOf();
      kit.ucs.answer(GetStudentIdleUcDef, () =>
        ok(
          idleOf({
            keep: { at: KEPT_AT },
            lapse: {
              warnAt: WARN_AT,
              warned,
              mentorAt: WARN_AT + 2 * 86_400_000,
              recordAt: RECORD_AT,
            },
          }),
        ),
      );

      const screen = await open(kit);

      expect(caseOf(screen)?.data).toMatchObject({
        lapse: { warned, warnOn: '5 янв.', recordOn: '9 янв.' },
      });
    },
  );

  test('Ф5 З-1. хозяин места — уведомление: строки «📅» нет', async () => {
    const stub = new ReadStub()
      .answer(
        GetStudentIdleUcDef,
        ok(
          idleOf({
            lapse: {
              warnAt: WARN_AT,
              warned: false,
              mentorAt: WARN_AT + 2 * 86_400_000,
              recordAt: RECORD_AT,
            },
          }),
        ),
      )
      .answer(
        GetStreamUcDef,
        ok(streamOf(1, { status: 'active', title: TITLE })),
      )
      .answer(GetUsersByIdsUcDef, usersFound());

    const loaded = await new StudentIdleTaskPlugCode().load({
      host: 'notification',
      given: { refs: REFS },
      read: stub.read,
    });

    expect(loaded?.data.lapse).toBeUndefined();
  });

  test('З-3. отметки студента нет — строки «📨» нет', async () => {
    const kit = kitOf();
    kit.ucs.answer(GetStudentIdleUcDef, () =>
      ok(idleOf({ studentNoticedAt: undefined })),
    );

    const screen = await open(kit);

    expect(caseOf(screen)?.data).not.toHaveProperty('studentCase');
  });

  test.each([
    { when: 'профиля нет', answer: usersFound() },
    {
      when: 'отказ чтения профилей',
      answer: refuse(CoreErrors.SERVER_INTERNAL.make()),
    },
  ])('З-3. $when — имя «Студент», показ есть', async ({ answer }) => {
    const kit = kitOf();
    kit.ucs.answer(GetUsersByIdsUcDef, answer);

    const screen = await open(kit);

    expect(caseOf(screen)?.data).toMatchObject({
      name: 'Студент',
    });
    expect(faultsOf(kit)).toEqual([]);
  });

  test('З-4. простой не ждёт ментора (idle: false) — задачи нет: карточки нет, экран открыт', async () => {
    const kit = kitOf();
    kit.ucs.answer(GetStudentIdleUcDef, () => ok(idleOf({ idle: false })));

    const screen = await open(kit);

    expect(screen.view().status).toBe('ready');
    expect(caseOf(screen)).toBeUndefined();
  });

  test.each<{ error: DomainError }>([
    {
      error: CoreErrors.ACCESS_DENIED.make({
        rule: 'canSeeIdle',
        denyMessage: 'Простой видят студент и ментор потока',
      }),
    },
    { error: CoreErrors.UNAUTHORIZED.make({ callerKind: 'guest' }) },
    { error: StudentErrors.NOT_FOUND.make() },
  ])(
    'З-4. отказ чтения простоя $error.code — задачи нет: карточки нет, экран открыт',
    async ({ error }) => {
      const kit = kitOf();
      kit.ucs.answer(GetStudentIdleUcDef, refuse(error));

      const screen = await open(kit);

      expect(screen.view().status).toBe('ready');
      expect(caseOf(screen)).toBeUndefined();
      expect(faultsOf(kit)).toEqual([]);
    },
  );

  test('З-4. refs не по схеме вида — задачи нет, ничего не читают', async () => {
    const kit = kitOf({ studentId: 'не-uuid' });

    const screen = await open(kit);

    expect(caseOf(screen)).toBeUndefined();
    expect(kit.ucs.calls).toEqual([]);
  });

  test.each([
    {
      when: 'прочий отказ чтения простоя',
      uc: GetStudentIdleUcDef,
      fault: 'studentIdleTask: отказ чтения простоя SERVER_INTERNAL',
    },
    {
      when: 'отказ чтения потока',
      uc: GetStreamUcDef,
      fault: 'studentIdleTask: отказ чтения потока SERVER_INTERNAL',
    },
  ])(
    'З-5. $when — дефект: экран задач отказывает целиком',
    async ({ uc, fault }) => {
      const kit = kitOf();
      kit.ucs.answer(uc, refuse(CoreErrors.SERVER_INTERNAL.make()));

      const screen = await open(kit);

      expect(screen.view().status).toBe('refused');
      expect(faultsOf(kit)).toEqual([fault]);
    },
  );

  test.each([GetStudentIdleUcDef, GetStreamUcDef])(
    'polis молчит, читая $name, — ServiceSilent с его отказом',
    async (uc) => {
      const kit = kitOf();
      const silent = CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' });
      kit.ucs.answer(uc, refuse(silent));

      await open(kit);

      const [fault] = kit.faults.map(({ error }) => error);
      expect(fault).toBeInstanceOf(ServiceSilent);
      expect(fault).toMatchObject({ refusal: { code: silent.code } });
    },
  );

  test('З-7. хозяин места — уведомление: строк с датами нет, строка «Новой задачи» есть', async () => {
    const stub = new ReadStub()
      .answer(
        GetStudentIdleUcDef,
        ok(idleOf({ keep: { at: KEPT_AT, until: KEPT_UNTIL } })),
      )
      .answer(
        GetStreamUcDef,
        ok(streamOf(1, { status: 'active', title: TITLE })),
      )
      .answer(GetUsersByIdsUcDef, usersFound());

    const loaded = await new StudentIdleTaskPlugCode().load({
      host: 'notification',
      given: { refs: REFS },
      read: stub.read,
    });

    expect(loaded?.data).not.toHaveProperty('studentCase');
    expect(loaded?.data).not.toHaveProperty('keepOn');
    expect(loaded?.data.noticeKind).toBe('reminder');
  });
});

/** Пауза по 23 дек. кончилась сроком в этом простое: паузы в потоке — одна, 7 дн. */
const AFTER_PAUSE = {
  pauseInIdleLastDay: '2026-12-23',
  pause: { ...NO_PAUSE, count: 1, days: 7, leftDays: 23 },
};

describe('задача «не занимается» в «Моих задачах» — после паузы', () => {
  test('З-8. пауза в нынешнем простое: её день для «была пауза», паузы в потоке, задача студента — «Пауза закончилась», «Новая задача» — с днём паузы', async () => {
    const kit = kitOf();
    kit.ucs.answer(GetStudentIdleUcDef, () => ok(idleOf(AFTER_PAUSE)));

    const screen = await open(kit);

    expect(caseOf(screen)?.data).toMatchObject({
      afterPause: { day: '23 дек.', dayEnd: '23 дек.' },
      pausesLine: expect.stringMatching(/7 дн\./),
      studentCase: { kind: 'pauseEnded', since: '10 дек.' },
      noticeKind: 'firstAfterPause',
    });
  });

  test('З-8. напоминание после срока «Напомнить позже» — с днём паузы', async () => {
    const kit = kitOf();
    kit.ucs.answer(GetStudentIdleUcDef, () =>
      ok(
        idleOf({
          ...AFTER_PAUSE,
          mentorNoticedAt: REMINDED,
          keep: { at: KEPT_AT, until: KEPT_UNTIL },
        }),
      ),
    );

    const screen = await open(kit);

    expect(caseOf(screen)?.data).toMatchObject({
      afterPause: { day: '23 дек.' },
      noticeKind: 'reminderAfterPause',
    });
  });

  // Заполненные тексты, а не только данные: у «23 дек.» оба вида дня равны,
  // и перепутанные в Def поля снимки не ловят.
  test('З-8. день паузы без точки сокращения («27 мая»): внутри фразы — без точки, перед «Напоминаю» — с ней', async () => {
    const may = { ...AFTER_PAUSE, pauseInIdleLastDay: '2027-05-27' };
    const first = kitOf();
    first.ucs.answer(GetStudentIdleUcDef, () => ok(idleOf(may)));
    const reminded = kitOf();
    reminded.ucs.answer(GetStudentIdleUcDef, () =>
      ok(
        idleOf({
          ...may,
          mentorNoticedAt: REMINDED,
          keep: { at: KEPT_AT, until: KEPT_UNTIL },
        }),
      ),
    );

    const firstTexts = textsOf(await open(first));
    const remindedTexts = textsOf(await open(reminded));

    expect(firstTexts?.lines?.[0]).toContain('27 мая —');
    expect(firstTexts?.notice).toMatch(/27 мая$/);
    expect(remindedTexts?.notice).toContain('27 мая. ');
  });

  test('З-8. паузы в потоке были, в нынешнем простое — нет: строка пауз есть, «была пауза» нет, задача студента — «Учёба стоит»', async () => {
    const kit = kitOf();
    kit.ucs.answer(GetStudentIdleUcDef, () =>
      ok(idleOf({ pause: AFTER_PAUSE.pause })),
    );

    const screen = await open(kit);

    expect(caseOf(screen)?.data).not.toHaveProperty('afterPause');
    expect(caseOf(screen)?.data).toMatchObject({
      pausesLine: expect.stringMatching(/7 дн\./),
      studentCase: { kind: 'stalled' },
      noticeKind: 'first',
    });
  });
});

describe('задача «не занимается» в «Моих задачах» — совет о паузе', () => {
  test.each([
    {
      when: 'защита: `offer: extend` (с открытой задачей не бывает) — совет, как у `new`',
      pause: { ...NO_PAUSE, count: 1, days: 7, leftDays: 23, offer: 'extend' },
      advice: 'take',
    },
    {
      when: 'паузы не осталось — не совет, а срок потока',
      pause: {
        ...NO_PAUSE,
        count: 2,
        days: 30,
        leftDays: 0,
        offer: 'none',
        noneReason: 'no_left',
      },
      advice: 'noneLeft',
    },
  ])('З-9. $when', async ({ pause, advice }) => {
    const kit = kitOf();
    kit.ucs.answer(GetStudentIdleUcDef, () => ok(idleOf({ pause })));

    const screen = await open(kit);

    // П13: сроков потока в совете нет — их говорит строка «⏸ Паузы в потоке…» ниже.
    expect(caseOf(screen)?.data).toMatchObject({ pauseAdvice: advice });
  });

  test('З-9. паузу взять нельзя не из-за остатка — строки совета нет', async () => {
    const kit = kitOf();
    kit.ucs.answer(GetStudentIdleUcDef, () =>
      ok(
        idleOf({
          pause: { ...NO_PAUSE, offer: 'none', noneReason: 'session' },
        }),
      ),
    );

    const screen = await open(kit);

    expect(caseOf(screen)?.data).not.toHaveProperty('pauseAdvice');
  });
});

describe('задача «не занимается» в «Моих задачах» — «⏰ Напомнить позже»', () => {
  test('З-6. «⏰ Напомнить позже» — переход на экран срока этой записи, UC не вызван', async () => {
    const kit = kitOf();
    const screen = await open(kit);
    const before = kit.ucs.calls.length;

    const outcome = await screen.act({
      action: 'studentIdleTask.keep',
      revision: 1,
      trace,
    });

    expect(outcome).toEqual(
      movedTo('keepTerm', { streamId: STREAM, studentId: RECORD }),
    );
    expect(kit.ucs.calls).toHaveLength(before);
  });
});
