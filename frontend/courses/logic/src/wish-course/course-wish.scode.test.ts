import { describe, expect, test } from 'bun:test';
import {
  GetQuestionnairesByUserUcDef,
  GetRespondentViewUcDef,
  type QuestionnaireView,
  type RespondentView,
} from '@o-scl/domain/questionnaire/contract';
import {
  CancelWishUcDef,
  CreateCourseWishUcDef,
  WishErrors,
} from '@o-scl/domain/wish/contract';
import type { WishState, WishStatus } from '@o-scl/domain/wish/testing';
import { CourseWishScreenDef } from '@o-scl/ui';
import { CoreErrors, ok } from 'dmg-core';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import { CoursesTestSet } from '../courses-test-set.test-kit';
import {
  COURSE_ID,
  COURSE_TITLE,
  courseTarget,
  OTHER_USER,
  refuse,
  serveCourse,
  serveWishes,
  subjectContext,
  USER,
  wishState,
} from '../courses-wishes.test-kit';

// Код экрана желания курса: состояние и признаки доступности — по активному
// желанию субъекта на курс, исходы UC — перечитывание (`stayed`) или переход
// на анкету по её id, гонки `WISH_ALREADY_EXISTS` и `WISH_NOT_FOUND`
// перехвачены. «Продолжить анкету» берёт id из чтения открытых анкет курса,
// число оставшихся вопросов — из анкеты глазами респондента.
// Правила выбора желания — тесты DQS домена.

const trace = requestTrace('r-act');

/** Анкета, запущенная желанием на курс. */
const QUESTIONNAIRE_ID = '3f6c9a1e-5b24-4d7a-9c80-e1d2b3a4f5c6';

/** Анкета глазами респондента: в работе, вопрос 2 из 3. */
const inProgressView = (): RespondentView => ({
  questionnaireId: QUESTIONNAIRE_ID,
  kind: 'standard',
  status: 'in_progress',
  question: {
    code: 'q2',
    kind: 'text',
    text: 'Чего ждёшь от курса?',
    options: [],
    index: 2,
    total: 3,
  },
});

/** Открытая стандартная анкета пользователя по курсу — как её отдаёт `getQuestionnairesByUser`. */
const openQuestionnaire = (): QuestionnaireView => ({
  kind: 'standard',
  uuid: QUESTIONNAIRE_ID,
  respondentId: USER,
  status: 'in_progress',
  currentQuestionCode: 'q1',
  answers: [],
  questionPool: {
    questions: [
      { question: 'Любишь JavaScript?', questionCode: 'q1', type: 'text' },
    ],
  },
  completedAt: null,
  createdAt: Date.UTC(2026, 7, 26, 10),
  updatedAt: Date.UTC(2026, 7, 26, 10),
  version: 0,
});

/**
 * Курс отвечает, желания — по `wishes` (его правят действия: перечитывание
 * видит), открытые анкеты — по `questionnaires`, анкета респондента — вопрос
 * 2 из 3.
 */
const kitOf = (
  wishes: WishState[] = [],
  questionnaires: QuestionnaireView[] = [],
) => {
  const kit = new RuntimeKit(CoursesTestSet.codes());
  serveCourse(kit);
  serveWishes(kit, wishes);
  kit.ucs.answer(GetQuestionnairesByUserUcDef, ok(questionnaires));
  kit.ucs.answer(GetRespondentViewUcDef, ok(inProgressView()));
  return kit;
};

const openWish = (kit: RuntimeKit, subject: string = USER) =>
  kit.runtime.open(
    CourseWishScreenDef.at({ courseId: COURSE_ID }),
    RuntimeKit.options(subjectContext(subject)),
  );

type Opened = Awaited<ReturnType<typeof openWish>>;

const actionNames = (screen: Opened) =>
  screen.view().actions.map((action) => action.name);

const callsOf = (kit: RuntimeKit, uc: string) =>
  kit.ucs.calls.filter((call) => call.uc === uc);

const course = (status: WishStatus, extra: Partial<WishState> = {}) =>
  wishState(status, courseTarget(), extra);

