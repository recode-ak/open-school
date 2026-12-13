import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import {
  GetQuestionnairesByUserUcDef,
  GetQuestionnaireUcDef,
  GetRespondentViewUcDef,
  LikertQuestionPoolSchema,
  QuestionnaireEvents,
  QuestionnaireModuleDef,
  QuestionnairePoolSchema,
  SendLikertInviteUcDef,
  StartQuestionnaireUcDef,
} from '@o-scl/domain/questionnaire/contract';
import { QuestionnaireScreenDef } from '@o-scl/ui';
import { type AnyEventDef, type OperationRef, SystemCaller } from 'dmg-core';
import { expectOk, testTrace } from 'dmg-core/testing';
import * as v from 'valibot';
import { envelopeOf } from '../../tests/helpers/envelope-of';
import {
  type UiChatPerson,
  UiChatWorld,
} from '../../tests/helpers/ui-chat-world';
import { waitUntil } from '../../tests/helpers/wait-until';

// Анкета в беседе: мир `core-education` на боевой сборке, респондент — Марина
// (1007). Анкету создаёт домен, вход на экран — ссылка уведомления (путь от
// «Хочу» в карточке курса — `tests/e2e/wish-questionnaire.e2e.test.ts`).
// Тексты экранов — `questionnaire.view.test.ts`, ветки кода —
// `questionnaire.scode.test.ts`; здесь — что видит и нажимает человек: доставка
// и ссылки уведомлений, правка одного сообщения, защита от повтора, ввод по
// виду вопроса (варианты — кнопки-цифры), исходы, `/cancel` и `/help`, форма
// клавиатуры на живом Def.

const MARINA_TG = 1007;
const MARINA_UUID = '77777777-7777-4777-8777-777777777777';
const COURSE_ID = 'fafafafa-baba-4aba-8aba-babababababa';
const COURSE_TITLE = 'Основы программирования';

const FROM: OperationRef = { kind: 'useCase', module: 'probe', name: 'probe' };

/** Ожидание «ничего не придёт» — у подставного Telegram нет события «тишина». */
const QUIET_MS = 200;

const MENU_BUTTON = '🏫 Школа';
/** Ссылка приглашения — подпись экрана анкеты. */
const LINK = QuestionnaireScreenDef.label;
/** Ссылка напоминания «Продолжим анкету» — своя подпись: что сделать. */
const CONTINUE_LINK = '▶️ Продолжить анкету';

const choice = (
  questionCode: string,
  question: string,
  answers: [string, string][],
  multiple = false,
) => ({
  question,
  questionCode,
  type: 'choice' as const,
  multiple,
  answers: answers.map(([answerCode, answer]) => ({ answerCode, answer })),
});

const YES_NO: [string, string][] = [
  ['yes', 'Да'],
  ['no', 'Нет'],
];

const TOPICS: [string, string][] = [
  ['fe', 'Фронтенд'],
  ['be', 'Бэкенд'],
  ['ops', 'DevOps'],
];

const poolOf = (questions: unknown[], extra: Record<string, unknown> = {}) =>
  v.parse(QuestionnairePoolSchema, {
    inviteText: 'Приглашаем пройти короткий опрос',
    questions,
    ...extra,
  });

/** Три одиночных вопроса с одними и теми же кодами ответов: повтор нажатия записал бы ответ на следующий. */
const SINGLES = () =>
  poolOf([
    choice('q1', 'Любишь JavaScript?', YES_NO),
    choice('q2', 'Любишь TypeScript?', YES_NO),
    choice('q3', 'Любишь Bun?', YES_NO),
  ]);

const MULTI_FIRST = () =>
  poolOf([
    choice('q1', 'Что интересно?', TOPICS, true),
    choice('q2', 'Любишь JavaScript?', YES_NO),
  ]);

const TEXT_FIRST = () =>
  poolOf([
    { question: 'Расскажи о себе', questionCode: 'q1', type: 'text' },
    choice('q2', 'Любишь JavaScript?', YES_NO),
  ]);

const ONE = () =>
  poolOf([choice('q1', 'Любишь JavaScript?', YES_NO)], {
    completionText: 'Спасибо, что ответил!',
  });

