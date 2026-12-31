import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { TEST_SCHOOL } from '@o-scl/assembly';
import { SCHOOL_APP } from '@o-scl/domain/projects/contract';
import {
  ListRoundsUcDef,
  OpenRoundUcDef,
  QuestionnairesModuleDef,
  SaveAnswerUcDef,
} from '@o-scl/domain/questionnaires/contract';
import {
  COURSE_QUESTIONNAIRE_TASK_KINDS,
  COURSE_ROUND_PART,
  CourseRound,
  RemindCourseQuestionnairesJobDef,
  WishModuleDef,
} from '@o-scl/domain/wish/contract';
import { pastCoursePools, WishAr } from '@o-scl/domain/wish/testing';
import { SystemCaller } from 'dmg-core';
import { expectOk, testTrace, testUuid } from 'dmg-core/testing';
import { OpenSchoolWorld } from '../helpers/open-school-world';
import type {
  SchoolPerson,
  SchoolWorld,
} from '../helpers/open-school-world.types';
import { Wisher } from '../helpers/wisher';
import { CORE_EDUCATION_WORLD, type WorldDefinition } from '../worlds';

// Настоящая анкета курса «Fullstack JS» в беседе: оба пути, город и «Другое»
// словами, смена ветки; и анкета, начатая с прежними вопросами до переноса в
// polis. Ответы той и другой читает ментор из заявки.
// Граница: вход, перерыв и отказ от анкеты — `wish-questionnaire.e2e.test.ts`;
// настоящий перенос — `scripts/rounds-move-school.test.ts`.

const COURSE = '29adc3be-873e-47ec-aa30-61f5e6e25d4e';
const CARD = 'Fullstack JS';
/** Модуль потока, куда просится гость: курс его включает. */
const MODULE = 'a0a0a0a0-a0a0-a0a0-a0a0-a0a0a0a0a0a0';

const WORLD: WorldDefinition = {
  ...CORE_EDUCATION_WORLD,
  name: 'fullstack-questionnaire',
  courses: CORE_EDUCATION_WORLD.courses?.map((course) =>
    course.uuid === COURSE
      ? {
          key: course.key,
          uuid: COURSE,
          title: CARD,
          description: 'Курс с анкетой.',
          authorKey: 'dev',
          moduleIds: [MODULE],
          phases: [{ title: 'Основы', fromModuleId: MODULE }],
        }
      : course,
  ),
};

type Questions = ConstructorParameters<typeof CourseRound>[0]['questions'];

/** Круг открывает школа, а не человек. */
const BY_APP = new SystemCaller({
  kind: 'useCase',
  module: 'test',
  name: 'test',
});

const WANT = '🎓 Хочу пройти курс';
const MY_WISH = '🎯 Моё желание';
const BEGIN = '▶️ Начать анкету';
const RESUME = '▶️ Продолжить анкету';
const PREV = '◀️ Пред.';
const NEXT = 'След. ▶️';
const SKIP = '⏭️ Пропустить';
const DONE = '✅ Готово';
const FINISHED = '✅ Анкета завершена';
const TRIM_WARNING = 'текст обрезан по лимиту мессенджера';

// Кнопки вариантов — номера по порядку пула
const NO_CODE = '1';
const LESSONS = '2';
const IN_PERSON = '1';
const MONDAY = '2';
const WEDNESDAY = '4';
const FRIDAY = '6';
const OTHER = '5';