describe('желание курса — открытие', () => {
  test('желаний нет — wish none, доступно «Хочу»', async () => {
    const kit = kitOf();
    const screen = await openWish(kit);

    expect(callsOf(kit, 'getCourse').map((call) => call.input)).toEqual([
      { courseId: COURSE_ID },
    ]);
    expect(screen.view().data).toEqual({
      title: COURSE_TITLE,
      wish: 'none',
      canWant: true,
      canResume: false,
      canCancel: false,
    });
    expect(actionNames(screen)).toEqual(['want']);
  });

  test('expressed — можно отменить; «Хочу» скрыто', async () => {
    const screen = await openWish(kitOf([course('expressed')]));

    expect(screen.view().data).toEqual({
      title: COURSE_TITLE,
      wish: 'expressed',
      canWant: false,
      canResume: false,
      canCancel: true,
    });
    expect(actionNames(screen)).toEqual(['cancel']);
  });

  test('pending с открытой анкетой — отменить нельзя; доступно «Продолжить анкету», id анкеты и сколько вопросов осталось в данных', async () => {
    const kit = kitOf([course('pending')], [openQuestionnaire()]);
    const screen = await openWish(kit);

    expect(screen.view().data).toEqual({
      title: COURSE_TITLE,
      wish: 'pending',
      canWant: false,
      canResume: true,
      canCancel: false,
      questionnaireId: QUESTIONNAIRE_ID,
      remaining: 2,
    });
    expect(actionNames(screen)).toEqual(['questionnaire']);
    expect(callsOf(kit, 'getRespondentView').map((call) => call.input)).toEqual(
      [{ questionnaireId: QUESTIONNAIRE_ID }],
    );
  });

  test('pending, отказ чтения прогресса — экран открыт, числа нет, «Продолжить анкету» доступно', async () => {
    const kit = kitOf([course('pending')], [openQuestionnaire()]);
    kit.ucs.answer(
      GetRespondentViewUcDef,
      refuse(
        CoreErrors.ACCESS_DENIED.make({ rule: 'allowAll', denyMessage: 'Нет' }),
      ),
    );

    const screen = await openWish(kit);

    expect(screen.view().status).toBe('ready');
    expect(screen.view().data).toMatchObject({
      wish: 'pending',
      questionnaireId: QUESTIONNAIRE_ID,
    });
    expect(screen.view().data).not.toHaveProperty('remaining');
    expect(actionNames(screen)).toEqual(['questionnaire']);
  });

  test('pending: анкеты читаются по пользователю, курсу, виду standard и статусу in_progress', async () => {
    const kit = kitOf([course('pending')], [openQuestionnaire()]);

    await openWish(kit);

    expect(
      callsOf(kit, 'getQuestionnairesByUser').map((call) => call.input),
    ).toEqual([
      {
        userId: USER,
        courseId: COURSE_ID,
        kind: 'standard',
        status: 'in_progress',
      },
    ]);
  });

  test('не pending — анкеты и прогресс не читаются', async () => {
    for (const status of ['expressed', 'confirmed'] as const) {
      const kit = kitOf([course(status)]);

      await openWish(kit);

      expect(callsOf(kit, 'getQuestionnairesByUser')).toEqual([]);
      expect(callsOf(kit, 'getRespondentView')).toEqual([]);
    }
  });

  test('pending без открытой анкеты — «Продолжить анкету» скрыто, экран открыт, прогресс не читается', async () => {
    const screenKit = kitOf([course('pending')]);
    const screen = await openWish(screenKit);

    expect(screen.view().status).toBe('ready');
    expect(screen.view().data).toMatchObject({ wish: 'pending' });
    expect(screen.view().data).not.toHaveProperty('questionnaireId');
    expect(actionNames(screen)).toEqual([]);
    expect(callsOf(screenKit, 'getRespondentView')).toEqual([]);
  });

  test('pending, отказ чтения анкет — экран не закрыт, «Продолжить анкету» скрыто', async () => {
    const kit = kitOf([course('pending')]);
    kit.ucs.answer(
      GetQuestionnairesByUserUcDef,
      refuse(
        CoreErrors.ACCESS_DENIED.make({ rule: 'allowAll', denyMessage: 'Нет' }),
      ),
    );

    const screen = await openWish(kit);

    expect(screen.view().status).toBe('ready');
    expect(screen.view().data).toMatchObject({ wish: 'pending' });
    expect(actionNames(screen)).toEqual([]);
  });

  test('confirmed — можно отменить', async () => {
    const screen = await openWish(kitOf([course('confirmed')]));

    expect(screen.view().data).toMatchObject({
      wish: 'confirmed',
      canCancel: true,
    });
    expect(actionNames(screen)).toEqual(['cancel']);
  });

  test('субъект — из контекста: те же желания у одного субъекта есть, у другого нет', async () => {
    const wishes = [course('expressed', { userId: OTHER_USER })];

    const mine = await openWish(kitOf(wishes), USER);
    const theirs = await openWish(kitOf(wishes), OTHER_USER);

    expect(mine.view().data).toMatchObject({ wish: 'none' });
    expect(theirs.view().data).toMatchObject({ wish: 'expressed' });
  });
});

