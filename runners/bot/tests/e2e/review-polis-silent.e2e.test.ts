import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { NOT_RECEIVED, ReviewInputScreenDef } from '@o-scl/ui';
import { OpenSchoolWorld } from '../helpers/open-school-world';
import type {
  SchoolPerson,
  SchoolWorld,
} from '../helpers/open-school-world.types';

// Отзыв при молчащем polis на боевой сборке бота. Ввод открыт до молчания,
// текст приходит после: правка написанного записана; новый отзыв, которым
// закрывается дело, — нет, и бот велит сохранить текст, а не говорит, что его не
// ждал. Граница: что записано при каком отказе — `create-review.uc.test.ts`,
// ответ экрана на отказ — `review-input.scode.test.ts`.

const HUB_CARD = '1. Поток «JS Core — Поток 2»';
/** Отзыв ментору в мире написан, Олегу — последний ненаписанный. */
const TO_MENTOR = '✅ Ментор — Алексей';
const TO_OLEG = 'Одногруппник — Олег';
const TEXT = 'Объяснял терпеливо и по делу, помогал разбирать ошибки.';

/** Отзывы школы — байт в байт. */
const written = (world: SchoolWorld) =>
  Bun.file(world.core.app.fixtures.peerReview.reviews).text();

describe('E2E: отзыв, polis замолчал', () => {
  let world: SchoolWorld;
  let andrey: SchoolPerson;

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('review-polis-silent-e2e', {
      silentPolis: 'after-restart',
    });
    andrey = world.person('andrey');
    await andrey.say('/start');
    await andrey.press('🎓 Моя учёба');
    await andrey.press('✍️ Написать отзывы');
    await andrey.press(HUB_CARD);
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('новый отзыв — не записан, бот велит сохранить текст', async () => {
    await andrey.press(TO_OLEG);
    const before = await written(world);
    await world.restart();

    await andrey.say(TEXT);

    const answer = andrey.last().text;
    expect(answer).toContain(ReviewInputScreenDef.notes.notSent.label);
    expect(answer).toContain(`поток ${NOT_RECEIVED}`);
    expect(await written(world)).toEqual(before);
  });

  test('правка написанного — записана', async () => {
    await andrey.press(TO_MENTOR);
    await world.restart();

    await andrey.say(TEXT);

    expect(await written(world)).toContain(TEXT);
    expect(andrey.last().text).toContain('✏️ Отзыв обновлён');
  });
});