describe('анкета «Fullstack JS» (беседа)', () => {
  let world: SchoolWorld;
  let guest: SchoolPerson;

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('fullstack-questionnaire', {
      world: WORLD,
    });
    guest = world.person('guest');
  });

  afterEach(async () => {
    await world.cleanup();
  });

  const wisher = () => new Wisher(world.core.app, guest, COURSE);

  const opened = async (): Promise<string> => {
    const askedId = await wisher().open();
    if (askedId === undefined) throw new Error('открытой анкеты нет');
    return askedId;
  };

  const saidNow = async () =>
    (await wisher().questionnaire(await opened())).said;

  const openCard = async (): Promise<void> => {
    await guest.say('/start');
    await guest.press('📖 Курсы');
    for (let step = 0; step < 8; step += 1) {
      if (guest.place().text.includes(CARD)) return;
      await guest.press('След. курс ▶️');
    }
    throw new Error('карточка курса не найдена');
  };

  /** «Хочу» → «Начать»: человек на первом вопросе. */
  const begin = async (): Promise<void> => {
    await openCard();
    await guest.press(WANT);
    await world.settled();
    expect(guest.place().text).toContain('В анкете до десяти вопросов.');
    await guest.press(BEGIN);
  };

  const pressAll = async (...labels: string[]): Promise<void> => {
    for (const label of labels) await guest.press(label);
  };

  const finish = async (): Promise<void> => {
    await guest.press(DONE);
    await world.settled();
    expect(guest.place().text).toContain(FINISHED);
    expect(await wisher().statuses()).toEqual(['confirmed']);
  };

  /** Гость просится в поток, ментор открывает из заявки его анкету. */
  const readByMentor = async (): Promise<string> => {
    await guest.say('/start');
    await pressAll('🏫 Школа', '📚 Потоки', '🔵 JS Core — Поток 2');
    await pressAll('📝 Записаться', '📝 Записаться');
    await world.settled();
    const mentor = world.person('dev');
    await mentor.pressIn('📋 Новая задача', '▶️ К задаче');
    await mentor.press('📝 Анкета');
    return mentor.last().text;
  };

  describe('нынешние вопросы', () => {
    test('проходил уроки — 9 вопросов: город и «Другое» словами, несколько дней; ментор читает всё, ни одна подпись не обрезана', async () => {
      await begin();
      expect(guest.place().text).toContain('Вопрос 1 из 8');
      await guest.press(LESSONS);
      expect(guest.place().text).toContain('Что помешало раньше?');
      expect(guest.place().text).toContain('Вопрос 2 из 9');
      await guest.press('3');
      await guest.press(IN_PERSON);
      // Чего ждут словами, видно из самой подписи
      expect(guest.place().text).toContain('напиши, в каком городе');
      await guest.say('Уральск');
      await guest.press('3');
      await pressAll(MONDAY, WEDNESDAY, NEXT);
      await pressAll('4', NEXT);
      await guest.press(OTHER);
      await guest.say('Сосед рассказал');
      expect(guest.place().text).toContain('Есть компьютер для учёбы?');
      await guest.press('1');
      await guest.say('Хочу сменить работу');
      const askedId = await opened();
      await finish();

      expect((await wisher().questionnaire(askedId)).said).toEqual({
        background: { options: ['lessons'] },
        obstacle: { options: ['nobody_to_ask'] },
        study_mode: {
          options: ['in_person'],
          clarify: { in_person: 'Уральск' },
        },
        daily_hours: { options: ['3_4'] },
        study_days: { options: ['mon', 'wed'] },
        study_time: { options: ['evening'] },
        found_us: {
          options: ['other'],
          clarify: { other: 'Сосед рассказал' },
        },
        computer: { options: ['own_laptop'] },
        goal_and_why: { words: 'Хочу сменить работу' },
      });

      const answers = await readByMentor();
      expect(answers).toContain(
        '2. Что помешало раньше?\nНе у кого было спросить',
      );
      expect(answers).toContain('Очно (напиши, в каком городе) — «Уральск»');
      expect(answers).toContain('5. В какие дни?\nПонедельник; Среда');
      expect(answers).toContain('«Хочу сменить работу»');
      expect(JSON.stringify(world.core.logs)).not.toContain(TRIM_WARNING);
    });

    test('не писал код — 8 вопросов; без города можно пропустить', async () => {
      await begin();
      await guest.press(NO_CODE);
      expect(guest.place().text).toContain('Как хочешь учиться?');
      await pressAll(IN_PERSON, SKIP);
      expect(guest.place().text).toContain('Вопрос 3 из 8');
      expect(await saidNow()).toEqual({
        background: { options: ['none'] },
        study_mode: { options: ['in_person'] },
      });
      await guest.press('1');
      await pressAll('1', NEXT);
      await pressAll('1', NEXT);
      await pressAll('1', '3');
      await guest.say('Хочу попробовать');
      await finish();
    });

    test('сменил ветку и вернулся — её ответа нет; третий день не стёр первых двух', async () => {
      await begin();
      await pressAll(LESSONS, '1');
      await pressAll(PREV, PREV, NO_CODE);
      expect(guest.place().text).toContain('Как хочешь учиться?');
      expect(await saidNow()).not.toHaveProperty('obstacle');
      await pressAll(PREV, LESSONS);
      expect(guest.place().text).toContain('Что помешало раньше?');
      expect(guest.labels().join()).not.toContain('✓');

      await pressAll('1', '2', '1');
      await pressAll(MONDAY, WEDNESDAY, NEXT, PREV, FRIDAY, NEXT);
      expect(await saidNow()).toMatchObject({
        study_days: { options: ['mon', 'wed', 'fri'] },
      });
    });
  });

  describe('начата с прежними вопросами', () => {
    const MOVED = testUuid('прежняя анкета');
    /** Первый неотвеченный прежний вопрос: отвечены шесть и «Базовый». */
    const LEFT = 'Какой день недели для тебя предпочтителен?';
    const ANSWERED = {
      how_found: { options: ['friends'] },
      interest_reason: { options: ['free'] },
      experience: { options: ['beginner'] },
      language: { options: ['js_ts'] },
      format: { options: ['offline'] },
      goals: { options: ['fullstack'] },
      intensity: { options: ['base'] },
    };

    const roundIds = async () => {
      const page = { app: SCHOOL_APP, limit: 50, offset: 0 };
      const command = ListRoundsUcDef.command(page);
      const { apiApp } = world.core.app;
      const res = await apiApp.dispatch(
        QuestionnairesModuleDef,
        command,
        BY_APP,
        testTrace(),
      );
      return expectOk(res).items.map(({ roundId }) => roundId);
    };

    /** Круг и дело, какими их положил перенос: id анкеты и вид дела — прежние. */
    const putMoved = async () => {
      const { app } = world.core;
      const by = await app.userByTelegramId(guest.data.telegram);
      const { uuid: personId } = by.user;
      const input = new CourseRound({
        ...{ roundId: testUuid('прежний круг'), askedId: MOVED },
        ...{ polisId: TEST_SCHOOL.polis.id, personId, courseId: COURSE },
        questions: pastCoursePools[COURSE].questions as Questions,
      }).input();
      const task = {
        kind: COURSE_QUESTIONNAIRE_TASK_KINDS.moved,
        text: 'Завершить анкету',
        refs: { questionnaireId: MOVED, courseId: COURSE },
      };
      const asked = input.asked.map((one) => ({ ...one, task }));
      expectOk(
        await app.apiApp.dispatch(
          QuestionnairesModuleDef,
          OpenRoundUcDef.command({ ...input, asked }),
          BY_APP,
          testTrace(),
        ),
      );
      for (const [question, said] of Object.entries(ANSWERED)) {
        const place = { askedId: MOVED, part: COURSE_ROUND_PART, question };
        expectOk(
          await app.apiApp.dispatch(
            QuestionnairesModuleDef,
            SaveAnswerUcDef.command({ ...place, said }),
            by,
            testTrace(),
          ),
        );
      }
      // У настоящего переноса дела старые, и «Новой задачи» о них нет
      await world.settled();
      return personId;
    };

    /** Прежнее желание ждёт эту анкету. */
    const putWish = async (userId: string) => {
      const { app } = world.core;
      const wish = expectOk(
        WishAr.createForCourse(
          {
            ...{ uuid: testUuid('прежнее желание'), userId, courseId: COURSE },
            roundId: testUuid('прежний круг'),
          },
          world.core.now(),
        ),
      );
      await app.wishRepo.save(wish);
    };

    /** «Готово» прежней анкеты: со своими вопросами и без второго круга. */
    const finishMoved = async () => {
      await pressAll(MONDAY, WEDNESDAY, NEXT);
      expect(guest.place().text).toContain('18-20 вечера');
      await pressAll('7', NEXT);
      expect(guest.place().text).toContain('Какие у тебя ожидания и цели?');
      await guest.say('Хочу освоить профессию');
      await finish();
      expect(await roundIds()).toEqual([testUuid('прежний круг')]);
      expect((await wisher().questionnaire(MOVED)).closed).toBeDefined();
    };

    test('«На мне» и «Моё желание» ведут на первый неотвеченный прежний вопрос; «Готово» закрепляет желание, ментор читает прежние вопросы', async () => {
      await putWish(await putMoved());

      await guest.say('/tasks');
      expect(guest.last().text).toContain('📝 Завершить анкету');
      await guest.press(RESUME);
      expect(guest.last().text).toContain(LEFT);

      await openCard();
      expect(guest.labels()).not.toContain(WANT);
      await pressAll(MY_WISH, RESUME);
      expect(guest.place().text).toContain(LEFT);

      await finishMoved();
      const answers = await readByMentor();
      expect(answers).toContain(`8. ${LEFT}\nПонедельник; Среда`);
      expect(answers).toContain('1. Как ты нашел нас?\nЧерез знакомых');
      expect(answers).toContain('«Хочу освоить профессию»');
    });

    test('желания нет, а анкета открыта: «Хочу» ведёт в неё же, второй не открывает', async () => {
      await putMoved();

      await openCard();
      await guest.press(WANT);
      await world.settled();
      expect(await opened()).toBe(MOVED);
      expect(await roundIds()).toEqual([testUuid('прежний круг')]);

      await guest.press(BEGIN);
      expect(guest.place().text).toContain(LEFT);
      await finishMoved();
    });

    // Пометки «перенесён» у polis в памяти нет, поэтому напоминание приходит:
    // им и берём сообщение, какое осталось в чате от прежней версии
    test('кнопка прежнего сообщения открывает ту же анкету', async () => {
      await putWish(await putMoved());
      world.core.setNow(world.core.now() + 2 * 24 * 3_600_000);
      const { app } = world.core;
      expectOk(
        await app.runJob(WishModuleDef, RemindCourseQuestionnairesJobDef),
      );
      await world.settled();

      await guest.press(RESUME);

      expect(guest.place().text).toContain(LEFT);
      expect(await opened()).toBe(MOVED);
    });
  });
});