const LIKERT = () =>
  v.parse(LikertQuestionPoolSchema, {
    inviteText: 'Оцени работу коллеги, пожалуйста',
    whyText: 'Это помогает ему расти',
    questions: ['Пишет код чисто', 'Думает алгоритмами'].map(
      (question, index) => ({
        questionCode: `m${index + 1}`,
        question,
        likertMapping: {
          category: 'professional_skills',
          subcategory: index === 0 ? 'work_quality' : 'algorithmic_thinking',
          weight: 1,
        },
      }),
    ),
  });

/** Подсказка есть: справка без неё ничего не говорит. */
const hintOf = (hint: string | undefined): string => {
  if (hint === undefined || hint === '') throw new Error('hint не задан');
  return hint;
};

const PREV = '◀️ Пред.';
const ABANDON = '⏹ Прервать анкету';
const BACK_BUTTON = 'Назад';

describe('анкета в беседе', () => {
  let world: UiChatWorld;
  let person: UiChatPerson;

  beforeEach(async () => {
    world = await UiChatWorld.create('questionnaire-chat');
    person = world.person(MARINA_TG);
  });

  afterEach(async () => {
    await world.cleanup();
  });

  const respondent = () => world.app.userByTelegramId(MARINA_TG);

  /** Стандартная анкета за Марину — как её создаёт владелец (желание). */
  const startStandard = async (
    pool: ReturnType<typeof SINGLES>,
  ): Promise<string> => {
    const created = expectOk(
      await world.app.apiApp.dispatch(
        QuestionnaireModuleDef,
        StartQuestionnaireUcDef.command({
          pool,
          ownerInfo: { courseId: COURSE_ID },
        }),
        new SystemCaller(FROM, await respondent()),
        testTrace(),
      ),
    );
    return created.questionnaireId;
  };

  /** Приглашение Лайкерта: анкета создаётся, событие `invited` доходит до бота. */
  const inviteLikert = async (): Promise<string> => {
    expectOk(
      await world.app.apiApp.dispatch(
        QuestionnaireModuleDef,
        SendLikertInviteUcDef.command({
          pool: LIKERT(),
          ownerInfo: { context: 'module_completed' },
        }),
        new SystemCaller(FROM, await respondent()),
        testTrace(),
      ),
    );
    const list = expectOk(
      await world.app.apiApp.dispatch(
        QuestionnaireModuleDef,
        GetQuestionnairesByUserUcDef.command({
          userId: MARINA_UUID,
          kind: 'likert',
        }),
        await respondent(),
        testTrace(),
      ),
    );
    const invited = list.at(0);
    if (invited === undefined) throw new Error('Лайкерт-анкеты нет');
    await waitUntil(() => person.lines().length > 0);
    return invited.uuid;
  };

  /** Событие домена в шину приложения конвертом — как его доставила бы шина. */
  const publish = <E extends AnyEventDef>(
    event: E,
    payload: v.InferInput<E['payload']>,
  ): void => {
    world.app.eventBus.publish(
      envelopeOf(event, v.parse(event.payload, payload) as never, {
        eventId: crypto.randomUUID(),
        occurredAt: Date.now(),
        aggregateId: crypto.randomUUID(),
      }),
    );
  };

  const eventPayload = (questionnaireId: string) => ({
    questionnaireId,
    respondentId: MARINA_UUID,
    kind: 'standard' as const,
    ownerInfo: { courseId: COURSE_ID },
  });

  /** Напоминание «продолжим» и вход по ссылке: экран открыт на текущем вопросе. */
  const openByLink = async (questionnaireId: string): Promise<void> => {
    const before = person.lines().length;
    publish(QuestionnaireEvents.continueInvite, eventPayload(questionnaireId));
    await waitUntil(() => person.lines().length > before);
    await person.press(CONTINUE_LINK);
  };

  /** Что домен считает текущим для Марины. */
  const viewOf = async (questionnaireId: string) =>
    expectOk(
      await world.app.apiApp.dispatch(
        QuestionnaireModuleDef,
        GetRespondentViewUcDef.command({ questionnaireId }),
        await respondent(),
        testTrace(),
      ),
    );

  const statusOf = async (questionnaireId: string) =>
    expectOk(
      await world.app.apiApp.dispatch(
        QuestionnaireModuleDef,
        GetQuestionnaireUcDef.command({ questionnaireId }),
        await respondent(),
        testTrace(),
      ),
    ).status;

  /** Кнопка живого места по подписи: её данные нажатия и сообщение. */
  const buttonOf = (label: string) => {
    const line = person.place();
    const button = line.keyboard.flat().find((one) => one.text === label);
    if (button === undefined || !('callback_data' in button)) {
      throw new Error(`нет кнопки «${label}»`);
    }
    return { line, data: button.callback_data };
  };

  /** Любое сообщение чата с этим текстом. */
  const said = (words: string): boolean =>
    person.lines().some((line) => line.text.includes(words));

  describe('уведомления', () => {
    test('«продолжим»: одно сообщение с курсом и числом вопросов, одна ссылка на анкету, кнопки «Прервать» нет; ссылка открывает «Вопрос»', async () => {
      const id = await startStandard(SINGLES());

      publish(QuestionnaireEvents.continueInvite, eventPayload(id));
      await waitUntil(() => person.lines().length > 0);
      await Bun.sleep(QUIET_MS);

      expect(person.lines()).toHaveLength(1);
      expect(person.place().text).toBe(
        `⏳ Анкета по курсу «${COURSE_TITLE}» не закончена — осталось вопросов: 3. Ответы сохранены, продолжишь с того же места. Приглашение придёт на следующий набор после того, как анкета будет заполнена.`,
      );
      expect(person.labels()).toEqual([CONTINUE_LINK]);

      await person.press(CONTINUE_LINK);

      expect(person.place().text).toContain('Любишь JavaScript?');
      expect((await viewOf(id)).question?.index).toBe(1);
      expect(person.labels()).toEqual(
        expect.arrayContaining(['1', '2', ABANDON]),
      );
    });
  });

  describe('вопрос с выбором', () => {
    test('одиночный: одно нажатие — один ответ, то же сообщение правится на следующий вопрос', async () => {
      const id = await startStandard(SINGLES());
      await openByLink(id);
      const question = person.place();

      await person.press('1');

      expect(person.calls().at(-1)).toEqual(
        expect.objectContaining({
          method: 'editMessageText',
          params: expect.objectContaining({
            chat_id: MARINA_TG,
            message_id: question.message_id,
          }),
        }),
      );
      expect(person.place().text).toContain('Любишь TypeScript?');
      expect((await viewOf(id)).question?.index).toBe(2);
    });

    test('повтор нажатия на прошлый вопрос не пишет второй ответ (у вопросов одни коды ответов)', async () => {
      const id = await startStandard(SINGLES());
      await openByLink(id);
      const stale = buttonOf('1');
      await person.press('1');

      await world.receivePress(MARINA_TG, stale.data, stale.line.message_id);

      expect((await viewOf(id)).question?.index).toBe(2);
    });

    test('множественный: отметка и снятие правят то же сообщение без ответа (цифра «✓» и «[x]» в тексте), «След.» пишет один ответ и открывает следующий вопрос', async () => {
      const id = await startStandard(MULTI_FIRST());
      await openByLink(id);
      const question = person.place();
      const unmarked = person.place().text;

      await person.press('1');
      expect(person.labels()).toContain('1✓');
      expect(person.place().text).not.toBe(unmarked);
      expect(person.place().message_id).toBe(question.message_id);

      await person.press('1✓');
      expect(person.labels()).toContain('1');
      expect(person.labels()).not.toContain('1✓');
      expect(person.place().text).toBe(unmarked);

      await person.press('2');
      await person.press('1');
      expect((await viewOf(id)).question?.index).toBe(1);
      expect(person.labels()).toEqual(
        expect.arrayContaining(['1✓', '2✓', '3']),
      );

      await person.press('След. ▶️');

      expect(person.place().text).toContain('Вопрос 2 из 2');
      expect((await viewOf(id)).question?.index).toBe(2);
    });

    test('автокнопки «Назад» на «Вопросе» нет: ни сразу, ни после серии отметок', async () => {
      const id = await startStandard(MULTI_FIRST());
      await person.say('/start');
      await openByLink(id);
      expect(person.labels()).not.toContain(BACK_BUTTON);

      await person.press('1');
      await person.press('2');

      expect(person.labels()).not.toContain(BACK_BUTTON);
      expect(person.labels()).not.toContain(MENU_BUTTON);
    });

    test('шкала Лайкерта на живом Def — три ряда: пять цифр, «Пред.», «Прервать» отдельно', async () => {
      await inviteLikert();
      await person.press(LINK);
      await person.press('▶️ Начать');
      await person.press('4');

      expect(person.place().text).toContain('Вопрос 2 из 2');
      expect(
        person.place().keyboard.map((row) => row.map((button) => button.text)),
      ).toEqual([['1', '2', '3', '4', '5'], [PREV], [ABANDON]]);
    });
  });

  describe('текстовый вопрос', () => {
    test('«Ответить» кнопкой не предлагается, ответ — просто сообщением', async () => {
      const id = await startStandard(TEXT_FIRST());
      await openByLink(id);

      expect(person.place().text).toContain('Расскажи о себе');
      expect(person.labels()).toContain(ABANDON);
      expect(person.labels()).not.toContain('✍️ Ответить');

      await person.say('Люблю JavaScript');

      expect(person.place().text).toContain('Вопрос 2 из 2');
      expect((await viewOf(id)).question?.index).toBe(2);
    });
  });

  describe('итог и исходы', () => {
    test('последний ответ — итог с «🎓 К курсу», кнопка — заметка исхода и меню; анкета завершена', async () => {
      const id = await startStandard(ONE());
      await openByLink(id);

      await person.press('1');

      expect(person.place().text).toContain('Спасибо, что ответил!');
      expect(person.labels()).toEqual(['🎓 К курсу']);
      expect(await statusOf(id)).toBe('completed');

      await person.press('🎓 К курсу');

      expect(said('Желание пройти курс закреплено.')).toBe(true);
      expect(person.labels()).toContain(MENU_BUTTON);
    });

    test('Лайкерт: приглашение с пояснением → «Начать» → шкала → итог', async () => {
      const id = await inviteLikert();
      expect(person.lines()).toHaveLength(1);
      expect(person.labels()).toEqual([LINK]);

      await person.press(LINK);

      expect(person.place().text).toContain('Оцени работу коллеги, пожалуйста');
      expect(person.place().text).toContain('Это помогает ему расти');
      expect(person.labels()).toEqual(
        expect.arrayContaining(['▶️ Начать', '⏭️ Пропустить']),
      );

      await person.press('▶️ Начать');
      expect(person.place().text).toContain('Вопрос 1 из 2');
      expect(person.place().text).toContain('Пишет код чисто');
      await person.press('4');
      expect(person.place().text).toContain('Вопрос 2 из 2');
      await person.press('3');

      expect(person.labels()).toEqual(['🎓 К курсу']);
      expect(await statusOf(id)).toBe('completed');
    });

    test('Лайкерт: «Пропустить» с подтверждением — заметка «пропущена» и меню', async () => {
      const id = await inviteLikert();
      await person.press(LINK);

      await person.press('⏭️ Пропустить');
      expect(person.place().text).toContain('Пропустить');
      expect(person.labels()).toEqual(['Да', 'Нет']);
      expect(await statusOf(id)).toBe('invited');

      await person.press('Да');
      await Bun.sleep(QUIET_MS);

      expect(said('Приглашение закрыто.')).toBe(true);
      expect(said('⏭️ Анкета пропущена')).toBe(true);
      expect(person.labels()).toContain(MENU_BUTTON);
      expect(await statusOf(id)).toBe('abandoned');
    });
  });

  describe('команды беседы', () => {
    test('/cancel на «Вопросе» ничего не отменяет и не уводит в меню: вопрос остаётся на месте', async () => {
      const id = await startStandard(SINGLES());
      await openByLink(id);

      await person.say('/cancel');

      expect(person.labels()).not.toContain(MENU_BUTTON);
      expect((await viewOf(id)).question?.index).toBe(1);
    });

    test('/help на «Вопросе» — справка экрана: подсказка экрана и доступных действий, скрытых нет (на первом вопросе нет ни «Пред.», ни «След. (оставить, keep)», ни «Пропустить»)', async () => {
      const id = await startStandard(SINGLES());
      await openByLink(id);

      await person.say('/help');

      const help = person.lines().at(-1)?.text ?? '';
      expect(help).toContain(hintOf(QuestionnaireScreenDef.hint));
      expect(help).toContain(hintOf(QuestionnaireScreenDef.actions.pick.hint));
      expect(help).toContain(
        hintOf(QuestionnaireScreenDef.actions.abandon.hint),
      );
      for (const hidden of [
        'mark',
        'next',
        'prev',
        'keep',
        'skip',
        'begin',
        'finish',
      ] as const) {
        expect(help).not.toContain(
          hintOf(QuestionnaireScreenDef.actions[hidden].hint),
        );
      }
    });
  });
});
