import { describe, expect, test } from 'bun:test';
import { GetCourseUcDef } from '@o-scl/domain/course/contract';
import {
  AbandonUcDef,
  GetRespondentViewUcDef,
  QUESTIONNAIRE_TASK_KINDS,
  QuestionnaireErrors,
} from '@o-scl/domain/questionnaire/contract';
import { movedTo, TaskCaseHost } from '@o-scl/fe-app/testing';
import { CoursesUiModuleDef, MyTasksScreenDef } from '@o-scl/ui';
import { CoreErrors, type DomainError, ErrorDef, err, ok } from 'dmg-core';
import type { DataOf } from 'dmg-ui';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import { questionnaireCodes } from '../questionnaire-codes';

// Начатая анкета в «Моих задачах» (вклад анкет в место «вид дела»): показ —
// анкета в работе (`getRespondentView`: сколько вопросов осталось) и курс
// (`getCourse`; курса нет или отказ — без курса). Дело о себе: `take` пуст —
// «о ком» и «Ждёт» у сервиса нет. Дела нет — анкета не в работе или без
// вопроса, её нет или она не этому респонденту, `refs` не по схеме; прочий
// отказ чтения — дефект. «Продолжить» — переход на анкету без UC,
// «Прервать» — подтверждение и `abandon` без заметки; отказ «уже не в
// работе» — заметка. Хозяин места — подставной (`TaskCaseHost`).

const RESPONDENT = '00000000-0000-4000-8000-0000000a0201';
const QUESTIONNAIRE = '00000000-0000-4000-8000-0000000e0001';
const COURSE = {
  courseId: '00000000-0000-4000-8000-0000000d0001',
  title: 'JavaScript с нуля',
} as const;
const REFS = {
  questionnaireId: QUESTIONNAIRE,
  courseId: COURSE.courseId,
} as const;
const WISH_PENDING =
  'Пока она не завершена, твоё желание пройти курс не записано: приглашение на набор придёт только после анкеты.';

const trace = requestTrace('r-act');

type Status = 'in_progress' | 'completed' | 'abandoned';

const refuse = (error: DomainError) => err(ErrorDef.serialize(error));

/**
 * Анкета мира: статус и текущий вопрос 8 из 10 (у анкеты в работе), курс —
 * `getCourse`; `abandon` — как домен: в работе — прервана, завершённая —
 * `NOT_ACTIVE`.
 */
const kitOf = ({
  status = 'in_progress' as Status,
  refs = REFS as Readonly<Record<string, string>>,
} = {}) => {
  const kit = new RuntimeKit(
    TaskCaseHost.codes(
      { kind: QUESTIONNAIRE_TASK_KINDS.complete, refs },
      questionnaireCodes(),
      [CoursesUiModuleDef],
    ),
  );
  let current = status;
  kit.ucs.answer(GetRespondentViewUcDef, () =>
    ok({
      questionnaireId: QUESTIONNAIRE,
      kind: 'standard',
      status: current,
      ...(current === 'in_progress'
        ? {
            question: {
              code: 'q',
              kind: 'single',
              text: 'Какой у тебя опыт?',
              options: [],
              index: 8,
              total: 10,
            },
          }
        : {}),
    }),
  );
  kit.ucs.answer(GetCourseUcDef, () =>
    ok({ uuid: COURSE.courseId, title: COURSE.title } as never),
  );
  kit.ucs.answer(AbandonUcDef, () => {
    if (current === 'completed') {
      return refuse(QuestionnaireErrors.NOT_ACTIVE.make());
    }
    current = 'abandoned';
    return ok({});
  });
  return kit;
};

const open = (kit: RuntimeKit) =>
  kit.runtime.open(
    MyTasksScreenDef.at({}),
    RuntimeKit.options({ subject: { uuid: RESPONDENT, hasRole: () => false } }),
  );

type Opened = Awaited<ReturnType<typeof open>>;

const cardOf = (screen: Opened) =>
  (screen.view().data as DataOf<typeof MyTasksScreenDef>).card;

/** Сообщения сырых бросков кода экрана: отказ экрана — бросок вклада, не любой. */
const faultsOf = (kit: RuntimeKit) =>
  kit.faults.map(({ error }) => (error as Error).message);

const callsOf = (kit: RuntimeKit, uc: string) =>
  kit.ucs.calls.filter((call) => call.uc === uc).map((call) => call.input);

const act = (
  screen: Opened,
  variant: 'continue' | 'abandon',
  confirmed?: true,
) =>
  screen.act({
    action: `questionnaireTask.${variant}`,
    revision: 1,
    trace,
    ...(confirmed === undefined ? {} : { confirmed }),
  });

