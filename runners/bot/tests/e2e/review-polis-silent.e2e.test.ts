import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { ReviewWordsScreenDef } from '@o-scl/ui';
import { OpenSchoolWorld } from '../helpers/open-school-world';
import type {
  SchoolPerson,
  SchoolWorld,
} from '../helpers/open-school-world.types';
import { completeStudent, makeStudentActive } from '../helpers/student-fate';

// Отзывы при молчащем polis на боевой сборке бота. Экран открыт до молчания:
// отзыв не записан — бот велит сохранить текст; «Готово» не дошло — записанное
// цело, и отзыв уходит. Исход первого жеста неизвестен, поэтому следующий
// показывает, как сейчас, а исполняет тот, что за ним (D-UI-245). Отзывы школы
// не говорят «отзывов нет». Граница: ответ каждого экрана на отказ — тесты его кода.

const STREAM_ID = 'e1e1e1e1-e1e1-e1e1-e1e1-e1e1e1e1e1e1';
const STUDENT_ID = 'f1f1f1f1-f1f1-f1f1-f1f1-f1f1f1f1f1f1'; // запись Марины в потоке
const MENTOR_TG = 1004;

const HUB_CARD = '1. Поток «JS Core — Поток 2»';
const TO_MENTOR = 'Ментор — Алексей';
const DONE = '✅ Готово';
const DRAFT = '📝 Отзыв записан, но ещё не отправлен.';
const REFRESHED = 'Экран обновился. Проверь, прежде чем повторить.';
const TEXT = 'Объяснял терпеливо и по делу, помогал разбирать ошибки.';

describe('E2E: отзыв, polis замолчал', () => {
  let world: SchoolWorld;
  let marina: SchoolPerson;
  const polis = { down: false };

  beforeEach(async () => {
    polis.down = false;
    world = await OpenSchoolWorld.create('review-polis-silent-e2e', { polis });
    await makeStudentActive(world.core.app, STUDENT_ID);
    await completeStudent(world.core.app, {
      callerTelegramId: MENTOR_TG,
      streamId: STREAM_ID,
      studentId: STUDENT_ID,
      outcome: 'advanced',
    });
    await world.settled();
    marina = world.person('marina');
    await marina.say('/start');
    await marina.press('🎓 Моя учёба');
    await marina.press('✍️ Написать отзывы');
    await marina.press(HUB_CARD);
    await marina.press(TO_MENTOR);
  });

  afterEach(async () => {
    polis.down = false;
    await world.cleanup();
  });

  test('отзыв не записан — бот велит сохранить текст; polis ответил — тот же текст записан', async () => {
    polis.down = true;
    await marina.say(TEXT);
    expect(marina.last().text).toContain(
      ReviewWordsScreenDef.notes.notWritten.label,
    );

    polis.down = false;
    await marina.say(TEXT);
    expect(marina.last().text).toContain(REFRESHED);
    await marina.say(TEXT);
    expect(marina.last().text).toContain(DRAFT);
  });

  test('«Готово» не дошло — сказано об этом; после проверки нажатие отправляет', async () => {
    await marina.say(TEXT);
    polis.down = true;
    await marina.press(DONE);
    expect(marina.last().text).toContain('Не отправлено');

    polis.down = false;
    await marina.press(DONE);
    expect(marina.last().text).toContain(REFRESHED);
    await marina.press(DONE);
    expect(marina.last().text).toContain('✅ Отправлено.');
  });

  test('отзывы школы — «Сервис недоступен», а не «отзывов нет»', async () => {
    const guest = world.person('guest');
    await guest.say('/start');
    await guest.press('🏫 Школа');
    polis.down = true;
    await guest.press('💬 Отзывы');

    expect(guest.last().text).toContain('Сервис недоступен');
    expect(guest.last().text).not.toContain('Пока нет отзывов');
  });
});