describe('желание курса — «Хочу»', () => {
  test('курс без анкеты: createCourseWish с курсом, перечитывание — остаётся на экране, wish expressed', async () => {
    const wishes: WishState[] = [];
    const kit = kitOf(wishes);
    kit.ucs.answer(CreateCourseWishUcDef, () => {
      wishes.push(course('expressed'));
      return ok({ outcome: 'instant' });
    });
    const screen = await openWish(kit);

    const outcome = await screen.act({ action: 'want', revision: 1, trace });

    expect(outcome).toEqual({ kind: 'stayed', revision: 2 });
    expect(callsOf(kit, 'createCourseWish').map((call) => call.input)).toEqual([
      { courseId: COURSE_ID },
    ]);
    expect(screen.view().data).toMatchObject({ wish: 'expressed' });
  });

  test('курс с анкетой: «Хочу» ведёт на «Приглашение» анкеты по её id', async () => {
    const kit = kitOf();
    kit.ucs.answer(
      CreateCourseWishUcDef,
      ok({ outcome: 'questionnaire', questionnaireId: QUESTIONNAIRE_ID }),
    );
    const screen = await openWish(kit);

    const outcome = await screen.act({ action: 'want', revision: 1, trace });

    expect(outcome).toEqual({
      kind: 'moved',
      address: {
        screen: expect.stringMatching(/\/questionnaire$/),
        params: { questionnaireId: QUESTIONNAIRE_ID, intro: true },
      },
    });
  });

  test('гонка WISH_ALREADY_EXISTS перехвачена — stayed, существующее желание, без отказа', async () => {
    const wishes: WishState[] = [];
    const kit = kitOf(wishes);
    const screen = await openWish(kit);
    wishes.push(course('expressed'));
    kit.ucs.answer(
      CreateCourseWishUcDef,
      refuse(
        WishErrors.ALREADY_EXISTS.make({
          userId: USER,
          courseId: COURSE_ID,
          status: 'expressed',
        }),
      ),
    );

    const outcome = await screen.act({ action: 'want', revision: 1, trace });

    expect(outcome).toEqual({ kind: 'stayed', revision: 2 });
    expect(screen.view().status).toBe('ready');
    expect(screen.view().data).toMatchObject({ wish: 'expressed' });
  });
});

describe('желание курса — «Продолжить анкету»', () => {
  test('pending — переход на «Вопрос» по id анкеты из чтения, без приглашения', async () => {
    const screen = await openWish(
      kitOf([course('pending')], [openQuestionnaire()]),
    );

    const outcome = await screen.act({
      action: 'questionnaire',
      revision: 1,
      trace,
    });

    expect(outcome).toEqual({
      kind: 'moved',
      address: {
        screen: expect.stringMatching(/\/questionnaire$/),
        params: { questionnaireId: QUESTIONNAIRE_ID },
      },
    });
  });
});

describe('желание курса — «Отменить желание»', () => {
  test('без подтверждения — confirm, cancelWish не вызван', async () => {
    const kit = kitOf([course('expressed')]);
    const screen = await openWish(kit);

    const outcome = await screen.act({ action: 'cancel', revision: 1, trace });

    expect(outcome).toMatchObject({ kind: 'confirm' });
    expect(callsOf(kit, 'cancelWish')).toEqual([]);
  });

  test('с подтверждением — cancelWish только с целью-курсом, stayed, затем «желания нет»', async () => {
    const wishes = [course('confirmed')];
    const kit = kitOf(wishes);
    kit.ucs.answer(CancelWishUcDef, () => {
      wishes.length = 0;
      return ok({});
    });
    const screen = await openWish(kit);

    const outcome = await screen.act({
      action: 'cancel',
      revision: 1,
      confirmed: true,
      trace,
    });

    expect(outcome).toEqual({ kind: 'stayed', revision: 2 });
    expect(callsOf(kit, 'cancelWish').map((call) => call.input)).toEqual([
      { kind: 'course', courseId: COURSE_ID },
    ]);
    expect(screen.view().data).toMatchObject({ wish: 'none' });
    expect(actionNames(screen)).toEqual(['want']);
  });

  test('гонка WISH_NOT_FOUND перехвачена — stayed, «желания нет», без отказа', async () => {
    const wishes = [course('expressed')];
    const kit = kitOf(wishes);
    const screen = await openWish(kit);
    wishes.length = 0;
    kit.ucs.answer(
      CancelWishUcDef,
      refuse(WishErrors.NOT_FOUND.make({ userId: USER, courseId: COURSE_ID })),
    );

    const outcome = await screen.act({
      action: 'cancel',
      revision: 1,
      confirmed: true,
      trace,
    });

    expect(outcome).toEqual({ kind: 'stayed', revision: 2 });
    expect(screen.view().status).toBe('ready');
    expect(screen.view().data).toMatchObject({ wish: 'none' });
  });
});
