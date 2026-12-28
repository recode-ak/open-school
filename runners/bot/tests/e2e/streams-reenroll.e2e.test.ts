import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { PEER_REVIEW_TASK_KINDS } from '@o-scl/domain/peer-review/contract';
import {
  ActivateStreamUcDef,
  GetStudentInStreamUcDef,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import { expectOk, testTrace } from 'dmg-core/testing';
import { OpenSchoolWorld } from '../helpers/open-school-world';
import type {
  SchoolPerson,
  SchoolWorld,
} from '../helpers/open-school-world.types';
import { openTaskKinds } from '../helpers/open-task-kinds';

// Ушёл до старта — записался снова (leave-return Ф3, SC-9, К-11): путь
// сквозь сборку — карточка потока в наборе → «📝 Записаться» → уход с
// карточки → прощание с хвостом набора (окно отзывов «ушёл» открыло задачи
// ментору и гостю) → «📋 К потоку» → строка «записаться снова» и «📝
// Записаться» → запись снова — та же запись «зачислен», задачи окна «ушёл»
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
const ASK_RETURN = '📨 Попроситься обратно';
const TO_STREAM = '📋 К потоку';
const ENROLLED = 'Запись на поток прошла!';
const FAREWELL_TAIL = 'запишись снова на карточке потока, пока идёт набор';
const CARD_LINE = 'записаться снова можно, пока идёт набор';
const NEW_STUDENT = 'Новый студент в потоке «JS Core — Поток 1»';

const { mentorReview, subjectReviews } = PEER_REVIEW_TASK_KINDS;

const labelsOfLast = (person: SchoolPerson) =>
  person
    .last()
    .keyboard.flat()
    .map((button) => button.text);

/** `/start` → «🏫 Школа» → «📚 Потоки» → карточка потока 1. */
async function openCard(person: SchoolPerson): Promise<void> {
  await person.say('/start');
  await person.press('🏫 Школа');
  await person.press('📚 Потоки');
  await person.press(ROW);
}

describe('E2E: ушёл до старта — записался снова (OpenSchoolWorld)', () => {
  let world: SchoolWorld;
  let guest: SchoolPerson;
  let mentor: SchoolPerson;

  /** Запись гостя в потоке 1 глазами самого гостя. */
  const record = async () =>
    expectOk(
      await world.core.app.apiApp.dispatch(
        StreamModuleDef,
        GetStudentInStreamUcDef.command({ streamId: STREAM }),
        await world.core.app.userByTelegramId(GUEST_TG),
        testTrace(),
      ),
    ).student;

  const newStudentNotes = () =>
    mentor.lines().filter((line) => line.text.includes(NEW_STUDENT));

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('streams-reenroll-e2e');
    guest = world.person('guest');
    mentor = world.person('dev');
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
    await world.settled();
    expect(newStudentNotes()).toHaveLength(1);

    await openCard(guest);
    await guest.press(DROP);
    await guest.press('Да');
    // Следом за прощанием приходит «Новая задача» окна «ушёл» — ищем по тексту.
    const farewell = guest
      .lines()
      .findLast((line) => line.text.includes(FAREWELL_TAIL));

    expect(farewell).toBeDefined();
    expect((await record())?.status).toBe('abandoned');
    // Окно «ушёл»: задачи ментору и гостю — реакции шины.
    await world.settled();
    expect(await openTaskKinds(world.core.app, GUEST_TG)).toEqual([
      subjectReviews,
    ]);
    expect(await openTaskKinds(world.core.app, MENTOR_TG)).toContain(
      mentorReview,
    );

    await guest.pressIn(FAREWELL_TAIL, TO_STREAM);

    expect(guest.last().text).toContain(CARD_LINE);
    expect(labelsOfLast(guest)).toContain(ENROLL);
    expect(labelsOfLast(guest)).not.toContain(ASK_RETURN);

    // Часы мира стоят, а новый приход отличается от прежнего моментом
    world.core.setNow(world.core.app.now() + 60_000);
    await guest.press(ENROLL);
    await guest.press(ENROLL);

    expect(guest.last().text).toContain(ENROLLED);
    const again = await record();
    expect(again?.uuid).toBe(first?.uuid);
    expect(again?.status).toBe('enrolled');
    await world.settled();
    expect(newStudentNotes()).toHaveLength(2);
    expect(await openTaskKinds(world.core.app, GUEST_TG)).toEqual([]);
    expect(await openTaskKinds(world.core.app, MENTOR_TG)).not.toContain(
      mentorReview,
    );

    expectOk(
      await world.core.app.apiApp.dispatch(
        StreamModuleDef,
        ActivateStreamUcDef.command({ streamId: STREAM }),
        await world.core.app.userByTelegramId(MENTOR_TG),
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
