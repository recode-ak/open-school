import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { findCoursePool } from '@o-scl/domain/wish/contract';
import { QUESTIONNAIRE_WORDS } from '@o-scl/ui';
import { OpenSchoolWorld } from '../helpers/open-school-world';
import type {
  SchoolPerson,
  SchoolWorld,
} from '../helpers/open-school-world.types';
import { Wisher } from '../helpers/wisher';

// Желание на курс в беседе: мир `core-education` на сборке `OpenSchoolBot`,
// polis — в памяти. «Хочу» открывает анкету, «Готово» закрепляет желание,
// «Прервать» и «Я передумал» снимают его; уход, перезапуск и возврат — на том же
// вопросе; настоящий пул «UX/UI» — ветки, «Другое» и ни одной обрезки.
// Граница: polis молчит — `questionnaire-polis-silent.e2e.test.ts`; «Новая
// задача» и сводка — `tasks.e2e.test.ts`; обрывы и сверка —
// `open-school-app.wish-rounds.test.ts`; тексты — снимки.

/** Курс с анкетой из трёх вопросов: одиночный, текстовый, множественный. */
const POOL_COURSE_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const POOL_CARD = 'Тест. Курс';
/** Курс без пула анкеты: желание фиксируется сразу. */
const INSTANT_COURSE_ID = 'fafafafa-baba-4aba-8aba-babababababa';
const INSTANT_CARD = 'Основы программирования';
const UX_COURSE_ID = '29adc3be-873e-47ec-aa30-61f5e6e25d4e';
const UX_CARD = 'UX/UI Дизайн с нуля';

const WANT = '🎓 Хочу пройти курс';
const MY_WISH = '🎯 Моё желание';
const BEGIN = '▶️ Начать анкету';
const RECONSIDER = '🙅 Я передумал';
const RESUME = '▶️ Продолжить анкету';
const PREV = '◀️ Пред.';
const NEXT = 'След. ▶️';
const SKIP = '⏭️ Пропустить';
const DONE = '✅ Готово';
const TO_COURSE = '🎓 К курсу';
const ABANDON = '⏹ Прервать анкету';
/** Кнопки вариантов — номера по порядку пула: опыт «Новичок»/«Средний», формат «Вечером»/«Выходные». */
const NOVICE = '1';
const MIDDLE = '2';
const EVENING = '1';
const WEEKEND = '2';
/** «Другое» — шестой вариант первых двух вопросов «UX/UI». */
const OTHER = '6';
/** «UX/UI», интенсивность: «Базовый» и «Интенсивный». */
const BASE = '1';
const INTENSIVE = '2';
/** Команда беседы: в идущей анкете нажимает «⏹ Прервать анкету» — с вопросом (пометка `back`, D-UI-179). */
const BACK = '/back';
const FINISHED = '✅ Анкета завершена';
const TRIM_WARNING = 'текст обрезан по лимиту мессенджера';

