import { describe, expect, test } from 'bun:test';
import {
  DropStudentUcDef,
  GetStreamUcDef,
  GetStudentIdleUcDef,
  STREAM_TASK_KINDS,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { NO_PAUSE } from '@o-scl/domain/stream/testing';
import { ServiceSilent } from '@o-scl/fe-app';
import { movedTo, TaskCaseHost } from '@o-scl/fe-app/testing';
import {
  DROP_STUDY_AFTER,
  MentoringUiModuleDef,
  MyTasksScreenDef,
  PAUSE_TERM_TEXTS,
  PAUSE_TEXTS,
  PeerReviewUiModuleDef,
  STALLED_TEXTS,
  StreamCardScreenDef,
  StreamsUiModuleDef,
} from '@o-scl/ui';
import { CoreErrors, type DomainError, ok } from 'dmg-core';
import { type DataOf, DefText } from 'dmg-ui';
import { ReadStub } from 'dmg-ui/testing';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import { learningCodes } from '../learning-codes';
import {
  lessonId,
  projectId,
  refuse,
  STUDENT,
  STUDENT_RECORD,
  stepId,
  streamId,
  streamOf,
  subjectContext,
} from '../learning-world.test-kit';
import { StudyStalledTaskPlugCode } from './study-stalled-task.pcode';

// Задача студента «Учёба стоит» в «Моих задачах» (вклад учёбы в место «вид
// задачи»): показ — простой своей записи одним чтением с политикой
// (`getStudentIdle`) и название потока (`getStream`); задача о себе — без «о
// ком» и «Ждёт». Знает ли ментор — по отметке обхода ментору; следующий шаг —
// урок текущего шага; остаток паузы и «📅» — из чтения простоя. «▶️ К учёбе»
// — переход на шаг занятия (нет шага — нет варианта); «⏸ Пауза» — экран
// срока, пока пауза осталась в потоке; «🚪 Покинуть учёбу» — подтверждение
// карточки потока, затем `dropStudent`. Задачи нет и дефект — как у задачи
// ментора. Хозяин места — подставной (`TaskCaseHost`). Тексты держит снимок
// карточек бота; здесь — выбор строк (константы описания) и вариантов.

const STREAM = streamId(1);
const TITLE = 'Поток 1';
const REFS = {
  studentId: STUDENT_RECORD,
  userId: STUDENT,
  streamId: STREAM,
} as const;
const TITLE_LINE = DefText.fill(STALLED_TEXTS.title, {
  streamTitle: TITLE,
  days: 5,
});
const NOTICE = DefText.fill(STALLED_TEXTS.notice, {
  streamTitle: TITLE,
  days: 5,
});
const LEFT = DefText.fill(PAUSE_TEXTS.left, { left: 30, term: 30 });
const MENTOR_SOON =
  'На 7-й день ментор узнает, что учёба стоит, — может написать тебе и спросить, нужна ли помощь.';
const MENTOR_KNOWS =
  'Ментор уже знает, что учёба стоит, — может написать тебе и спросить, нужна ли помощь.';
const NEXT = '📍 Следующий шаг: «Слои» (урок 2)';
const ENDED = 'ℹ️ Решать уже не нужно: учёба в этом потоке уже закончилась.';
const STEP = {
  projectId: projectId(1),
  lessonId: lessonId(2),
  stepId: stepId(3),
};

const trace = requestTrace('r-act');

/** Ответ `getStudentIdle`: 5-й день, студенту сообщено, ментору — нет; пауза не бралась. */
const idleOf = (extra: Record<string, unknown> = {}) => ({
  studentId: STUDENT_RECORD,
  userId: STUDENT,
  streamId: STREAM,
  days: 5,
  stalled: true,
  idle: false,
  studentNoticedAt: Date.UTC(2026, 11, 10, 5),
  progress: { completed: 2, total: 6 },
  next: { ...STEP, lessonTitle: 'Слои', lessonIndex: 2 },
  pause: NO_PAUSE,
  ...extra,
});

/** Мир задачи: простой своей записи, поток идёт; «Покинуть» — пока учится. */
const kitOf = (refs: Readonly<Record<string, string>> = REFS) => {
  const kit = new RuntimeKit(
    TaskCaseHost.codes(
      { kind: STREAM_TASK_KINDS.studyStalled, refs },
      learningCodes(),
      [StreamsUiModuleDef, MentoringUiModuleDef, PeerReviewUiModuleDef],
    ),
  );
  let studying = true;
  kit.ucs.answer(GetStudentIdleUcDef, () => ok(idleOf()));
  kit.ucs.answer(GetStreamUcDef, () =>
    ok(streamOf(1, { status: 'active', title: TITLE })),
  );
  kit.ucs.answer(DropStudentUcDef, () => {
    if (!studying) return refuse(StudentErrors.NOT_STUDYING.make());
    studying = false;
    return ok({});
  });
  return kit;
};

const open = (kit: RuntimeKit) =>
  kit.runtime.open(
    MyTasksScreenDef.at({}),
    RuntimeKit.options(subjectContext(STUDENT)),
  );

type Opened = Awaited<ReturnType<typeof open>>;

const cardOf = (screen: Opened) =>
  (screen.view().data as DataOf<typeof MyTasksScreenDef>).card;

/** Заполненные тексты карточки задачи. */
const textsOf = (screen: Opened) => {
  const card = cardOf(screen);
  return card?.kind === 'case' ? card.case.texts : undefined;
};

const faultsOf = (kit: RuntimeKit) =>
  kit.faults.map(({ error }) => (error as Error).message);

const callsOf = (kit: RuntimeKit, uc: string) =>
  kit.ucs.calls.filter((call) => call.uc === uc).map((call) => call.input);

const act = (
  screen: Opened,
  variant: 'study' | 'drop',
  extra: { confirmed?: boolean } = {},
) =>
  screen.act({
    action: `studyStalledTask.${variant}`,
    revision: 1,
    trace,
    ...extra,
  });

describe('задача «Учёба стоит» в «Моих задачах» — показ', () => {
  test('З-8. ментору ещё не сообщено, пауза осталась: «что случилось», «можно взять паузу», «на 7-й день узнает ментор», следующий шаг и остаток; варианты «К учёбе», «Пауза», «Покинуть»; задача о себе — без «о ком» и «Ждёт»; простой и поток — по одному чтению', async () => {
    const kit = kitOf();

    const screen = await open(kit);

    const card = cardOf(screen);
    expect(card?.kind === 'case' ? card.case.texts : undefined).toEqual({
      title: TITLE_LINE,
      lines: [STALLED_TEXTS.calmPause, MENTOR_SOON],
      facts: [NEXT, LEFT],
      notice: NOTICE,
    });
    const shown = TaskCaseHost.caseOf(screen.view());
    expect(shown).toMatchObject({
      plug: 'studyStalledTask',
      key: STREAM_TASK_KINDS.studyStalled,
      given: { refs: REFS },
      take: {},
    });
    expect(shown?.variants.map((variant) => variant.action)).toEqual([
      'studyStalledTask.study',
      'studyStalledTask.take',
      'studyStalledTask.drop',
    ]);
    expect(shown?.data).toEqual({
      streamId: STREAM,
      studentId: STUDENT_RECORD,
      streamTitle: TITLE,
      days: 5,
      calm: 'takePause',
      mentor: 'soon',
      nextLesson: { title: 'Слои', index: 2 },
      left: 30,
      term: 30,
      next: STEP,
      offer: 'new',
    });
    expect(callsOf(kit, 'getStudentIdle')).toEqual([
      { streamId: STREAM, studentId: STUDENT_RECORD },
    ]);
    expect(callsOf(kit, 'getStream')).toEqual([{ streamId: STREAM }]);
  });

  test('З-8. ментору уже сообщено — «Ментор уже знает, что учёба стоит»', async () => {
    const kit = kitOf();
    kit.ucs.answer(GetStudentIdleUcDef, () =>
      ok(idleOf({ days: 7, mentorNoticedAt: Date.UTC(2026, 11, 12, 5) })),
    );

    const screen = await open(kit);

    expect(cardOf(screen)).toMatchObject({
      case: {
        texts: {
          lines: [STALLED_TEXTS.calmPause, MENTOR_KNOWS],
          facts: [NEXT, LEFT],
        },
      },
    });
  });

  test('З-9. текущего шага нет — строки шага и варианта «▶️ К учёбе» нет', async () => {
    const kit = kitOf();
    kit.ucs.answer(GetStudentIdleUcDef, () => ok(idleOf({ next: undefined })));

    const screen = await open(kit);

    const card = cardOf(screen);
    expect(card).toMatchObject({
      case: {
        texts: { lines: [STALLED_TEXTS.calmPause, MENTOR_SOON], facts: [LEFT] },
      },
    });
    expect(
      card?.kind === 'case'
        ? card.case.variants.map((variant) => variant.action)
        : [],
    ).toEqual(['studyStalledTask.take', 'studyStalledTask.drop']);
  });

  test('З-11. простой не ждёт студента (stalled: false) — задачи нет', async () => {
    const kit = kitOf();
    kit.ucs.answer(GetStudentIdleUcDef, () => ok(idleOf({ stalled: false })));

    const screen = await open(kit);

    expect(screen.view().status).toBe('ready');
    expect(cardOf(screen)).toBeUndefined();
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
    'З-11. отказ чтения простоя $error.code — задачи нет',
    async ({ error }) => {
      const kit = kitOf();
      kit.ucs.answer(GetStudentIdleUcDef, refuse(error));

      const screen = await open(kit);

      expect(screen.view().status).toBe('ready');
      expect(cardOf(screen)).toBeUndefined();
      expect(faultsOf(kit)).toEqual([]);
    },
  );

  test('З-11. refs не по схеме вида — задачи нет, ничего не читают', async () => {
    const kit = kitOf({ studentId: 'не-uuid' });

    const screen = await open(kit);

    expect(cardOf(screen)).toBeUndefined();
    expect(kit.ucs.calls).toEqual([]);
  });

  test.each([
    {
      when: 'прочий отказ чтения простоя',
      uc: GetStudentIdleUcDef,
      fault: 'studyStalledTask: отказ чтения простоя SERVER_INTERNAL',
    },
    {
      when: 'отказ чтения потока',
      uc: GetStreamUcDef,
      fault: 'studyStalledTask: отказ чтения потока SERVER_INTERNAL',
    },
  ])('З-11. $when — дефект', async ({ uc, fault }) => {
    const kit = kitOf();
    kit.ucs.answer(uc, refuse(CoreErrors.SERVER_INTERNAL.make()));

    const screen = await open(kit);

    expect(screen.view().status).toBe('refused');
    expect(faultsOf(kit)).toEqual([fault]);
  });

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
});

describe('задача «Учёба стоит» в «Моих задачах» — варианты', () => {
  test('З-9. «▶️ К учёбе» — переход на шаг занятия текущего шага, UC не вызван', async () => {
    const kit = kitOf();
    const screen = await open(kit);
    const before = kit.ucs.calls.length;

    const outcome = await act(screen, 'study');

    expect(outcome).toEqual(
      movedTo('studyStep', { streamId: STREAM, ...STEP }),
    );
    expect(kit.ucs.calls).toHaveLength(before);
  });

  test('З-10. «🚪 Покинуть учёбу» — сначала подтверждение (то же, что на карточке потока), UC не вызван', async () => {
    const kit = kitOf();
    const screen = await open(kit);

    const asked = await act(screen, 'drop');

    const { confirm } = StreamCardScreenDef.actions.drop;
    expect(confirm).toBeDefined();
    expect<unknown>(asked).toEqual({ kind: 'confirm', ...confirm });
    expect(callsOf(kit, 'dropStudent')).toEqual([]);
  });

  test('З-10. «🚪 Покинуть учёбу» → «Да» — dropStudent своей записи, заметка итога', async () => {
    const kit = kitOf();
    const screen = await open(kit);

    const outcome = await act(screen, 'drop', { confirmed: true });

    expect(callsOf(kit, 'dropStudent')).toEqual([
      { streamId: STREAM, studentId: STUDENT_RECORD },
    ]);
    expect(outcome).toEqual({
      kind: 'stayed',
      revision: 2,
      note: `🚪 Ты покинул учёбу в потоке «${TITLE}». ${DROP_STUDY_AFTER.kept} ${DROP_STUDY_AFTER.back}`,
    });
  });

  test.each<{ error: DomainError }>([
    { error: StudentErrors.NOT_STUDYING.make() },
    { error: StudentErrors.NOT_FOUND.make() },
  ])(
    'З-10. отказ $error.code — «Решать уже не нужно», экран на месте',
    async ({ error }) => {
      const kit = kitOf();
      kit.ucs.answer(DropStudentUcDef, refuse(error));
      const screen = await open(kit);

      const outcome = await act(screen, 'drop', { confirmed: true });

      expect(outcome).toEqual({ kind: 'stayed', revision: 2, note: ENDED });
    },
  );
});

// Задача конца паузы — тот же вид задачи, её открыл конец паузы: в простое есть
// пауза, кончившаяся сроком (`pauseInIdleLastDay`). Тексты держит снимок
// карточек бота; здесь — что решает код: вид, варианты паузы по `offer`.
describe('задача «Учёба стоит» — вид конца паузы', () => {
  /** Пауза по 23 дек. кончилась сроком; что можно с паузой — `offer`. */
  const endedIdle = (offer: 'new' | 'extend' | 'none') =>
    idleOf({
      days: 3,
      pauseInIdleLastDay: '2026-12-23',
      mentorLearnsAt: Date.UTC(2026, 11, 25, 19),
      lapse: {
        warnAt: Date.UTC(2027, 0, 19, 19),
        warned: false,
        mentorAt: Date.UTC(2027, 0, 21, 19),
        recordAt: Date.UTC(2027, 0, 23, 19),
      },
      pause: {
        last: {
          lastDay: '2026-12-23',
          until: Date.UTC(2026, 11, 23, 19),
          endedAt: Date.UTC(2026, 11, 23, 19),
          endedBy: 'term',
        },
        count: 1,
        days: 7,
        termDays: 30,
        leftDays: offer === 'none' ? 0 : 23,
        offer,
        ...(offer === 'none' ? { noneReason: 'no_left' } : {}),
      },
    });

  const shownWith = async (idle: ReturnType<typeof idleOf>) => {
    const kit = kitOf();
    kit.ucs.answer(GetStudentIdleUcDef, () => ok(idle));
    return { kit, screen: await open(kit) };
  };

  test.each([
    { offer: 'extend', variants: ['study', 'extend', 'drop'] },
    { offer: 'new', variants: ['study', 'pause', 'drop'] },
    { offer: 'none', variants: ['study', 'drop'] },
  ] as const)(
    'пауза в простое, offer $offer — варианты $variants; в данных — последний день паузы и offer',
    async ({ offer, variants }) => {
      const { screen } = await shownWith(endedIdle(offer));

      const shown = TaskCaseHost.caseOf(screen.view());
      expect(shown?.variants.map((variant) => variant.action)).toEqual(
        variants.map((name) => `studyStalledTask.${name}`),
      );
      expect(shown?.data).toMatchObject({ pauseLastDay: '2026-12-23', offer });
    },
  );

  test('паузы не осталось — остаток «не осталось» со сроком потока, а не «осталось 0»; пояснение — без паузы среди выходов, как на экране срока', async () => {
    const { screen } = await shownWith(endedIdle('none'));

    const texts = textsOf(screen);
    expect(texts?.lines?.[0]).toBe(PAUSE_TERM_TEXTS.noneLeftNext);
    expect(texts?.facts).toContain(
      DefText.fill(PAUSE_TEXTS.noneLeft, { term: 30 }),
    );
  });

  test.each(['extend', 'new'] as const)(
    'вариант паузы при offer %s — экран срока паузы своей записи, UC не вызван',
    async (offer) => {
      const { kit, screen } = await shownWith(endedIdle(offer));
      const before = kit.ucs.calls.length;

      const outcome = await screen.act({
        action: `studyStalledTask.${offer === 'extend' ? 'extend' : 'pause'}`,
        revision: 1,
        trace,
      });

      expect(outcome).toEqual(
        movedTo('pauseTerm', { streamId: STREAM, studentId: STUDENT_RECORD }),
      );
      expect(kit.ucs.calls).toHaveLength(before);
    },
  );
});

// Обычный вид — паузы в этом простое не было: «⏸ Пауза» (`take`), пока пауза
// осталась в потоке; остаток и «📅» — тем же кодом, что у вида конца паузы,
// прогноз — `getStudentIdle.lapse`, как у задачи ментора.
describe('задача «Учёба стоит» — обычный вид: пауза и «📅»', () => {
  /** Прогноз записи: предупреждение 5 янв., запись 9 янв. (зона Asia/Oral). */
  const WARN_AT = Date.UTC(2027, 0, 4, 19);
  const MENTOR_AT = Date.UTC(2027, 0, 6, 19);
  const RECORD_AT = Date.UTC(2027, 0, 8, 19);

  const shownWith = async (idle: ReturnType<typeof idleOf>) => {
    const kit = kitOf();
    kit.ucs.answer(GetStudentIdleUcDef, () => ok(idle));
    return { kit, screen: await open(kit) };
  };

  test('паузы в потоке не осталось — варианта «⏸ Пауза» нет, остаток «не осталось», пояснение без паузы', async () => {
    const { screen } = await shownWith(
      idleOf({
        pause: {
          ...NO_PAUSE,
          count: 2,
          days: 30,
          leftDays: 0,
          offer: 'none',
          noneReason: 'no_left',
        },
      }),
    );

    const shown = TaskCaseHost.caseOf(screen.view());
    expect(shown?.variants.map((variant) => variant.action)).toEqual([
      'studyStalledTask.study',
      'studyStalledTask.drop',
    ]);
    expect(shown?.data).toMatchObject({ offer: 'none' });
    const texts = textsOf(screen);
    expect(texts?.lines?.[0]).toBe(STALLED_TEXTS.calm);
    expect(texts?.facts).toContain(
      DefText.fill(PAUSE_TEXTS.noneLeft, { term: 30 }),
    );
  });

  test.each([
    {
      when: 'предупреждения ещё не было',
      warned: false,
      line: /^📅 .*5 янв\. — предупреждение.*9 янв\. — запишем/,
    },
    {
      when: 'предупреждение было',
      warned: true,
      line: /^📅 .*было 5 янв\.;.*9 янв\. — запишем/,
    },
  ])(
    '$when — строка «📅» с датами прогноза по зоне человека',
    async ({ warned, line }) => {
      const { screen } = await shownWith(
        idleOf({
          lapse: {
            warnAt: WARN_AT,
            warned,
            mentorAt: MENTOR_AT,
            recordAt: RECORD_AT,
          },
        }),
      );

      expect(textsOf(screen)?.facts).toContainEqual(
        expect.stringMatching(line),
      );
    },
  );

  test('хозяин места — уведомление (зоны нет): строки «📅» нет', async () => {
    const stub = new ReadStub()
      .answer(
        GetStudentIdleUcDef,
        ok(
          idleOf({
            lapse: {
              warnAt: WARN_AT,
              warned: false,
              mentorAt: MENTOR_AT,
              recordAt: RECORD_AT,
            },
          }),
        ),
      )
      .answer(
        GetStreamUcDef,
        ok(streamOf(1, { status: 'active', title: TITLE })),
      );

    const loaded = await new StudyStalledTaskPlugCode().load({
      host: 'notification',
      given: { refs: REFS },
      read: stub.read,
    });

    expect(loaded?.data).not.toHaveProperty('lapseWarned');
  });

  test('«⏸ Пауза» — экран срока паузы своей записи, UC не вызван', async () => {
    const { kit, screen } = await shownWith(idleOf());
    const before = kit.ucs.calls.length;

    const outcome = await screen.act({
      action: 'studyStalledTask.take',
      revision: 1,
      trace,
    });

    expect(outcome).toEqual(
      movedTo('pauseTerm', { streamId: STREAM, studentId: STUDENT_RECORD }),
    );
    expect(kit.ucs.calls).toHaveLength(before);
  });
});

// Вид «не начинал» (SC-8, К-14): записан до запуска потока и с запуска ни
// одного занятия — чтение простоя отдаёт `notStartedDays` (сутки от запуска
// вверх); заголовок и «Новая задача» — «поток идёт N дн., а учёба ещё не
// начата», пояснение и варианты — как у обычного вида. Конец паузы важнее.
describe('задача «Учёба стоит» — вид «не начинал»', () => {
  const shownWith = async (idle: ReturnType<typeof idleOf>) => {
    const kit = kitOf();
    kit.ucs.answer(GetStudentIdleUcDef, () => ok(idle));
    return open(kit);
  };

  test('К-14. записан до запуска, не начинал — заголовок и «Новая задача» «поток идёт N дн.» сутками от запуска, а не днями простоя; пояснение и варианты — обычного вида', async () => {
    const screen = await shownWith(idleOf({ days: 1, notStartedDays: 2 }));

    const filled = { streamTitle: TITLE, days: 2 };
    expect(textsOf(screen)).toEqual({
      title: DefText.fill(STALLED_TEXTS.notStartedTitle, filled),
      lines: [STALLED_TEXTS.calmPause, MENTOR_SOON],
      facts: [NEXT, LEFT],
      notice: DefText.fill(STALLED_TEXTS.notStartedNotice, filled),
    });
    const shown = TaskCaseHost.caseOf(screen.view());
    expect(shown?.data).toMatchObject({ view: 'notStarted', days: 2 });
    expect(shown?.variants.map((variant) => variant.action)).toEqual([
      'studyStalledTask.study',
      'studyStalledTask.take',
      'studyStalledTask.drop',
    ]);
  });

  test('не начинал, но пауза кончилась сроком в этом простое — вид конца паузы', async () => {
    const screen = await shownWith(
      idleOf({
        days: 3,
        notStartedDays: 12,
        pauseInIdleLastDay: '2026-12-23',
        pause: { ...NO_PAUSE, count: 1, days: 7, leftDays: 23, offer: 'new' },
      }),
    );

    const texts = textsOf(screen);
    expect(texts?.title).toBe(
      DefText.fill(STALLED_TEXTS.pauseTitle, {
        streamTitle: TITLE,
        pauseEndedOn: '23 дек.',
      }),
    );
    expect(TaskCaseHost.caseOf(screen.view())?.data).toMatchObject({
      view: 'pauseEnded',
      days: 3,
    });
  });
});
