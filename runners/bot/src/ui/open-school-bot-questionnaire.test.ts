import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import {
  RemindCourseQuestionnairesJobDef,
  WishModuleDef,
} from '@o-scl/domain/wish/contract';
import { QuestionnaireScreenDef } from '@o-scl/ui';
import { expectOk } from 'dmg-core/testing';
import { OpenSchoolWorld } from '../../tests/helpers/open-school-world';
import type {
  SchoolPerson,
  SchoolWorld,
} from '../../tests/helpers/open-school-world.types';
import { Wisher } from '../../tests/helpers/wisher';

// Анкета в беседе, как её видит и нажимает человек: доставка и ссылка
// напоминания, правка одного сообщения, защита от повтора, отметки, `/cancel` и
// `/help`, форма клавиатуры на живом Def. Граница: путь от «Хочу» до «Готово» —
// `tests/e2e/wish-questionnaire.e2e.test.ts`; тексты — `questionnaire.view.test.ts`;
// ветки кода — `questionnaire.scode.test.ts`.

const COURSE_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const COURSE_CARD = 'Тест. Курс';
const DAY = 24 * 60 * 60 * 1000;

const MENU_BUTTON = '🏫 Школа';
const CONTINUE_LINK = '▶️ Продолжить анкету';
const NEXT = 'След. ▶️';
const ABANDON = '⏹ Прервать анкету';

/** Подсказка есть: справка без неё ничего не говорит. */
const hintOf = (hint: string | undefined): string => {
  if (hint === undefined || hint === '') throw new Error('hint не задан');
  return hint;
};

describe('анкета в беседе', () => {
  let world: SchoolWorld;
  let person: SchoolPerson;
  let askedId: string;

  /** Марина нажала «Хочу» и «Начать»: открыт первый вопрос. */
  beforeEach(async () => {
    world = await OpenSchoolWorld.create('questionnaire-chat');
    person = world.person('marina');
    await person.say('/start');
    await person.press('📖 Курсы');
    for (let step = 0; !person.place().text.includes(COURSE_CARD); step += 1) {
      if (step === 8) throw new Error(`карточка «${COURSE_CARD}» не найдена`);
      await person.press('След. курс ▶️');
    }
    await person.press('🎓 Хочу пройти курс');
    await person.press('▶️ Начать анкету');
    const wisher = new Wisher(world.core.app, person, COURSE_ID);
    askedId = (await wisher.open()) ?? '';
  });

  afterEach(async () => {
    await world.cleanup();
  });

  /** Что записано в анкете. */
  const said = async () => {
    const wisher = new Wisher(world.core.app, person, COURSE_ID);
    return (await wisher.questionnaire(askedId)).said;
  };

  test('сутки молчания — «продолжим»: курс, сколько осталось и одна ссылка; она открывает вопрос', async () => {
    await person.press('1');
    const question = person.place().text;
    const before = person.lines().length;

    world.core.setNow(world.core.now() + DAY);
    const { app } = world.core;
    expectOk(await app.runJob(WishModuleDef, RemindCourseQuestionnairesJobDef));
    await world.settled();

    expect(person.lines()).toHaveLength(before + 1);
    expect(person.last().text).toStartWith('⏳ Анкета по курсу «Тест. Курс');
    expect(person.last().text).toContain('осталось вопросов: 2.');
    expect(
      person
        .last()
        .keyboard.flat()
        .map(({ text }) => text),
    ).toEqual([CONTINUE_LINK]);

    await person.pressIn(person.last().text, CONTINUE_LINK);

    expect(person.place().text).toBe(question);
  });

  test('одно нажатие — один ответ, то же сообщение правится на следующий вопрос', async () => {
    const { message_id } = person.place();
    // На открытом вопросе ни «Назад», ни меню: выход — «Прервать»
    expect(person.labels()).toEqual(['1', '2', '3', ABANDON]);

    await person.press('1');

    expect(OpenSchoolWorld.calls(world, person).at(-1)).toMatchObject({
      method: 'editMessageText',
      params: { chat_id: person.data.telegram, message_id },
    });
    expect(person.place().text).toContain('Вопрос 2 из 3');
    expect(await said()).toEqual({
      experience_level: { options: ['novice'] },
    });
  });

  test('вопрос словами: кнопки «Ответить» нет, ответ — сообщением', async () => {
    await person.press('1');
    expect(person.place().text).toContain('Напиши ответ сообщением.');
    expect(person.labels()).not.toContain('✍️ Ответить');

    await person.say('Люблю JavaScript');

    expect(person.place().text).toContain('Вопрос 3 из 3');
    expect(await said()).toMatchObject({
      goal_text: { words: 'Люблю JavaScript' },
    });
  });

  test('повтор старой кнопки не меняет ответ', async () => {
    const line = person.place();
    const stale = OpenSchoolWorld.buttonData(line, '1');
    await person.press('2');

    await OpenSchoolWorld.tap(world, person, stale, line.message_id);

    expect(await said()).toEqual({
      experience_level: { options: ['middle'] },
    });
  });

  test('отметки правят то же сообщение и не пишутся, «След.» пишет их одним ответом', async () => {
    await person.press('1');
    await person.say('Люблю JavaScript');
    const { message_id, text } = person.place();

    await person.press('1');
    expect(person.labels()).toContain('1✓');
    expect(person.place().text).not.toBe(text);
    await person.press('1✓');
    expect(person.place()).toMatchObject({ message_id, text });

    await person.press('2');
    await person.press('1');
    expect(person.labels()).toEqual(expect.arrayContaining(['1✓', '2✓']));
    expect(person.labels()).not.toContain('Назад');
    expect(await said()).not.toHaveProperty('study_format');

    await person.press(NEXT);

    expect(await said()).toMatchObject({
      study_format: { options: ['evening', 'weekend'] },
    });
  });

  test('/cancel не отменяет анкету и не уводит в меню', async () => {
    await person.say('/cancel');

    expect(person.labels()).not.toContain(MENU_BUTTON);
    expect(person.place().text).toContain('Вопрос 1 из 3');
  });

  test('/help на первом вопросе — подсказки экрана и доступных действий, скрытых нет', async () => {
    await person.say('/help');

    const help = person.last().text;
    const { actions, hint } = QuestionnaireScreenDef;
    for (const shown of [hint, actions.pick.hint, actions.abandon.hint]) {
      expect(help).toContain(hintOf(shown));
    }
    const { mark, next, prev, keep, skip, begin, finish, complete } = actions;
    const unavailable = [mark, next, prev, keep, skip, begin, finish, complete];
    for (const hidden of unavailable) {
      expect(help).not.toContain(hintOf(hidden.hint));
    }
  });
});
