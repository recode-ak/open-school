import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import {
  GetQuestionnairesByUserUcDef,
  QuestionnaireModuleDef,
  type QuestionnaireView,
} from '@o-scl/domain/questionnaire/contract';
import type { WishStatus } from '@o-scl/domain/wish/testing';
import { expectOk, testTrace } from 'dmg-core/testing';
import { type UiChatPerson, UiChatWorld } from '../helpers/ui-chat-world';
import { waitUntil } from '../helpers/wait-until';

// Желание на курс в беседе: мир `core-education` на сборке `OpenSchoolBot`.
// - П (вход в анкету): «Хочу» в карточке курса с анкетой — одно
//   «Приглашение», желание pending;
// - П (желание без анкеты): «Хочу» — желание expressed, экран желания;
// - П (заполнение): три вида вопроса → итог → реакция `confirm-wish` →
//   «К курсу» — карточка с «Моё желание»;
// - П (продолжение): уход с анкеты и возврат через «Моё желание» — текущий
//   вопрос, принятые ответы на месте;
// - Н (закрытие): «Я передумал» и «Прервать анкету» с подтверждением —
//   реакция `abandon-wish`, возврат на карточку с «Хочу» (якорь Ф6:
//   `confirm` у abandon/reconsider);
// - Н (настоящий пул «UX/UI»): полный проход без предупреждения об обрезке.
// Граница: тексты — снимки и тесты вида анкеты; виды вопроса, отметки,
// «Пред.», уточнение, хвост по ответу, старая кнопка — код экрана анкеты,
// движок и агрегат анкеты, пакет `dmg-ui`.

const GUEST_TG = 1001;

/** Курс с анкетой из трёх вопросов: одиночный, текстовый, множественный. */
const POOL_COURSE_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const POOL_CARD = 'Тест. Курс';
/** Курс без пула анкеты: желание фиксируется сразу. */
const INSTANT_COURSE_ID = 'fafafafa-baba-4aba-8aba-babababababa';
const INSTANT_CARD = 'Основы программирования';

const WANT = '🎓 Хочу пройти курс';
const MY_WISH = '🎯 Моё желание';
const BEGIN = '▶️ Начать анкету';
const RECONSIDER = '🙅 Я передумал';
const RESUME = '▶️ Продолжить анкету';
const NEXT = 'След. ▶️';
const TO_COURSE = '🎓 К курсу';
const ABANDON = '⏹ Прервать анкету';
/** Кнопки вариантов — номера по порядку пула: опыт «Новичок»/«Средний», формат «Вечером»/«Выходные». */
const NOVICE = '1';
const MIDDLE = '2';
const EVENING = '1';
const WEEKEND = '2';
/** Команда беседы: в идущей анкете нажимает «⏹ Прервать анкету» — с вопросом (пометка `back`, D-UI-179). */
const BACK = '/back';
const TRIM_WARNING = 'текст обрезан по лимиту мессенджера';

const UX_CARD = 'UX/UI Дизайн с нуля';

/** Ожидание «ничего не придёт» — у подставного Telegram нет события «тишина». */
const QUIET_MS = 200;

