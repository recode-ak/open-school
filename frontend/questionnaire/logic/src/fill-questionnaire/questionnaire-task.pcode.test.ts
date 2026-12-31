import { describe, expect, test } from 'bun:test';
import { GetCourseUcDef } from '@o-scl/domain/course/contract';
import { GetMyAnswerUcDef } from '@o-scl/domain/questionnaires/contract';
import {
  AbandonCourseQuestionnaireUcDef,
  COURSE_QUESTIONNAIRE_TASK_KINDS,
} from '@o-scl/domain/wish/contract';
import { movedTo, TaskCaseHost } from '@o-scl/fe-app/testing';
import { CoursesUiModuleDef, MyTasksScreenDef, NOT_NOW } from '@o-scl/ui';
import { CoreErrors, type DomainError, ErrorDef, err, ok } from 'dmg-core';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import { questionnaireCodes } from '../questionnaire-codes';
import {
  COURSE_ID,
  COURSE_TITLE,
  courseViewOf,
  QUESTIONNAIRE_ID,
  QuestionnaireWorld,
  REFUSALS,
  RESPONDENT_ID,
  told,
} from '../questionnaire-world.test-kit';

// Начатая анкета в «На мне» (вклад анкет в место «вид задачи»). Видов два —
// новый и перенесённый с прежней анкеты, показ у них один. Задача о себе:
// `take` пуст. Тексты карточки держит снимок карточек бота.

const { questionnaire, moved } = COURSE_QUESTIONNAIRE_TASK_KINDS;
const CURRENT = {
  ...{ kind: questionnaire, plug: 'courseQuestionnaireTask' },
  refs: {
    ...{ askedId: QUESTIONNAIRE_ID, courseId: COURSE_ID },
    roundId: '00000000-0000-4000-8000-000000000043',
  },
};
const MOVED = {
  ...{ kind: moved, plug: 'questionnaireTask' },
  refs: { questionnaireId: QUESTIONNAIRE_ID, courseId: COURSE_ID },
};
const KINDS = [CURRENT, MOVED];

const trace = requestTrace('r-act');

const refuse = (error: DomainError) => err(ErrorDef.serialize(error));

type Case = {
  readonly kind: string;
  readonly refs: Readonly<Record<string, string>>;
};

/** Мир анкеты (отвечен первый вопрос из четырёх) с задачей и курсом. */
const kitOf = (
  { kind, refs }: Case = CURRENT,
  world = new QuestionnaireWorld(told(1)),
) => {
  const kit = new RuntimeKit(
    TaskCaseHost.codes({ kind, refs }, questionnaireCodes(), [
      CoursesUiModuleDef,
    ]),
  );
  kit.ucs.answer(GetMyAnswerUcDef, () => ok(world.mine()));
  kit.ucs.answer(GetCourseUcDef, () => ok(courseViewOf()));
  kit.ucs.answer(AbandonCourseQuestionnaireUcDef, () => {
    world.close();
    return ok({});
  });
  return kit;
};

const open = (kit: RuntimeKit) =>
  kit.runtime.open(
    MyTasksScreenDef.at({}),
    RuntimeKit.options({
      subject: { uuid: RESPONDENT_ID, hasRole: () => false },
    }),
  );

type Opened = Awaited<ReturnType<typeof open>>;

const caseOf = (screen: Opened) => TaskCaseHost.caseOf(screen.view());

const callsOf = (kit: RuntimeKit, uc: string) =>
  kit.ucs.calls.filter((call) => call.uc === uc).map((call) => call.input);

const act = (screen: Opened, action: string, confirmed?: true) =>
  screen.act({
    ...{ action, revision: 1, trace },
    ...(confirmed && { confirmed }),
  });

const ABANDON = `${CURRENT.plug}.abandon`;

