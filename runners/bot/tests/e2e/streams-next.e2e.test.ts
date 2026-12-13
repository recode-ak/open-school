import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import {
  CreateStreamUcDef,
  GetStudentInStreamUcDef,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import {
  ListUserWishesUcDef,
  WishModuleDef,
} from '@o-scl/domain/wish/contract';
import { expectOk, testTrace } from 'dmg-core/testing';
import { type BotPerson, BotWorld } from '../helpers/bot-world';
import { waitUntil } from '../helpers/wait-until';

// «Что дальше?» выпускника на беседе. Пути, которых нет ниже:
// - выпускница: карточка потока → «🤔 Что дальше?» → «🔁 Хочу повторить» →
//   итог записан → «📋 К потоку» (П);
// - «🎯 Хочу учиться дальше» → событие выбора → реакция модуля желаний →
//   желание на следующий модуль → ментор открывает набор → выпускнице ровно
//   одно «Приглашение на поток» (Д, ребро потоки → желания).
// Граница: тексты — снимки, ветки — код экрана. Кнопка «Что дальше?» по
// записи, текст выбора, отмена желания при «Пока не решил»
// (`WishFromNextChoiceEr`), основания остаться в группе после выбора
// (`GroupBasesDqs`, `GroupExclusionsDqs`) — их тесты.

const MARINA_TG = 1007; // «Марина» — прошла модуль потока 2 (advanced)
const MENTOR_TG = 1004; // «Алексей», ментор потоков мира — открывает набор
const QUIET_MS = 200;

/** Модуль, следующий за модулем потока 2 в курсе «Основы программирования». */
const NEXT_MODULE = 'a1a1a1a1-b1b1-4b1b-8b1b-b1b1b1b1b1b1';
const INVITE_LINK = 'Приглашение на поток';

const ACTIVE_ROW = '🔵 JS Core — Поток 2';
const ACTIVE_TITLE = 'JS Core — Поток 2';
const ACTIVE_STREAM = 'e1e1e1e1-e1e1-e1e1-e1e1-e1e1e1e1e1e1';

const WHAT_NEXT = '🤔 Что дальше?';
const WANTS_REPEAT = '🔁 Хочу повторить';
const WANTS_NEXT = '🎯 Хочу учиться дальше';
const CHOSEN_TO_STREAM = '📋 К потоку';

/** Подписи кнопок последнего сообщения человека. */
const labelsOfLast = (person: BotPerson) =>
  person
    .last()
    .keyboard.flat()
    .map((button) => button.text);

/** `/start` → «🏫 Школа» → «📚 Потоки» → карточка потока 2 → «🤔 Что дальше?». */
async function openNext(person: BotPerson): Promise<void> {
  await person.say('/start');
  await person.press('🏫 Школа');
  await person.press('📚 Потоки');
  await person.press(ACTIVE_ROW);
  await person.press(WHAT_NEXT);
}

/** Свой выбор «что дальше» человека `tg` в потоке 2 — глазами домена. */
const nextOf = async (world: BotWorld, tg: number) => {
  const actor = await world.app.userByTelegramId(tg);
  return expectOk(
    await world.app.apiApp.dispatch(
      StreamModuleDef,
      GetStudentInStreamUcDef.command({ streamId: ACTIVE_STREAM }),
      actor,
      testTrace(),
    ),
  ).student?.completionDetails?.nextPreference;
};

describe('E2E: «Что дальше?» выпускника (беседа)', () => {
  let world: BotWorld;
  let marina: BotPerson;

  beforeEach(async () => {
    world = await BotWorld.create('streams-next-e2e');
    marina = world.person(MARINA_TG);
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('«🔁 Хочу повторить» записан — экран итога: выбор и что дальше, без «Назад»; «📋 К потоку» возвращает на карточку', async () => {
    await openNext(marina);

    await marina.press(WANTS_REPEAT);

    expect(labelsOfLast(marina)).toContain(CHOSEN_TO_STREAM);
    expect(labelsOfLast(marina)).not.toContain('Назад');
    expect(await nextOf(world, MARINA_TG)).toBe('wants_repeat');

    await marina.press(CHOSEN_TO_STREAM);
    expect(marina.last().text).toContain(ACTIVE_TITLE);
  });

  test('экран итога: /back — как «📋 К потоку», карточка потока, а не «Что дальше?» с уже сделанным выбором', async () => {
    await openNext(marina);
    await marina.press(WANTS_REPEAT);

    await marina.say('/back');

    expect(marina.last().text).toContain(ACTIVE_TITLE);
    expect(labelsOfLast(marina)).not.toContain(WANTS_REPEAT);
  });

  /** Активные желания человека `tg` — глазами домена: цель-модуль. */
  const activeWishes = async (tg: number) => {
    const actor = await world.app.userByTelegramId(tg);
    const wishes = expectOk(
      await world.app.apiApp.dispatch(
        WishModuleDef,
        ListUserWishesUcDef.command({}),
        actor,
        testTrace(),
      ),
    );
    return wishes
      .filter((wish) => ['expressed', 'confirmed'].includes(wish.status))
      .map((wish) => wish.target);
  };

  /** Ментор открывает набор: новый поток модуля `moduleId`. */
  const openEnrollment = async (moduleId: string) => {
    const mentor = await world.app.userByTelegramId(MENTOR_TG);
    expectOk(
      await world.app.apiApp.dispatch(
        StreamModuleDef,
        CreateStreamUcDef.command({
          title: 'Новый набор',
          description: 'Набор после выбора выпускника',
          moduleId,
          startDate: Date.UTC(2099, 0, 1, 14),
        }),
        mentor,
        testTrace(),
      ),
    );
  };

  /** Сообщения Марины с кнопкой приглашения на поток. */
  const invitations = () =>
    marina
      .lines()
      .filter((line) =>
        line.keyboard.flat().some((button) => button.text === INVITE_LINK),
      );

  test('«🎯 Хочу учиться дальше» → желание следующего модуля → открытие набора на него — Марине приглашение', async () => {
    await openNext(marina);

    await marina.press(WANTS_NEXT);
    await waitUntil(async () => (await activeWishes(MARINA_TG)).length > 0);

    expect(await activeWishes(MARINA_TG)).toEqual([
      { kind: 'module', moduleId: NEXT_MODULE },
    ]);

    await openEnrollment(NEXT_MODULE);
    await waitUntil(() => invitations().length > 0);
    await Bun.sleep(QUIET_MS);

    expect(invitations()).toHaveLength(1);
  });
});