describe('желание на анкетный курс (беседа)', () => {
  let world: SchoolWorld;
  let guest: SchoolPerson;

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('wish-questionnaire-chat');
    guest = world.person('guest');
  });

  afterEach(async () => {
    await world.cleanup();
  });

  const wisher = (courseId = POOL_COURSE_ID) =>
    new Wisher(world.core.app, guest, courseId);

  /** Открытая анкета: её строка в polis. */
  const opened = async (courseId = POOL_COURSE_ID): Promise<string> => {
    const askedId = await wisher(courseId).open();
    if (askedId === undefined) throw new Error('открытой анкеты нет');
    return askedId;
  };

  /** Карточка курса: меню → «Курсы» → листание, пока в тексте нет названия. */
  const openCard = async (title: string): Promise<void> => {
    await guest.say('/start');
    await guest.press('📖 Курсы');
    for (let step = 0; step < 8; step += 1) {
      if (guest.place().text.includes(title)) return;
      await guest.press('След. курс ▶️');
    }
    throw new Error(`карточка «${title}» не найдена`);
  };

  const said = (words: string): boolean =>
    guest.lines().some((line) => line.text.includes(words));

  /** «Хочу» с карточки курса: человек на «Приглашении». */
  const want = async (card = POOL_CARD): Promise<void> => {
    await openCard(card);
    await guest.press(WANT);
    await world.settled();
  };

  /** Дошёл до «Готово»: «Средний», цель словами, «Вечером» и «Выходные». */
  const answerAll = async (): Promise<void> => {
    await guest.press(BEGIN);
    await guest.press(MIDDLE);
    await guest.say('Хочу стать разработчиком');
    await guest.press(EVENING);
    await guest.press(WEEKEND);
    await guest.press(NEXT);
  };

  const expectInvitation = (): void => {
    const invite = findCoursePool(POOL_COURSE_ID)?.inviteText;
    expect(guest.place().text).toContain(invite ?? 'у пула нет приглашения');
    // Кто прочтёт и когда — до первого вопроса
    expect(guest.place().text).toContain(QUESTIONNAIRE_WORDS.readers);
    expect(guest.place().text).not.toContain('/cancel');
    expect(guest.labels()).toEqual(expect.arrayContaining([BEGIN, RECONSIDER]));
  };

  describe('вход', () => {
    test('«Хочу» на курсе с анкетой — одно сообщение: приглашение и кто прочтёт; желание ждёт анкету', async () => {
      await openCard(POOL_CARD);
      const before = guest.lines().length;

      await guest.press(WANT);
      await world.settled();

      expectInvitation();
      expect(guest.lines()).toHaveLength(before);
      const { roundId } = await wisher().questionnaire(await opened());
      expect(await wisher().wishes()).toEqual([{ status: 'pending', roundId }]);
    });

    test('«Хочу» на курсе без анкеты — желание записано сразу, анкеты нет', async () => {
      await openCard(INSTANT_CARD);

      await guest.press(WANT);
      await world.settled();

      expect(guest.labels()).not.toContain(WANT);
      const instant = wisher(INSTANT_COURSE_ID);
      expect(await instant.wishes()).toEqual([
        { status: 'expressed', roundId: undefined },
      ]);
      expect(await instant.open()).toBeUndefined();
      expect(said('Анкета')).toBe(false);
    });

    test('«Я передумал» закрывает анкету и желание; «Хочу» снова — новая анкета', async () => {
      await want();
      const first = await opened();

      await guest.press(RECONSIDER);
      expect(guest.labels()).toEqual(['Да', 'Нет']);
      await guest.press('Да');
      await world.settled();

      expect(said('🙅 Анкета закрыта')).toBe(true);
      expect(guest.place().text).toContain(POOL_CARD);
      expect(await wisher().statuses()).toEqual(['abandoned']);
      expect((await wisher().questionnaire(first)).closed).toBeDefined();

      await guest.press(WANT);
      await world.settled();

      expectInvitation();
      expect(await opened()).not.toBe(first);
      expect((await wisher().statuses()).toSorted()).toEqual([
        'abandoned',
        'pending',
      ]);
    });
  });

  describe('заполнение', () => {
    test('последний ответ желания не закрепляет, «Готово» — закрепляет; «К курсу» — карточка с «Моё желание»', async () => {
      await want();
      const askedId = await opened();

      await answerAll();

      expect(guest.place().text).toContain('нажми «Готово»');
      expect(guest.place().text).not.toContain(FINISHED);
      expect(await wisher().statuses()).toEqual(['pending']);

      await guest.press(DONE);
      await world.settled();

      expect(guest.place().text).toContain(FINISHED);
      expect(await wisher().statuses()).toEqual(['confirmed']);
      expect(await wisher().questionnaire(askedId)).toMatchObject({
        closed: { by: 'all' },
        state: 'finished',
        said: {
          experience_level: { options: ['middle'] },
          goal_text: { words: 'Хочу стать разработчиком' },
          study_format: { options: ['evening', 'weekend'] },
        },
      });

      await guest.press(TO_COURSE);

      expect(said('Желание пройти курс закреплено.')).toBe(true);
      expect(guest.place().text).toContain(POOL_CARD);
      expect(guest.labels()).toContain(MY_WISH);
      expect(guest.labels()).not.toContain(WANT);
    });

    test('«Пред.» от «Готово» и обратно: ответы на месте, исправленный — записан', async () => {
      await want();
      const askedId = await opened();
      await answerAll();

      await guest.press(PREV);
      expect(guest.labels()).toEqual(expect.arrayContaining(['1✓', '2✓']));
      await guest.press(PREV);
      expect(guest.place().text).toContain('«Хочу стать разработчиком»');
      await guest.press(PREV);
      expect(guest.place().text).toContain('Вопрос 1 из 3');
      await guest.press(NOVICE);
      await guest.press(NEXT);
      await guest.press(NEXT);

      expect(guest.labels()).toContain(DONE);
      expect((await wisher().questionnaire(askedId)).said).toEqual({
        experience_level: { options: ['novice'] },
        goal_text: { words: 'Хочу стать разработчиком' },
        study_format: { options: ['evening', 'weekend'] },
      });
    });
  });

  describe('перерыв', () => {
    test('ушёл, бот перезапущен: «Моё желание» → «Продолжить анкету» — тот же вопрос, ответ на месте', async () => {
      await want();
      const askedId = await opened();
      await guest.press(BEGIN);
      await guest.press(NOVICE);
      const question = guest.place().text;
      expect(question).toContain('Вопрос 2 из 3');

      await world.restart();
      await openCard(POOL_CARD);
      await guest.press(MY_WISH);
      await guest.press(RESUME);

      expect(guest.place().text).toBe(question);
      expect(await opened()).toBe(askedId);
      expect((await wisher().questionnaire(askedId)).said).toEqual({
        experience_level: { options: ['novice'] },
      });
    });

    test('перезапуск посреди вопроса: экран отвечает на том же месте', async () => {
      await want();
      await guest.press(BEGIN);
      await guest.press(NOVICE);
      await world.restart();

      await guest.say('Хочу стать разработчиком');

      expect(guest.place().text).toContain('Вопрос 3 из 3');
    });

    test('идущая анкета: «Назад» нет; /back — «Прервать анкету?», «Нет» — тот же вопрос, «Да» — прервана', async () => {
      await want();
      const askedId = await opened();
      await guest.press(BEGIN);
      await guest.press(NOVICE);
      const question = guest.place().text;
      expect(guest.labels()).toContain(ABANDON);
      expect(guest.labels()).not.toContain('Назад');

      await guest.say(BACK);
      expect(guest.place().text).toContain('Прервать анкету?');
      await guest.press('Нет');
      expect(guest.place().text).toBe(question);
      expect(await opened()).toBe(askedId);

      await guest.say(BACK);
      await guest.press('Да');
      await world.settled();

      expect(await wisher().statuses()).toEqual(['abandoned']);
      expect(await wisher().open()).toBeUndefined();
      expect(guest.labels()).toContain(WANT);
      expect(guest.labels()).not.toContain(MY_WISH);
    });
  });

  describe('пул «UX/UI» (беседа)', () => {
    const ux = () => wisher(UX_COURSE_ID);

    /** От «Начать» до «интенсивности»: «Другое» с уточнением и без него. */
    const toIntensity = async (): Promise<void> => {
      await want(UX_CARD);
      await guest.press(BEGIN);
      await guest.press('1');
      await guest.press(OTHER);
      await guest.press(NEXT);
      expect(guest.place().text).toContain('«Другое»');
      await guest.say('Сосед рассказал');
      await guest.press(OTHER);
      await guest.press(NEXT);
      await guest.press(SKIP);
      for (let step = 0; step < 4; step += 1) await guest.press('1');
      expect(guest.place().text).toContain('интенсивность');
    };

    const saidNow = async () =>
      (await ux().questionnaire(await opened(UX_COURSE_ID))).said;

    test('«Базовый»: «Другое» с уточнением и без, «Готово» закрепляет; ни одна подпись не обрезана', async () => {
      await toIntensity();
      const askedId = await opened(UX_COURSE_ID);
      await guest.press(BASE);
      await guest.press('2');
      await guest.press('4');
      await guest.press(NEXT);
      await guest.press('3');
      await guest.press(NEXT);
      await guest.say('Хочу освоить профессию');
      await guest.press(DONE);
      await world.settled();

      expect(guest.place().text).toContain(FINISHED);
      expect(await ux().statuses()).toEqual(['confirmed']);
      const { said: answers } = await ux().questionnaire(askedId);
      expect(answers).toMatchObject({
        how_found: {
          options: ['friends', 'other'],
          clarify: { other: 'Сосед рассказал' },
        },
        interest_reason: { options: ['other'] },
        intensity: { options: ['base'] },
        base_days: { options: ['mon', 'wed'] },
        base_time: { options: ['9_11'] },
      });
      expect(answers.interest_reason).not.toHaveProperty('clarify');
      expect(JSON.stringify(world.core.logs)).not.toContain(TRIM_WARNING);
    });

    test('«Интенсивный»: своя ветка, «Готово» закрепляет', async () => {
      await toIntensity();
      const askedId = await opened(UX_COURSE_ID);
      await guest.press(INTENSIVE);
      await guest.press('4');
      await guest.say('Хочу освоить профессию');
      await guest.press(DONE);
      await world.settled();

      expect(await ux().statuses()).toEqual(['confirmed']);
      const { said: answers } = await ux().questionnaire(askedId);
      expect(answers).toMatchObject({
        intensive_time: { options: ['in_the_evening'] },
      });
      expect(answers).not.toHaveProperty('base_days');
    });

    test('сменил ветку и вернулся — её ответов нет; третий вариант не стёр первых двух', async () => {
      await toIntensity();
      await guest.press(BASE);
      await guest.press('2');
      await guest.press('4');
      await guest.press(NEXT);
      await guest.press(PREV);
      await guest.press('6');
      await guest.press(NEXT);
      expect(await saidNow()).toMatchObject({
        base_days: { options: ['mon', 'wed', 'fri'] },
      });

      await guest.press(PREV);
      await guest.press(PREV);
      await guest.press(INTENSIVE);
      await guest.press(PREV);
      await guest.press(BASE);

      expect(guest.place().text).toContain('Какой день недели');
      expect(guest.labels().join()).not.toContain('✓');
      expect(await saidNow()).not.toHaveProperty('base_days');
    });
  });
});