describe('начатая анкета в «На мне» — показ', () => {
  test.each(KINDS)(
    'дело вида $kind: курс, сколько осталось, «Продолжить» и «Прервать»',
    async ({ kind, plug, refs }) => {
      const kit = kitOf({ kind, refs });

      const screen = await open(kit);

      expect(caseOf(screen)).toEqual({
        ...{ plug, key: kind, given: { refs }, take: {} },
        variants: [
          { action: `${plug}.continue` },
          { action: `${plug}.abandon` },
        ],
        data: {
          questionnaireId: QUESTIONNAIRE_ID,
          ...{ courseTitle: COURSE_TITLE, remaining: 3, total: 4 },
        },
      });
      expect(callsOf(kit, 'getMyAnswer')).toEqual([
        { askedId: QUESTIONNAIRE_ID },
      ]);
    },
  );

  const UNTITLED = {
    ...{ questionnaireId: QUESTIONNAIRE_ID, remaining: 3, total: 4 },
  };

  test('курса в прежнем деле нет — без курса, курс не читается', async () => {
    const refs = { questionnaireId: QUESTIONNAIRE_ID };
    const kit = kitOf({ kind: MOVED.kind, refs });

    const screen = await open(kit);

    expect(caseOf(screen)?.data).toEqual(UNTITLED);
    expect(callsOf(kit, 'getCourse')).toEqual([]);
  });

  test('отказ чтения курса — без курса, показ есть', async () => {
    const kit = kitOf();
    kit.ucs.answer(GetCourseUcDef, refuse(CoreErrors.SERVER_INTERNAL.make()));

    expect(caseOf(await open(kit))?.data).toEqual(UNTITLED);
  });

  test('отвечены все, но «Готово» не нажато — задача на месте', async () => {
    const kit = kitOf(CURRENT, new QuestionnaireWorld(told(4)));

    expect(caseOf(await open(kit))?.data).toMatchObject({ remaining: 0 });
  });

  test.each([
    ['закончена', new QuestionnaireWorld().finish()],
    ['закрыта', new QuestionnaireWorld().close()],
  ])('анкета %s — задачи нет, экран открыт', async (_, world) => {
    const screen = await open(kitOf(CURRENT, world));

    expect(screen.view().status).toBe('ready');
    expect(caseOf(screen)).toBeUndefined();
  });

  test.each([
    ['анкету не спрашивали', REFUSALS.notAsked()],
    [
      'анкета не твоя',
      refuse(
        CoreErrors.ACCESS_DENIED.make({
          ...{ rule: 'isAsked', denyMessage: 'Анкета не твоя' },
        }),
      ),
    ],
    ['гость', refuse(CoreErrors.UNAUTHORIZED.make({ callerKind: 'guest' }))],
  ])('%s — задачи нет, экран открыт', async (_, refusal) => {
    const kit = kitOf();
    kit.ucs.answer(GetMyAnswerUcDef, refusal);

    const screen = await open(kit);

    expect(screen.view().status).toBe('ready');
    expect(caseOf(screen)).toBeUndefined();
  });

  test('прочий отказ чтения — экран задач отвечает этим отказом', async () => {
    const kit = kitOf();
    kit.ucs.answer(GetMyAnswerUcDef, refuse(CoreErrors.SERVER_INTERNAL.make()));

    const screen = await open(kit);

    expect(screen.view().status).toBe('refused');
  });

  test('refs не по схеме вида — задачи нет, анкету не читают', async () => {
    const kit = kitOf({ kind: CURRENT.kind, refs: { courseId: COURSE_ID } });

    expect(caseOf(await open(kit))).toBeUndefined();
    expect(callsOf(kit, 'getMyAnswer')).toEqual([]);
  });
});

describe('начатая анкета в «На мне» — варианты', () => {
  test.each(KINDS)(
    '«Продолжить» дела вида $kind — анкета на первом вопросе без ответа',
    async ({ kind, plug, refs }) => {
      const screen = await open(kitOf({ kind, refs }));

      expect(await act(screen, `${plug}.continue`)).toEqual(
        movedTo('questionnaire', { questionnaireId: QUESTIONNAIRE_ID }),
      );
    },
  );

  test('«Прервать» — сначала подтверждение; «Да» — анкета закрыта, задача ушла', async () => {
    const kit = kitOf();
    const screen = await open(kit);

    expect(await act(screen, ABANDON)).toMatchObject({ kind: 'confirm' });
    expect(callsOf(kit, 'abandonCourseQuestionnaire')).toEqual([]);

    expect(await act(screen, ABANDON, true)).toEqual({
      ...{ kind: 'stayed', revision: 2 },
    });
    expect(callsOf(kit, 'abandonCourseQuestionnaire')).toEqual([
      { questionnaireId: QUESTIONNAIRE_ID },
    ]);
    expect(caseOf(screen)).toBeUndefined();
  });

  test('«Прервать», polis молчит — просьба повторить, задача на месте', async () => {
    const kit = kitOf();
    kit.ucs.answer(AbandonCourseQuestionnaireUcDef, REFUSALS.silent());
    const screen = await open(kit);

    expect(await act(screen, ABANDON, true)).toMatchObject({
      ...{ kind: 'stayed', note: NOT_NOW },
    });
    expect(caseOf(screen)).toBeDefined();
  });

  test('«Прервать» законченную — заметка «задача ушла»', async () => {
    const kit = kitOf();
    kit.ucs.answer(AbandonCourseQuestionnaireUcDef, REFUSALS.notAbandonable());
    const screen = await open(kit);

    expect(await act(screen, ABANDON, true)).toEqual({
      ...{ kind: 'stayed', revision: 2 },
      note: 'ℹ️ Анкета уже завершена или прервана — задача ушла.',
    });
  });
});