describe('начатая анкета в «Моих задачах» — показ', () => {
  test('анкета в работе: «что случилось», анкета курса с пояснением, курс, сколько осталось; варианты «подпись — что будет»; дело о себе — take пуст', async () => {
    const kit = kitOf();

    const screen = await open(kit);

    expect(cardOf(screen)).toEqual({
      kind: 'case',
      case: {
        plug: 'questionnaireTask',
        key: QUESTIONNAIRE_TASK_KINDS.complete,
        texts: {
          title: '📝 Завершить анкету',
          lines: [
            `Анкета по курсу «${COURSE.title}» не закончена. ${WISH_PENDING}`,
            `📚 Курс: ${COURSE.title}`,
            '❓ Осталось вопросов: 3 из 10',
          ],
        },
        variants: [
          {
            action: 'questionnaireTask.continue',
            label: '▶️ Продолжить анкету',
            effect: 'откроется следующий вопрос, ответы сохранены',
          },
          {
            action: 'questionnaireTask.abandon',
            label: '⏹ Прервать анкету',
            effect:
              'желание не запишется; начать заново можно с карточки курса',
          },
        ],
        given: { refs: REFS },
        take: {},
        data: {
          questionnaireId: QUESTIONNAIRE,
          about: `Анкета по курсу «${COURSE.title}»`,
          courseLine: `📚 Курс: ${COURSE.title}`,
          remaining: 3,
          total: 10,
        },
      },
    });
    expect(callsOf(kit, 'getRespondentView')).toEqual([
      { questionnaireId: QUESTIONNAIRE },
    ]);
    expect(callsOf(kit, 'getCourse')).toEqual([{ courseId: COURSE.courseId }]);
  });

  test('курса в refs нет — без курса, курс не читается', async () => {
    const kit = kitOf({ refs: { questionnaireId: QUESTIONNAIRE } });

    const screen = await open(kit);

    expect(cardOf(screen)).toMatchObject({
      case: {
        texts: {
          lines: [
            `Анкета не закончена. ${WISH_PENDING}`,
            '❓ Осталось вопросов: 3 из 10',
          ],
        },
      },
    });
    expect(callsOf(kit, 'getCourse')).toEqual([]);
  });

  test('отказ чтения курса — без курса, показ есть', async () => {
    const kit = kitOf();
    kit.ucs.answer(GetCourseUcDef, refuse(CoreErrors.SERVER_INTERNAL.make()));

    const screen = await open(kit);

    expect(cardOf(screen)).toMatchObject({
      case: { data: { about: 'Анкета', courseLine: '' } },
    });
  });

  test.each(['completed', 'abandoned'] as const)(
    'анкета %s — дела нет: карточки нет, экран открыт',
    async (status) => {
      const screen = await open(kitOf({ status }));

      expect(screen.view().status).toBe('ready');
      expect(cardOf(screen)).toBeUndefined();
    },
  );

  test('анкета в работе без текущего вопроса — дела нет', async () => {
    const kit = kitOf();
    kit.ucs.answer(GetRespondentViewUcDef, () =>
      ok({
        questionnaireId: QUESTIONNAIRE,
        kind: 'standard',
        status: 'in_progress',
      }),
    );

    const screen = await open(kit);

    expect(cardOf(screen)).toBeUndefined();
  });

  test.each<{ error: DomainError }>([
    {
      error: QuestionnaireErrors.NOT_FOUND.make({
        questionnaireId: QUESTIONNAIRE,
      }),
    },
    {
      error: CoreErrors.ACCESS_DENIED.make({
        rule: 'isRespondent',
        denyMessage: 'Анкета не твоя',
      }),
    },
    { error: CoreErrors.UNAUTHORIZED.make({ callerKind: 'guest' }) },
  ])(
    'отказ чтения анкеты $error.code — дела нет: карточки нет, экран открыт',
    async ({ error }) => {
      const kit = kitOf();
      kit.ucs.answer(GetRespondentViewUcDef, refuse(error));

      const screen = await open(kit);

      expect(screen.view().status).toBe('ready');
      expect(cardOf(screen)).toBeUndefined();
    },
  );

  test('прочий отказ чтения анкеты — дефект: экран задач отказывает целиком', async () => {
    const kit = kitOf();
    kit.ucs.answer(
      GetRespondentViewUcDef,
      refuse(CoreErrors.SERVER_INTERNAL.make()),
    );

    const screen = await open(kit);

    expect(screen.view().status).toBe('refused');
    expect(faultsOf(kit)).toEqual([
      'questionnaireTask: отказ чтения анкеты SERVER_INTERNAL',
    ]);
  });

  test('refs не по схеме вида — дела нет, анкету не читают', async () => {
    const kit = kitOf({ refs: { courseId: COURSE.courseId } });

    const screen = await open(kit);

    expect(cardOf(screen)).toBeUndefined();
    expect(callsOf(kit, 'getRespondentView')).toEqual([]);
  });
});

describe('начатая анкета в «Моих задачах» — варианты', () => {
  test('«Продолжить» — анкета на текущем вопросе, UC не вызван', async () => {
    const kit = kitOf();
    const screen = await open(kit);

    const outcome = await act(screen, 'continue');

    expect(outcome).toEqual(
      movedTo('questionnaire', { questionnaireId: QUESTIONNAIRE }),
    );
    expect(callsOf(kit, 'abandon')).toEqual([]);
  });

  test('«Прервать» — сначала подтверждение; «Да» — abandon с анкетой, экран на месте без заметки, дело ушло', async () => {
    const kit = kitOf();
    const screen = await open(kit);

    expect(await act(screen, 'abandon')).toMatchObject({ kind: 'confirm' });
    expect(callsOf(kit, 'abandon')).toEqual([]);

    const outcome = await act(screen, 'abandon', true);

    expect(callsOf(kit, 'abandon')).toEqual([
      { questionnaireId: QUESTIONNAIRE },
    ]);
    expect(outcome).toEqual({ kind: 'stayed', revision: 2 });
    expect(cardOf(screen)).toBeUndefined();
  });

  test('«Прервать» завершённую анкету (NOT_ACTIVE) — заметка «дело ушло»', async () => {
    const kit = kitOf();
    kit.ucs.answer(AbandonUcDef, refuse(QuestionnaireErrors.NOT_ACTIVE.make()));
    const screen = await open(kit);

    const outcome = await act(screen, 'abandon', true);

    expect(outcome).toEqual({
      kind: 'stayed',
      revision: 2,
      note: 'ℹ️ Анкета уже завершена или прервана — дело ушло.',
    });
  });
});
