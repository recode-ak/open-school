import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { PEER_REVIEW_TASK_KINDS } from '@o-scl/domain/peer-review/contract';
import {
  ActivateStreamUcDef,
  GetStudentInStreamUcDef,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import { expectOk, testTrace } from 'dmg-core/testing';
import { type BotPerson, BotWorld, buttonData } from '../helpers/bot-world';
import { openTaskKinds, settledTaskKinds } from '../helpers/open-task-kinds';
import { waitUntil } from '../helpers/wait-until';

// Ушёл до старта — записался снова (leave-return Ф3, SC-9, К-11): путь
// сквозь сборку — карточка потока в наборе → «📝 Записаться» → уход с
// карточки → прощание с хвостом набора (окно отзывов «ушёл» открыло дела
// ментору и гостю) → «📋 К потоку» → строка «записаться снова» и «📝
// Записаться» → запись снова — та же запись «зачислен», дела окна «ушёл»
// сняты, ментору «Новый студент» ещё раз → запуск потока → запись учится с
// первого шага.
// Граница: тексты — снимки примеров (`streamCard leftEnrolling`, `streamLeft
// leftEnrolling`); здесь — строки, по которым видно, что путь дошёл, и
// запись домена. Мир — стандартный: «JS Core — Поток 1» в наборе без слова,
// ментор — Алексей.

const GUEST_TG = 1001; // «Гость» — записывается, уходит и записывается снова
const MENTOR_TG = 1004; // «Алексей» — ментор потока 1
const ROW = '🟡 JS Core — Поток 1';
const STREAM = 'e0e0e0e0-e0e0-e0e0-e0e0-e0e0e0e0e0e0';

const ENROLL = '📝 Записаться';
const DROP = '🚪 Покинуть учёбу';
const ASK_RETURN = '↩️ Попроситься обратно';
const TO_STREAM = '📋 К потоку';
const ENROLLED = 'Запись на поток прошла!';
const FAREWELL_TAIL = 'запишись снова на карточке потока, пока идёт набор';
const CARD_LINE = 'записаться снова можно, пока идёт набор';
const NEW_STUDENT = 'Новый студент в потоке «JS Core — Поток 1»';

const { mentorReview, subjectReviews } = PEER_REVIEW_TASK_KINDS;

const labelsOfLast = (person: BotPerson) =>
  person
    .last()
    .keyboard.flat()
    .map((button) => button.text);

/** `/start` → «🏫 Школа» → «📚 Потоки» → карточка потока 1. */
async function openCard(person: BotPerson): Promise<void> {
  await person.say('/start');
  await person.press('🏫 Школа');
  await person.press('📚 Потоки');
  await person.press(ROW);
}

describe('E2E: ушёл до старта — записался снова (BotWorld)', () => {
  let world: BotWorld;
  let guest: BotPerson;
  let mentor: BotPerson;

  /** Запись гостя в потоке 1 глазами самого гостя. */
  const record = async () =>
    expectOk(
      await world.app.apiApp.dispatch(
        StreamModuleDef,
        GetStudentInStreamUcDef.command({ streamId: STREAM }),
        await world.app.userByTelegramId(GUEST_TG),
        testTrace(),
      ),
    ).student;

  const newStudentNotes = () =>
    mentor.lines().filter((line) => line.text.includes(NEW_STUDENT));

  beforeEach(async () => {
    world = await BotWorld.create('streams-reenroll-e2e');
    guest = world.person(GUEST_TG);
    mentor = world.person(MENTOR_TG);
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('запись → уход в наборе → «📝 Записаться» снова: та же запись, ментору «Новый студент» ещё раз; запуск — учится с первого шага', async () => {
    await openCard(guest);
    await guest.press(ENROLL);
    await guest.press(ENROLL);
    expect(guest.last().text).toContain(ENROLLED);
    const first = await record();
    await waitUntil(() => newStudentNotes().length === 1);

    await openCard(guest);
    await guest.press(DROP);
    await guest.press('Да');
    const farewell = guest.last();

    expect(farewell.text).toContain(FAREWELL_TAIL);
    expect((await record())?.status).toBe('abandoned');
    // Окно «ушёл»: дела ментору и гостю приходят вперегонки с беседой.
    expect(
      await settledTaskKinds(world.app, GUEST_TG, [subjectReviews]),
    ).toEqual([subjectReviews]);
    expect(await openTaskKinds(world.app, MENTOR_TG)).toContain(mentorReview);

    await guest.tap(buttonData(farewell, TO_STREAM), farewell.message_id);

    expect(guest.last().text).toContain(CARD_LINE);
    expect(labelsOfLast(guest)).toContain(ENROLL);
    expect(labelsOfLast(guest)).not.toContain(ASK_RETURN);

    await guest.press(ENROLL);
    await guest.press(ENROLL);

    expect(guest.last().text).toContain(ENROLLED);
    const again = await record();
    expect(again?.uuid).toBe(first?.uuid);
    expect(again?.status).toBe('enrolled');
    await waitUntil(() => newStudentNotes().length === 2);
    expect(await settledTaskKinds(world.app, GUEST_TG, [])).toEqual([]);
    expect(await openTaskKinds(world.app, MENTOR_TG)).not.toContain(
      mentorReview,
    );

    expectOk(
      await world.app.apiApp.dispatch(
        StreamModuleDef,
        ActivateStreamUcDef.command({ streamId: STREAM }),
        await world.app.userByTelegramId(MENTOR_TG),
        testTrace(),
      ),
    );
    await world.settled();

    const studying = await record();
    expect(studying?.uuid).toBe(first?.uuid);
    expect(studying?.status).toBe('active');
    expect(studying?.steps.map((step) => step.status)).toEqual(['issued']);
  });
});