describe('желание на анкетный курс (беседа)', () => {
  let world: UiChatWorld;
  let guest: UiChatPerson;

  beforeEach(async () => {
    world = await UiChatWorld.create('wish-questionnaire-chat');
    guest = world.person(GUEST_TG);
  });

  afterEach(async () => {
    await world.cleanup();
  });

  // ── Хелперы ──

  /** Карточка курса: меню → «Курсы» → листание, пока в тексте нет названия. */
  const openCard = async (
    person: UiChatPerson,
    title: string,
  ): Promise<void> => {
    await person.say('/start');
    await person.press('📖 Курсы');
    for (let step = 0; step < 8; step += 1) {
      if (person.place().text.includes(title)) return;
      await person.press('След. курс ▶️');
    }
    throw new Error(`карточка «${title}» не найдена`);
  };

  const userOf = async (telegramId: number) =>
    world.app.userByTelegramId(telegramId);

  const wishStatuses = async (
    telegramId: number,
    courseId: string,
  ): Promise<WishStatus[]> => {
    const { user } = await userOf(telegramId);
    const wishes = await world.app.wishRepo.findAllByUserAndTarget(user.uuid, {
      kind: 'course',
      courseId,
    });
    return wishes.map((wish) => wish.snapshot().status);
  };

  /** Реакции `confirm-wish` и `abandon-wish` асинхронны: ждём статус, не спим. */
  const waitWish = async (
    status: WishStatus,
    courseId = POOL_COURSE_ID,
    telegramId = GUEST_TG,
  ): Promise<void> => {
    await waitUntil(async () =>
      (await wishStatuses(telegramId, courseId)).includes(status),
    );
    expect(await wishStatuses(telegramId, courseId)).toContain(status);
  };

  /** Стандартные анкеты человека по курсу — что считает домен. */
  const questionnaires = async (
    telegramId = GUEST_TG,
    courseId = POOL_COURSE_ID,
  ): Promise<QuestionnaireView[]> => {
    const caller = await userOf(telegramId);
    return expectOk(
      await world.app.apiApp.dispatch(
        QuestionnaireModuleDef,
        GetQuestionnairesByUserUcDef.command({
          userId: caller.user.uuid,
          kind: 'standard',
          courseId,
        }),
        caller,
        testTrace(),
      ),
    );
  };

  const onlyQuestionnaire = async (
    courseId = POOL_COURSE_ID,
  ): Promise<QuestionnaireView> => {
    const list = await questionnaires(GUEST_TG, courseId);
    expect(list).toHaveLength(1);
    const [one] = list;
    if (one === undefined) throw new Error('анкеты нет');
    return one;
  };

  /** Текст приглашения — из пула открытой анкеты (так его выбрал домен). */
  const inviteTextOf = async (): Promise<string> => {
    const open = (await questionnaires()).find(
      (one) => one.status === 'in_progress',
    );
    const text = open?.questionPool.inviteText;
    if (text === undefined)
      throw new Error('у открытой анкеты нет приглашения');
    return text;
  };

  const said = (person: UiChatPerson, words: string): boolean =>
    person.lines().some((line) => line.text.includes(words));

  /** Желание на курс с анкетой с его карточки: человек на «Приглашении». */
  const wantFromCard = async (
    person: UiChatPerson = guest,
    card = POOL_CARD,
  ): Promise<void> => {
    await openCard(person, card);
    await person.press(WANT);
  };

  /** Тело «Приглашения»: текст пула без `/cancel`, кнопки входа и отказа. */
  const expectInvitation = async (person: UiChatPerson): Promise<void> => {
    expect(person.place().text).toContain(await inviteTextOf());
    // Е-11 (Т3 Ф3): строка на входе — кто и когда увидит ответы.
    expect(person.place().text).toContain(
      'Ответы увидят организаторы школы и ментор потока, когда будет решать твою заявку.',
    );
    expect(person.place().text).not.toContain('/cancel');
    expect(person.labels()).toEqual(
      expect.arrayContaining([BEGIN, RECONSIDER]),
    );
  };

  /** Один вопрос пула «UX/UI» ответом «первый вариант» (множественный — с «След.», текстовый — сообщением). */
  const answerFirst = async (person: UiChatPerson): Promise<void> => {
    const text = person.place().text;
    if (text.includes('Напиши ответ сообщением.')) {
      await person.say('Хочу освоить профессию');
    } else if (text.includes('Можно несколько')) {
      await person.press('1');
      await person.press(NEXT);
    } else {
      await person.press('1');
    }
  };

  /** Дойти до итога анкеты: первый вариант везде, где спрашивают. */
  const answerUxToEnd = async (person: UiChatPerson): Promise<void> => {
    for (let step = 0; step < 12; step += 1) {
      if (person.place().text.includes('✅ Анкета завершена')) return;
      await answerFirst(person);
    }
    throw new Error('анкета не завершилась за 12 вопросов');
  };

  // ── Вход ──

  describe('вход', () => {
    test('«Хочу» в карточке курса с анкетой — одно сообщение: «Приглашение» без /cancel; желание pending; других сообщений нет', async () => {
      await openCard(guest, POOL_CARD);
      const before = guest.lines().length;

      await guest.press(WANT);
      await waitUntil(() => guest.labels().includes(BEGIN));
      await Bun.sleep(QUIET_MS);

      await expectInvitation(guest);
      expect(guest.lines()).toHaveLength(before);
      expect(said(guest, 'Для вас подготовлена анкета')).toBe(false);
      expect(await wishStatuses(GUEST_TG, POOL_COURSE_ID)).toEqual(['pending']);
      expect((await onlyQuestionnaire()).status).toBe('in_progress');
    });

    test('«Хочу» на курсе без анкеты — желание expressed, экран желания, анкеты нет', async () => {
      await openCard(guest, INSTANT_CARD);

      await guest.press(WANT);
      await Bun.sleep(QUIET_MS);

      expect(guest.labels()).not.toContain(WANT);
      expect(await wishStatuses(GUEST_TG, INSTANT_COURSE_ID)).toEqual([
        'expressed',
      ]);
      expect(await questionnaires(GUEST_TG, INSTANT_COURSE_ID)).toEqual([]);
      expect(said(guest, 'Анкета')).toBe(false);
    });
  });

  // ── «Я передумал» ──

  describe('«Я передумал»', () => {
    test('закрывает анкету и желание, возвращает на карточку; «Хочу» снова доступно и даёт новое «Приглашение»', async () => {
      await wantFromCard();
      const first = await onlyQuestionnaire();

      await guest.press(RECONSIDER);
      expect(guest.labels()).toEqual(['Да', 'Нет']);
      await guest.press('Да');

      expect(said(guest, '🙅 Анкета закрыта')).toBe(true);
      expect(guest.place().text).toContain(POOL_CARD);
      await waitWish('abandoned');
      expect((await onlyQuestionnaire()).status).toBe('abandoned');
      expect(await onlyQuestionnaire()).toMatchObject({
        uuid: first.uuid,
        abandonReason: 'by_user',
      });

      await waitUntil(() => guest.labels().includes(WANT));
      await guest.press(WANT);

      await expectInvitation(guest);
      const all = await questionnaires();
      expect(all).toHaveLength(2);
      expect(all.filter((one) => one.status === 'in_progress')).toHaveLength(1);
      expect(all.find((one) => one.status === 'in_progress')?.uuid).not.toBe(
        first.uuid,
      );
    });
  });

  // ── Вопросы и завершение ──

  describe('заполнение', () => {
    test('три вида вопроса и завершение: итог, желание confirmed, «К курсу» — карточка с «Моё желание»', async () => {
      await wantFromCard();

      await guest.press(BEGIN);
      await guest.press(MIDDLE);
      await guest.say('Хочу стать разработчиком');
      await guest.press(EVENING);
      await guest.press(WEEKEND);
      await guest.press(NEXT);

      expect(guest.place().text).toContain('✅ Анкета завершена');
      expect(guest.labels()).toContain(TO_COURSE);
      await waitWish('confirmed');
      const done = await onlyQuestionnaire();
      expect(done.status).toBe('completed');
      expect(done.answers.map((answer) => answer.questionCode)).toEqual([
        'experience_level',
        'goal_text',
        'study_format',
      ]);
      expect(done.answers[0]?.answerCode).toBe('middle');
      expect(done.answers[2]?.answerCode).toBe('evening,weekend');

      await guest.press(TO_COURSE);

      expect(said(guest, 'Желание пройти курс закреплено.')).toBe(true);
      expect(guest.place().text).toContain(POOL_CARD);
      await waitUntil(() => guest.labels().includes(MY_WISH));
      expect(guest.labels()).toContain(MY_WISH);
      expect(guest.labels()).not.toContain(WANT);
    });
  });

  // ── Продолжение ──

  describe('продолжение', () => {
    test('из pending: «Хочу» → меню → карточка → «Моё желание» → «Продолжить анкету» — текущий вопрос, принятые ответы на месте', async () => {
      await wantFromCard();
      await guest.press(BEGIN);
      await guest.press(NOVICE);
      expect(guest.place().text).toMatch(/\b2\b\D+\b3\b/);

      await openCard(guest, POOL_CARD);
      await waitUntil(() => guest.labels().includes(MY_WISH));
      await guest.press(MY_WISH);
      expect(guest.labels()).toContain(RESUME);
      await guest.press(RESUME);

      expect(guest.place().text).toMatch(/\b2\b\D+\b3\b/);
      expect(guest.place().text).not.toContain('📋 Анкета');
      const kept = await onlyQuestionnaire();
      expect(kept.status).toBe('in_progress');
      expect(kept.answers.map((answer) => answer.answerCode)).toEqual([
        'novice',
      ]);
    });

    test('идущая анкета: «Назад» нет; /back — вопрос «Прервать анкету?», «Нет» — тот же вопрос, «Да» — анкета прервана', async () => {
      await wantFromCard();
      await guest.press(BEGIN);
      await guest.press(NOVICE);
      const question = guest.place().text;
      expect(guest.labels()).toContain(ABANDON);
      expect(guest.labels()).not.toContain('Назад');

      await guest.say(BACK);
      expect(guest.place().text).toContain('Прервать анкету?');
      await guest.press('Нет');
      expect(guest.place().text).toBe(question);
      expect((await onlyQuestionnaire()).status).toBe('in_progress');

      await guest.say(BACK);
      await guest.press('Да');
      await waitWish('abandoned');
      expect((await onlyQuestionnaire()).status).toBe('abandoned');
    });

    test('прерванная анкета — «Продолжить анкету» не предлагается, карточка снова с «Хочу»', async () => {
      await wantFromCard();
      await guest.press(BEGIN);
      await guest.press(ABANDON);
      await guest.press('Да');

      await waitWish('abandoned');
      await waitUntil(() => guest.labels().includes(WANT));

      expect(guest.labels()).toContain(WANT);
      expect(guest.labels()).not.toContain(MY_WISH);
      expect(guest.labels()).not.toContain(RESUME);
      expect((await onlyQuestionnaire()).status).toBe('abandoned');
    });
  });

  // ── Настоящий пул «UX/UI Дизайн с нуля» ──

  describe('пул «UX/UI» (беседа)', () => {
    const beginUx = async (): Promise<void> => {
      await wantFromCard(guest, UX_CARD);
      await guest.press(BEGIN);
    };

    test('нет обрезки: полный проход пула с подписями до 184 знаков не пишет предупреждение мессенджера', async () => {
      await beginUx();

      await answerUxToEnd(guest);

      expect(guest.place().text).toContain('✅ Анкета завершена');
      expect(JSON.stringify(world.logger.records)).not.toContain(TRIM_WARNING);
    });
  });
});
