import { describe, expect, test } from 'bun:test';
import {
  CancelWishUcDef,
  CreateCourseWishUcDef,
  GetOpenCourseQuestionnaireUcDef,
  WishErrors,
} from '@o-scl/domain/wish/contract';
import type { WishState, WishStatus } from '@o-scl/domain/wish/testing';
import { CourseWishScreenDef, NOT_NOW } from '@o-scl/ui';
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
// перехвачены. Анкету и число оставшихся вопросов даёт одно чтение — своя
// открытая анкета курса.
// Правила выбора желания — тесты DQS домена.

const trace = requestTrace('r-act');

/** Анкета, запущенная желанием на курс. */
const QUESTIONNAIRE_ID = '3f6c9a1e-5b24-4d7a-9c80-e1d2b3a4f5c6';

/** Открытая анкета курса: без ответа два вопроса. */
const OPEN = { questionnaireId: QUESTIONNAIRE_ID, left: 2 };

/**
 * Курс отвечает, желания — по `wishes` (его правят действия: перечитывание
 * видит), открытая анкета курса — `questionnaire`.
 */
const kitOf = (wishes: WishState[] = [], questionnaire?: typeof OPEN) => {
  const kit = new RuntimeKit(CoursesTestSet.codes());
  serveCourse(kit);
  serveWishes(kit, wishes);
  kit.ucs.answer(
    GetOpenCourseQuestionnaireUcDef,
    ok(questionnaire ? { questionnaire } : {}),
  );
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
    const kit = kitOf([course('pending')], OPEN);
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
    expect(
      callsOf(kit, 'getOpenCourseQuestionnaire').map((call) => call.input),
    ).toEqual([{ courseId: COURSE_ID }]);
  });

  test('отвечены все, но «Готово» не нажато — осталось 0, «Продолжить анкету» доступно', async () => {
    const screen = await openWish(
      kitOf([course('pending')], { ...OPEN, left: 0 }),
    );

    expect(screen.view().data).toMatchObject({ remaining: 0 });
    expect(actionNames(screen)).toEqual(['questionnaire']);
  });

  test('не pending — анкета не читается', async () => {
    for (const status of ['expressed', 'confirmed'] as const) {
      const kit = kitOf([course(status)]);

      await openWish(kit);

      expect(callsOf(kit, 'getOpenCourseQuestionnaire')).toEqual([]);
    }
  });

  test('pending без открытой анкеты — «Продолжить анкету» скрыто, экран открыт', async () => {
    const screen = await openWish(kitOf([course('pending')]));

    expect(screen.view().status).toBe('ready');
    expect(screen.view().data).toMatchObject({ wish: 'pending' });
    expect(screen.view().data).not.toHaveProperty('questionnaireId');
    expect(actionNames(screen)).toEqual([]);
  });

  test('pending, отказ чтения анкеты — экран не закрыт, «Продолжить анкету» скрыто', async () => {
    const kit = kitOf([course('pending')]);
    kit.ucs.answer(
      GetOpenCourseQuestionnaireUcDef,
      refuse(CoreErrors.SERVER_INTERNAL.make()),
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

  test('polis молчит — тот же экран с просьбой повторить', async () => {
    const kit = kitOf();
    const silent = CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' });
    kit.ucs.answer(CreateCourseWishUcDef, refuse(silent));
    const screen = await openWish(kit);

    expect(
      await screen.act({ action: 'want', revision: 1, trace }),
    ).toMatchObject({ kind: 'stayed', note: NOT_NOW });
    expect(actionNames(screen)).toEqual(['want']);
  });
});

describe('желание курса — «Продолжить анкету»', () => {
  test('pending — переход на «Вопрос» по id анкеты из чтения, без приглашения', async () => {
    const screen = await openWish(kitOf([course('pending')], OPEN));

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
