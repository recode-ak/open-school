import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { NOT_NOW, ReviewWordsScreenDef } from '@o-scl/ui';
import { OpenSchoolWorld } from '../helpers/open-school-world';
import type {
  SchoolPerson,
  SchoolWorld,
} from '../helpers/open-school-world.types';
import { completeStudent, makeStudentActive } from '../helpers/student-fate';

// Отзывы при молчащем polis на боевой сборке бота. Экран открыт до молчания: человеку
// сказано, что не получилось, и не сказано, что записано; polis ответил — повтор доводит,
// в том числе когда polis замолчал между «записать» и «закончить». У «Пропустить» исход
// первого нажатия неизвестен: следующее показывает, как сейчас, а исполняет то, что за
// ним (D-UI-245). Отзывы школы не говорят «отзывов нет». Граница: ответ каждого экрана
// на отказ — тесты его кода.

const STREAM_ID = 'e1e1e1e1-e1e1-e1e1-e1e1-e1e1e1e1e1e1';
const STUDENT_ID = 'f1f1f1f1-f1f1-f1f1-f1f1-f1f1f1f1f1f1'; // запись Марины в потоке
const MENTOR_TG = 1004;

const HUB_CARD = '1. Поток «JS Core — Поток 2»';
const TO_MENTOR = '✍️ Написать: Алексей';
const SKIP = '⏭ Пропустить';
const SEND = '✅ Отправить';
const WRITTEN = ReviewWordsScreenDef.notes.written.label;
const UNSENT = 'Отправь его как есть или пришли новый текст.';
const REFRESHED = 'Экран обновился. Проверь, прежде чем повторить.';
const TEXT = 'Объяснял терпеливо и по делу, помогал разбирать ошибки.';

/** polis, который молчит всегда или после `answers` ответов. */
class Polis {
  private answers = Number.POSITIVE_INFINITY;

  get down(): boolean {
    this.answers -= 1;
    return this.answers < 0;
  }

  silence(after = 0) {
    this.answers = after;
  }

  speak() {
    this.answers = Number.POSITIVE_INFINITY;
  }
}

describe('E2E: отзыв, polis замолчал', () => {
  let world: SchoolWorld;
  let marina: SchoolPerson;
  let polis: Polis;

  const toInput = async () => {
    await marina.say('/start');
    await marina.press('🎓 Моя учёба');
    await marina.press('✍️ Написать отзывы');
    await marina.press(HUB_CARD);
    await marina.press(TO_MENTOR);
  };

  beforeEach(async () => {
    polis = new Polis();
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
    await toInput();
  });

  afterEach(async () => {
    polis.speak();
    await world.cleanup();
  });

  /** Сказано, что не получилось, — один раз, и не сказано, что записано. */
  const refused = () => {
    const { text } = marina.last();
    expect(text.split(NOT_NOW)).toHaveLength(2);
    expect(text).not.toContain(WRITTEN);
  };

  test('отзыв не записан — сказано об этом, текст цел; polis ответил — «Отправить» записывает его', async () => {
    polis.silence();
    await marina.say(TEXT);
    refused();

    // Написанное цело: повтор — одной кнопкой, без набора заново
    expect(marina.last().text).toContain(TEXT);
    polis.speak();
    await marina.press(SEND);
    expect(marina.last().text).toContain(WRITTEN);
  });

  test('записано, а закончить polis не дал — «не получилось», а не «записан»; потом «Отправить» доводит', async () => {
    // Операция читает свой ответ, записывает текст и заканчивает: молчит третья
    polis.silence(2);
    await marina.say(TEXT);
    refused();

    polis.speak();
    await toInput();
    expect(marina.last().text).toContain(TEXT);
    expect(marina.last().text).toContain(UNSENT);
    await marina.press(SEND);
    expect(marina.last().text).toContain(WRITTEN);
  });

  test('«Пропустить» не дошло — сказано об этом; после проверки нажатие ведёт к следующему', async () => {
    polis.silence();
    await marina.press(SKIP);
    refused();

    polis.speak();
    await marina.press(SKIP);
    expect(marina.last().text).toContain(REFRESHED);
    await marina.press(SKIP);
    expect(marina.last().text).toContain('👤 Одногруппник');
  });

  test('отзывы школы — «Сервис недоступен», а не «отзывов нет»', async () => {
    const guest = world.person('guest');
    await guest.say('/start');
    await guest.press('🏫 Школа');
    polis.silence();
    await guest.press('💬 Отзывы');

    expect(guest.last().text).toContain('Сервис недоступен');
    expect(guest.last().text).not.toContain('Пока нет отзывов');
  });
});
